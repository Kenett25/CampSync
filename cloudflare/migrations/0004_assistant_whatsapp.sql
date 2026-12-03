CREATE TABLE IF NOT EXISTS assistant_rate_limits (
  key_hash TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS whatsapp_ai_contacts (
  contact_hash TEXT PRIMARY KEY,
  consented INTEGER NOT NULL DEFAULT 0 CHECK(consented IN (0,1)),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS whatsapp_event_claims (
  event_hash TEXT PRIMARY KEY,
  status TEXT NOT NULL CHECK(status IN ('processing','sent','failed')),
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
