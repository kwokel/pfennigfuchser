-- Preise: jedes Dokument als JSON, "updated" (ms) für den Abgleich, "deleted" für Löschungen
CREATE TABLE IF NOT EXISTS prices (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL,
  deleted INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS prices_updated ON prices(updated);

-- Sonstige Dokumente: Einkaufsliste (lists/current) und Einstellungen (lists/settings)
CREATE TABLE IF NOT EXISTS docs (
  path TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL
);
