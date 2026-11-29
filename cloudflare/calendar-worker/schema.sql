CREATE TABLE IF NOT EXISTS calendar_states (state_hash TEXT PRIMARY KEY,uid TEXT NOT NULL,verifier TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS calendar_state_expiry ON calendar_states(expires_at);
CREATE TABLE IF NOT EXISTS calendar_connections (uid TEXT PRIMARY KEY,refresh_cipher TEXT NOT NULL,access_cipher TEXT NOT NULL,expires_at INTEGER NOT NULL);
