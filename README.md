# Pfennigfuchser

Lebensmittelpreise über mehrere Supermärkte tracken, den günstigsten Grundpreis (€/kg, €/l, €/Stück) finden und die Einkaufsliste automatisch nach Supermarkt aufteilen.

**App:** https://kwokel.github.io/pfennigfuchser/

## Funktionen

- **Preise** – pro Produkt der günstigste Grundpreis, Vergleich zwischen Märkten in Prozent, Preisverlauf, Ändern/Löschen (mit Rückgängig)
- **Ähnliche Produkte** – „Apfel“ und „Äpfel“ werden automatisch gleich behandelt; ähnliche Produkte lassen sich zusammenfassen. Verglichen wird immer nur bei gleicher Einheit.
- **Erfassen** – Formular mit Live-Grundpreis und Vergleich zum bisher besten Preis
- **Barcode** – Produkt fotografieren, der Barcode wird im Browser gelesen (ZXing). Nach dem ersten Speichern erkennt die App das Produkt wieder.
- **Einkauf** – Liste einfügen oder als .txt/.csv laden, Aufteilung nach günstigstem Markt mit Summen, abhaken, pro Markt kopieren
- **Daten sichern** – Export/Import als JSON (Datei oder Text)

## Wo liegen die Daten?

Die GitHub-Pages-Version speichert alles **nur im Browser** (localStorage) des jeweiligen Geräts. Es werden keine Daten an einen Server geschickt, und im Repo liegen keine Preise. Zum Übertragen zwischen Handy und Mac: unter „Daten sichern & übertragen“ exportieren und auf dem anderen Gerät importieren.

Dieselbe Datei läuft auch als Artifact auf claude.ai. Dort werden die Daten im claude.ai-Konto synchronisiert, und zusätzlich gibt es Foto-Erkennung für Kassenbons, Produkte und Einkaufszettel.

## Aufs Handy

Seite im Browser öffnen → Teilen → „Zum Home-Bildschirm“ (iOS) bzw. Menü → „App installieren“ (Android).

## Technik

Eine einzelne `index.html` (HTML/CSS/JavaScript ohne Build-Schritt). Design nach dem Designsystem in `design-system/pfennigfuchser/MASTER.md` (erstellt mit ui-ux-pro-max).
