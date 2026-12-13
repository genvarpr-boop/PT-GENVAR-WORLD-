-- PT GENVAR WORLD — MODULES 51 TO 70 PERMANENT EXPANSION (016)
-- 5 PostgreSQL tables + Row Level Security (RLS) + ai_studio_app_user DML Grants

CREATE TABLE IF NOT EXISTS suite_module_items (
  id SERIAL PRIMARY KEY,
  module_slug TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Umum',
  item_kind TEXT NOT NULL DEFAULT 'entry',
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL DEFAULT 'ID',
  region TEXT NOT NULL DEFAULT 'Indonesia',
  period_label TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  document_url TEXT NOT NULL DEFAULT '',
  document_name TEXT NOT NULL DEFAULT '',
  source_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD',
  source_url TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'verified_reference',
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  owner_email TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_suite_items_mod_cat ON suite_module_items (module_slug, category);
CREATE INDEX IF NOT EXISTS idx_suite_items_owner ON suite_module_items (owner_user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS suite_user_favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module_slug TEXT NOT NULL,
  item_id INTEGER NOT NULL REFERENCES suite_module_items(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, item_id)
);
CREATE INDEX IF NOT EXISTS idx_suite_fav_user_mod ON suite_user_favorites (user_id, module_slug);

CREATE TABLE IF NOT EXISTS suite_browser_state (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state_kind TEXT NOT NULL DEFAULT 'history',
  title TEXT NOT NULL DEFAULT '',
  url TEXT NOT NULL DEFAULT '',
  query TEXT NOT NULL DEFAULT '',
  search_type TEXT NOT NULL DEFAULT 'web',
  is_private_mode BOOLEAN NOT NULL DEFAULT FALSE,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_suite_browser_user ON suite_browser_state (user_id, state_kind, created_at DESC);

CREATE TABLE IF NOT EXISTS suite_activity_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_email TEXT NOT NULL DEFAULT 'guest',
  module_slug TEXT NOT NULL,
  action TEXT NOT NULL,
  target_title TEXT NOT NULL DEFAULT '',
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_suite_act_mod ON suite_activity_logs (module_slug, created_at DESC);

CREATE TABLE IF NOT EXISTS suite_module_settings (
  id SERIAL PRIMARY KEY,
  module_slug TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '',
  tagline TEXT NOT NULL DEFAULT '',
  accent_color TEXT NOT NULL DEFAULT '#2563EB',
  default_view TEXT NOT NULL DEFAULT 'grid',
  show_disclaimer BOOLEAN NOT NULL DEFAULT TRUE,
  allow_user_contributions BOOLEAN NOT NULL DEFAULT TRUE,
  custom_header_url TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

ALTER TABLE suite_module_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE suite_user_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE suite_browser_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE suite_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE suite_module_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS suite_items_read ON suite_module_items;
CREATE POLICY suite_items_read ON suite_module_items FOR SELECT USING (
  is_private = FALSE OR owner_user_id::text = current_setting('app.current_user_id', true)
);

DROP POLICY IF EXISTS suite_items_owner_rw ON suite_module_items;
CREATE POLICY suite_items_owner_rw ON suite_module_items FOR ALL
  USING (owner_user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (owner_user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS suite_fav_user_rw ON suite_user_favorites;
CREATE POLICY suite_fav_user_rw ON suite_user_favorites FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS suite_browser_user_rw ON suite_browser_state;
CREATE POLICY suite_browser_user_rw ON suite_browser_state FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS suite_act_read ON suite_activity_logs;
CREATE POLICY suite_act_read ON suite_activity_logs FOR SELECT USING (
  user_id IS NULL OR user_id::text = current_setting('app.current_user_id', true)
);

DROP POLICY IF EXISTS suite_settings_read ON suite_module_settings;
CREATE POLICY suite_settings_read ON suite_module_settings FOR SELECT USING (true);

DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'suite_module_items',
    'suite_user_favorites',
    'suite_browser_state',
    'suite_activity_logs',
    'suite_module_settings'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    FOREACH t IN ARRAY tbls LOOP
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE %I TO ai_studio_app_user', t);
      EXECUTE format('DROP POLICY IF EXISTS %I ON %I', t || '_app_all', t);
      EXECUTE format('CREATE POLICY %I ON %I FOR ALL TO ai_studio_app_user USING (true) WITH CHECK (true)', t || '_app_all', t);
    END LOOP;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ai_studio_app_user;
  END IF;
END $$;
