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

## Sync-Server einrichten (einmalig, im Browser, ohne Node.js)

Die D1-Datenbank `pfennigfuchser` ist schon angelegt und mit den Startdaten befüllt. Es fehlt nur der Worker:

1. **Worker anlegen:** [dash.cloudflare.com](https://dash.cloudflare.com) → *Compute (Workers)* → *Workers & Pages* → *Create* → *Start with Hello World* → Name **`pfennigfuchser`** → *Deploy*.
2. **Code einfügen:** *Edit code* → den gesamten Inhalt von [`worker/index.js`](worker/index.js) einfügen (alten Code ersetzen) → *Deploy*.
3. **Datenbank verbinden:** Im Worker *Settings* → *Bindings* → *Add binding* → *D1 database* → Variablenname **`DB`**, Datenbank **`pfennigfuchser`** → *Add binding*.
4. **Variablen:** *Settings* → *Variables and Secrets* → *Add*:
   - Typ *Text*, Name **`ALLOWED_ORIGINS`**, Wert **`https://kwokel.github.io`**
   - Typ *Secret*, Name **`APP_TOKEN`**, Wert: ein langes Passwort, das du dir ausdenkst
   → *Deploy*.
5. **Prüfen:** `https://pfennigfuchser.DEINNAME.workers.dev/api/health` im Browser öffnen. Es sollte `{"ok":true,"db":true,"token":true}` erscheinen.
6. **App verbinden:** https://kwokel.github.io/pfennigfuchser/ öffnen → unten *Daten sichern & übertragen* → *Sync-Server*: Worker-Adresse (`https://pfennigfuchser.DEINNAME.workers.dev`) und Passwort → *Verbinden*. Auf jedem Gerät einmal.

Ab dann gleichen sich alle Geräte automatisch ab (alle 15 Sekunden und beim Öffnen der App). Offline gespeicherte Änderungen werden nachgereicht.

**Kosten:** Der kostenlose Workers-Tarif reicht (100.000 Anfragen pro Tag, D1 bis 500 MB). Wird ein Limit erreicht, gibt es Fehlermeldungen, keine Rechnung.

**Code-Updates am Worker:** neuen Inhalt von `worker/index.js` wieder unter *Edit code* einfügen → *Deploy*.

## Aufs Handy

Seite im Browser öffnen → Teilen → „Zum Home-Bildschirm“ (iOS) bzw. Menü → „App installieren“ (Android).

## Technik

- `index.html` – die komplette App (HTML/CSS/JavaScript, kein Build-Schritt). Erkennt selbst, ob sie auf claude.ai, mit Sync-Server oder nur lokal läuft.
- `worker/index.js` – Cloudflare Worker: API unter `/api` (Preise, Einkaufsliste, Einstellungen), geschützt per Passwort (`APP_TOKEN`), erlaubt Zugriffe nur von `ALLOWED_ORIGINS`.
- `worker/migrations/0001_init.sql` – Datenbankschema für D1 (bereits angewendet)
- `design-system/pfennigfuchser/MASTER.md` – Designsystem (erstellt mit ui-ux-pro-max)
