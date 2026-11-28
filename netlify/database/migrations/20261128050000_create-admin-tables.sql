CREATE TABLE usage_events (
  id BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  kind TEXT NOT NULL,          -- 'extract' | 'download'
  status TEXT NOT NULL,        -- 'success' | 'error' | 'blocked' | 'maintenance'
  pin_id TEXT,
  url TEXT,
  error TEXT
);
CREATE INDEX usage_events_created_at_idx ON usage_events (created_at DESC);
CREATE INDEX usage_events_kind_status_idx ON usage_events (kind, status);

CREATE TABLE site_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE blocklist (
  id BIGSERIAL PRIMARY KEY,
  pattern TEXT NOT NULL UNIQUE, -- a numeric Pin ID or a URL fragment
  reason TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
