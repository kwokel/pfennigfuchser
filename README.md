# Pfennigfuchser

Lebensmittelpreise über mehrere Supermärkte tracken, den günstigsten Grundpreis (€/kg, €/l, €/Stück) finden und die Einkaufsliste automatisch nach Supermarkt aufteilen.

**App:** https://kwokel.github.io/pfennigfuchser/

## Funktionen

- **Preise** – pro Produkt der günstigste Grundpreis, Vergleich zwischen Märkten in Prozent, Preisverlauf, Ändern/Löschen (mit Rückgängig)
- **Ähnliche Produkte** – „Apfel“ und „Äpfel“ werden automatisch gleich behandelt; ähnliche Produkte lassen sich zusammenfassen. Verglichen wird immer nur bei gleicher Einheit.
- **Erfassen** – Formular mit Live-Grundpreis und Vergleich zum bisher besten Preis
- **Einkauf** – Liste einfügen oder als .txt/.csv laden; Aufteilung nach günstigstem Markt mit Summen, abhaken, pro Markt kopieren
- **Sync** – über einen kleinen Cloudflare Worker mit D1-Datenbank sehen Handy und Mac dieselben Daten
- **Daten sichern** – Export/Import als JSON

## Wo liegen die Daten?

| Version | Speicher | Abgleich zwischen Geräten |
|---|---|---|
| GitHub Pages + Sync-Server | Cloudflare D1 | automatisch |
| GitHub Pages ohne Sync | nur im Browser | Export/Import |
| claude.ai-Artifact | claude.ai-Konto | automatisch (dort zusätzlich Foto-Erkennung) |

Im Repo liegen keine Preise und keine Passwörter.

## Sync-Server

Der Worker `pfennigfuchser` läuft unter **https://pfennigfuchser.kwokel182.workers.dev** und ist mit diesem Repo verbunden (Cloudflare Workers Builds): **jeder Push auf `main` baut und veröffentlicht ihn automatisch** in der Cloud – lokal wird kein Node.js gebraucht. Konfiguration (D1-Bindung, erlaubte Origins) steht in `wrangler.toml`.

Einmalig von Hand im Dashboard nötig:

- **Passwort:** Worker → *Settings* → *Variables and Secrets* → *Add* → Typ *Secret*, Name **`APP_TOKEN`**, Wert: ein langes Passwort → *Deploy*.

Prüfen: https://pfennigfuchser.kwokel182.workers.dev/api/health sollte `{"ok":true,"db":true,"token":true}` zeigen.

**App verbinden:** https://kwokel.github.io/pfennigfuchser/ öffnen → unten *Daten sichern & übertragen* → *Sync-Server*: Adresse `https://pfennigfuchser.kwokel182.workers.dev` und Passwort → *Verbinden*. Auf jedem Gerät einmal. Danach gleichen sich alle Geräte automatisch ab (alle 15 Sekunden und beim Öffnen der App); offline gespeicherte Änderungen werden nachgereicht.

**Kosten:** Der kostenlose Workers-Tarif reicht (100.000 Anfragen pro Tag, D1 bis 500 MB). Wird ein Limit erreicht, gibt es Fehlermeldungen, keine Rechnung.

## Aufs Handy

Seite im Browser öffnen → Teilen → „Zum Home-Bildschirm“ (iOS) bzw. Menü → „App installieren“ (Android).

## Technik

- `index.html` – die komplette App (HTML/CSS/JavaScript, kein Build-Schritt). Erkennt selbst, ob sie auf claude.ai, mit Sync-Server oder nur lokal läuft.
- `worker/index.js` – Cloudflare Worker: API unter `/api` (Preise, Einkaufsliste, Einstellungen), geschützt per Passwort (`APP_TOKEN`), erlaubt Zugriffe nur von `ALLOWED_ORIGINS`.
- `worker/migrations/0001_init.sql` – Datenbankschema für D1 (bereits angewendet)
- `design-system/pfennigfuchser/MASTER.md` – Designsystem (erstellt mit ui-ux-pro-max)
