// Pfennigfuchser Sync-Server (Cloudflare Worker + D1)
//
// Diese Datei komplett ins Cloudflare-Dashboard kopieren (Worker → Code bearbeiten).
// Die App selbst läuft auf GitHub Pages; der Worker speichert nur die Daten.
//
//   GET    /api/health              -> { ok }                     (ohne Passwort)
//   GET    /api/prices?since=<ms>   -> { prices:[{id,data,updated,deleted}], now }
//   PUT    /api/prices/<id>         -> Preis anlegen/ersetzen (Body: JSON-Objekt)
//   DELETE /api/prices/<id>         -> Preis löschen (bleibt als "deleted" für den Abgleich)
//   GET    /api/docs/<pfad>         -> { data, updated } oder 404   (z. B. lists/current)
//   PUT    /api/docs/<pfad>         -> Dokument speichern
//
// Einstellungen im Dashboard (Worker → Einstellungen):
//   Bindung   DB               -> D1-Datenbank "pfennigfuchser"
//   Variable  ALLOWED_ORIGINS  -> https://kwokel.github.io
//   Secret    APP_TOKEN        -> dein Passwort für die App

const MAX_BODY = 64 * 1024;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    try {
      const res = url.pathname.startsWith("/api/")
        ? await route(request, env, url)
        : json({ ok: true, info: "Pfennigfuchser Sync-Server. Die App läuft auf GitHub Pages." });
      for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
      return res;
    } catch (err) {
      return json({ error: "server_error", message: String(err && err.message || err) }, 500, cors);
    }
  },
};

async function route(request, env, url) {
  const path = url.pathname.replace(/^\/api\//, "");
  if (path === "health") return json({ ok: true, db: Boolean(env.DB), token: Boolean(env.APP_TOKEN) });

  if (!env.DB) return json({ error: "not_configured", message: "D1-Bindung DB fehlt." }, 503);
  if (!env.APP_TOKEN) return json({ error: "not_configured", message: "Secret APP_TOKEN fehlt." }, 503);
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
      const data = await readJson(request);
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
      const data = await readJson(request);
      if (!data || typeof data !== "object") return json({ error: "bad_request" }, 400);
      const now = Date.now();
      await env.DB.prepare(
        "INSERT INTO docs (path, data, updated) VALUES (?, ?, ?) ON CONFLICT(path) DO UPDATE SET data = excluded.data, updated = excluded.updated"
      ).bind(p, JSON.stringify(data), now).run();
      return json({ ok: true, updated: now });
    }
  }

  return json({ error: "not_found" }, 404);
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

async function readJson(request) {
  const len = Number(request.headers.get("content-length") || 0);
  if (len > MAX_BODY) throw new Error("Anfrage zu groß");
  const text = await request.text();
  if (text.length > MAX_BODY) throw new Error("Anfrage zu groß");
  try { return JSON.parse(text); } catch { return null; }
}

function corsHeaders(request, env) {
  const origin = request.headers.get("origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map(s => s.trim()).filter(Boolean);
  if (!origin || !allowed.includes(origin)) return {};
  return {
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET, PUT, DELETE, OPTIONS",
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
