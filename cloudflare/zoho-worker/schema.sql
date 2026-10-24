-- Apply once to the D1 database flowtask-zoho-db (production).
-- Tokens are encrypted AES-256-GCM in the Worker with a separate Secret key.
CREATE TABLE IF NOT EXISTS zoho_states (
  state_hash TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_zoho_states_expires ON zoho_states(expires_at);

CREATE TABLE IF NOT EXISTS zoho_connections (
  uid TEXT PRIMARY KEY,
  account_host TEXT NOT NULL,
  refresh_cipher TEXT NOT NULL,
  access_cipher TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
-- Periodically clear expired OAuth state rows; callback also checks expiry.
DELETE FROM zoho_states WHERE expires_at < CAST(strftime('%s','now') AS INTEGER) * 1000;
