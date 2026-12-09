// Pfennigfuchser Sync-Server (Cloudflare Worker + D1)
//
// Liefert die App (statische Dateien aus dem Repo) und eine kleine API unter /api:
//   GET    /api/health              -> { ok, ai }                 (ohne Passwort)
//   GET    /api/prices?since=<ms>   -> { prices:[{id,data,updated,deleted}], now }
//   PUT    /api/prices/<id>         -> Preis anlegen/ersetzen (Body: JSON-Objekt)
//   DELETE /api/prices/<id>         -> Preis löschen (bleibt als "deleted" für den Abgleich)
//   GET    /api/docs/<pfad>         -> { data, updated } oder 404   (z. B. lists/current)
//   PUT    /api/docs/<pfad>         -> Dokument speichern
//   POST   /api/ai                  -> Foto + Anweisung an Claude, Antwort als JSON
//
// Alle /api-Routen außer /health brauchen "Authorization: Bearer <APP_TOKEN>".
// Secrets (mit `npx wrangler secret put ...` setzen):
//   APP_TOKEN          Passwort für die App (Pflicht)
//   ANTHROPIC_API_KEY  nur für die Foto-Erkennung (optional)

const MAX_BODY = 64 * 1024;          // ein Preis / eine Liste
const MAX_AI_BODY = 6 * 1024 * 1024; // Foto als Base64

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) {
      // Alles andere sind statische Dateien (index.html, Icons, Manifest)
      return env.ASSETS ? env.ASSETS.fetch(request) : new Response("Not found", { status: 404 });
    }
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try {
      const res = await route(request, env, url);
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    } catch (err) {
      return json({ error: "server_error", message: String(err && err.message || err) }, 500, cors);
    }
  },
};

async function route(request, env, url) {
  const path = url.pathname.replace(/^\/api\//, "");
  if (path === "health") return json({ ok: true, ai: Boolean(env.ANTHROPIC_API_KEY) });

  if (!env.APP_TOKEN) return json({ error: "not_configured", message: "APP_TOKEN ist nicht gesetzt." }, 503);
  if (!(await authorized(request, env.APP_TOKEN))) return json({ error: "unauthorized" }, 401);

  const m = request.method;

  if (path === "prices" && m === "GET") {
    const since = Number(url.searchParams.get("since") || 0) || 0;
    const { results } = await env.DB.prepare(
      "SELECT id, data, updated, deleted FROM prices WHERE updated > ? ORDER BY updated"
    ).bind(since).all();
    return json({
      now: Date.now(),
      prices: results.map(r => ({ id: r.id, data: r.deleted ? null : JSON.parse(r.data), updated: r.updated, deleted: !!r.deleted })),
    });
  }

  const pm = path.match(/^prices\/([\w-]{1,64})$/);
  if (pm) {
    const id = pm[1];
    if (m === "PUT") {
      const data = await readJson(request, MAX_BODY);
      if (!data || typeof data !== "object" || Array.isArray(data)) return json({ error: "bad_request" }, 400);
      const now = Date.now();
      await env.DB.prepare(
        "INSERT INTO prices (id, data, updated, deleted) VALUES (?, ?, ?, 0) " +
        "ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated = excluded.updated, deleted = 0"
      ).bind(id, JSON.stringify(data), now).run();
      return json({ ok: true, updated: now });
    }
    if (m === "DELETE") {
      const now = Date.now();
      await env.DB.prepare("UPDATE prices SET deleted = 1, data = '{}', updated = ? WHERE id = ?").bind(now, id).run();
      return json({ ok: true, updated: now });
    }
  }

  const dm = path.match(/^docs\/([\w-]{1,40}\/[\w-]{1,40})$/);
  if (dm) {
    const p = dm[1];
    if (m === "GET") {
      const row = await env.DB.prepare("SELECT data, updated FROM docs WHERE path = ?").bind(p).first();
      return row ? json({ data: JSON.parse(row.data), updated: row.updated }) : json({ error: "not_found" }, 404);
    }
    if (m === "PUT") {
      const data = await readJson(request, MAX_BODY);
      if (!data || typeof data !== "object") return json({ error: "bad_request" }, 400);
      const now = Date.now();
      await env.DB.prepare(
        "INSERT INTO docs (path, data, updated) VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET data = excluded.data, updated = excluded.updated"
      ).bind(p, JSON.stringify(data), now).run();
      return json({ ok: true, updated: now });
    }
  }

  if (path === "ai" && m === "POST") {
    if (!env.ANTHROPIC_API_KEY) return json({ error: "ai_disabled", message: "Kein ANTHROPIC_API_KEY gesetzt." }, 501);
    const body = await readJson(request, MAX_AI_BODY);
    if (!body || typeof body.prompt !== "string" || typeof body.image !== "string") return json({ error: "bad_request" }, 400);
    return askClaude(env, body.prompt.slice(0, 8000), body.image);
  }

  return json({ error: "not_found" }, 404);
}

async function askClaude(env, prompt, imageBase64) {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": env.ANTHROPIC_API_KEY,
      "anthropic-version": "2023-06-01",
    },
    body: JSON.stringify({
      model: env.MODEL || "claude-sonnet-5-5",
      max_tokens: 4000,
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: "image/jpeg", data: imageBase64 } },
          { type: "text", text: prompt + "\n\nAntworte ausschließlich mit dem JSON-Objekt, ohne Erklärung und ohne Codeblock." },
        ],
      }],
    }),
  });
  if (res.status === 429) return json({ error: "rate_limited" }, 429);
  if (!res.ok) return json({ error: "ai_failed", status: res.status, message: (await res.text()).slice(0, 300) }, 502);
  const out = await res.json();
  const text = (out.content || []).filter(c => c.type === "text").map(c => c.text).join("");
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  try {
    return json({ value: JSON.parse(text.slice(start, end + 1)) });
  } catch {
    return json({ error: "ai_unparsable", text: text.slice(0, 500) }, 502);
  }
}

// ---------- Hilfsfunktionen ----------

async function authorized(request, token) {
  const h = request.headers.get("authorization") || "";
  const given = h.startsWith("Bearer ") ? h.slice(7) : "";
  // Vergleich über Hashes, damit die Laufzeit nichts über das Passwort verrät
  const enc = new TextEncoder();
  const [a, b] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(given)),
    crypto.subtle.digest("SHA-256", enc.encode(token)),
  ]);
  const x = new Uint8Array(a), y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0 && given.length > 0;
}

async function readJson(request, limit) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > limit) throw new Error("Anfrage zu groß");
  const text = await request.text();
  if (text.length > limit) throw new Error("Anfrage zu groß");
  try { return JSON.parse(text); } catch { return null; }
}

function corsHeaders(request, env) {
  const origin = request.headers.get("origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, PUT, DELETE, POST, OPTIONS",
    "access-control-allow-headers": "authorization, content-type",
    "access-control-max-age": "86400",
    "vary": "origin",
  };
}

function json(obj, status = 200, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extra },
  });
}
