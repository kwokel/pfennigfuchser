# Pfennigfuchser

Lebensmittelpreise über mehrere Supermärkte tracken, den günstigsten Grundpreis (€/kg, €/l, €/Stück) finden und die Einkaufsliste automatisch nach Supermarkt aufteilen.

- **Mit Sync (empfohlen):** `https://pfennigfuchser.<dein-subdomain>.workers.dev` (nach dem Deploy, siehe unten)
- **GitHub Pages:** https://kwokel.github.io/pfennigfuchser/

## Funktionen

- **Preise** – pro Produkt der günstigste Grundpreis, Vergleich zwischen Märkten in Prozent, Preisverlauf, Ändern/Löschen (mit Rückgängig)
- **Ähnliche Produkte** – „Apfel“ und „Äpfel“ werden automatisch gleich behandelt; ähnliche Produkte lassen sich zusammenfassen. Verglichen wird immer nur bei gleicher Einheit.
- **Erfassen** – Formular mit Live-Grundpreis und Vergleich zum bisher besten Preis
- **Barcode** – Produkt fotografieren, der Barcode wird im Browser gelesen (ZXing). Nach dem ersten Speichern erkennt die App das Produkt wieder.
- **Fotos mit KI** (mit Sync-Server und API-Key) – Produkt/Preisschild, Kassenbon und Einkaufszettel per Foto einlesen
- **Einkauf** – Liste einfügen, als .txt/.csv laden oder fotografieren; Aufteilung nach günstigstem Markt mit Summen, abhaken, pro Markt kopieren
- **Daten sichern** – Export/Import als JSON

## Wo liegen die Daten?

| Version | Speicher | Abgleich zwischen Geräten | Foto-KI |
|---|---|---|---|
| Mit Sync-Server (Cloudflare Worker + D1) | Cloudflare D1 | automatisch | ja, mit eigenem API-Key |
| Ohne Sync (GitHub Pages) | nur im Browser | Export/Import | nein |
| claude.ai-Artifact | claude.ai-Konto | automatisch | ja |

Im Repo liegen keine Preise und keine Passwörter.

## Sync-Server einrichten (einmalig, ca. 5 Minuten)

Voraussetzung: [Node.js](https://nodejs.org) ist auf dem Mac installiert. Die D1-Datenbank `pfennigfuchser` ist schon angelegt und mit den Startdaten befüllt.

Im Repo-Ordner ein Terminal öffnen (GitHub Desktop: *Repository → Open in Terminal*) und nacheinander:

```bash
npm install
npx wrangler login                          # mit dem Cloudflare-Konto, in dem die D1-Datenbank liegt
npx wrangler secret put APP_TOKEN           # ein langes Passwort ausdenken und eingeben
npx wrangler secret put ANTHROPIC_API_KEY   # optional: für Foto-Erkennung (console.anthropic.com)
npx wrangler deploy
```

Am Ende zeigt `wrangler deploy` die Adresse, z. B. `https://pfennigfuchser.xyz.workers.dev`. Diese Adresse auf Handy und Mac öffnen, unten **Daten sichern & übertragen → Sync-Server** das Passwort eintragen und **Verbinden**. Fertig – ab jetzt gleichen sich alle Geräte automatisch ab (alle 15 Sekunden und beim Öffnen der App). Offline gespeicherte Änderungen werden nachgereicht.

Auch die GitHub-Pages-Version kann sich mit dem Server verbinden: dort Adresse **und** Passwort eintragen.

**Updates:** Nach Änderungen am Code einfach wieder `npx wrangler deploy`.

**Kosten:** Der kostenlose Workers-Tarif reicht (100.000 Anfragen pro Tag, D1 bis 500 MB). Wird ein Limit erreicht, gibt es Fehlermeldungen, keine Rechnung. Nur die Foto-Erkennung kostet ein paar Cent pro Foto über den Anthropic-API-Key.

## Aufs Handy

Seite im Browser öffnen → Teilen → „Zum Home-Bildschirm“ (iOS) bzw. Menü → „App installieren“ (Android).

## Technik

- `index.html` – die komplette App (HTML/CSS/JavaScript, kein Build-Schritt). Erkennt selbst, ob sie auf claude.ai, mit Sync-Server oder nur lokal läuft.
- `worker/index.js` – Cloudflare Worker: liefert die App aus und stellt `/api` bereit (Preise, Listen, Foto-KI), geschützt per Passwort (`APP_TOKEN`).
- `worker/migrations/` – Datenbankschema für D1
- `wrangler.toml` – Worker-Konfiguration (D1-Bindung, erlaubte Origins, Modell)
- `design-system/pfennigfuchser/MASTER.md` – Designsystem (erstellt mit ui-ux-pro-max)

Lokal testen: `.dev.vars` mit `APP_TOKEN=test` anlegen, `npx wrangler d1 migrations apply pfennigfuchser --local`, dann `npm run dev`.
