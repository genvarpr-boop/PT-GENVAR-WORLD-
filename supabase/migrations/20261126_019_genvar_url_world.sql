-- ==============================================================================
-- PT GENVAR WORLD — GENVAR URL WORLD (GLOBAL INTERNET & SMART LINK CENTER)
-- Migration: 20261126_019_genvar_url_world.sql
-- ==============================================================================

-- 1. LINK FOLDERS
CREATE TABLE IF NOT EXISTS genvar_link_folders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  color_hex TEXT NOT NULL DEFAULT '#2563EB',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. GENVAR LINKS (17 Categories + Ecosystem Links + Short Codes + Safety Status)
CREATE TABLE IF NOT EXISTS genvar_links (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  folder_id INTEGER REFERENCES genvar_link_folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  domain TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Website',
  country TEXT NOT NULL DEFAULT 'GLOBAL',
  language TEXT NOT NULL DEFAULT 'Indonesia',
  description TEXT NOT NULL DEFAULT '',
  short_code TEXT UNIQUE,
  favicon_initials TEXT NOT NULL DEFAULT 'URL',
  favicon_color TEXT NOT NULL DEFAULT '#2563EB',
  safety_status TEXT NOT NULL DEFAULT 'safe',
  safety_notes TEXT NOT NULL DEFAULT '',
  is_reachable BOOLEAN NOT NULL DEFAULT TRUE,
  last_checked_at TIMESTAMPTZ,
  is_recommended BOOLEAN NOT NULL DEFAULT FALSE,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  ecosystem_module_id TEXT NOT NULL DEFAULT '',
  visit_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_genvar_links_category ON genvar_links(category);
CREATE INDEX IF NOT EXISTS idx_genvar_links_user ON genvar_links(user_id);

-- 3. BROWSER BOOKMARKS & HOMEPAGE SHORTCUTS
CREATE TABLE IF NOT EXISTS genvar_bookmarks (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Website',
  folder_name TEXT NOT NULL DEFAULT 'Bookmark Utama',
  is_homepage_shortcut BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. BROWSER HISTORY (Search & Visit History)
CREATE TABLE IF NOT EXISTS genvar_browser_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  search_query TEXT NOT NULL DEFAULT '',
  search_engine TEXT NOT NULL DEFAULT 'Google',
  visit_type TEXT NOT NULL DEFAULT 'visit',
  visited_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_genvar_browser_history_user ON genvar_browser_history(user_id);

-- 5. LEGAL DOWNLOAD CENTER HISTORY
CREATE TABLE IF NOT EXISTS genvar_download_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  source_domain TEXT NOT NULL DEFAULT '',
  file_type TEXT NOT NULL DEFAULT 'PDF',
  file_size_label TEXT NOT NULL DEFAULT '1.2 MB',
  progress_pct INTEGER NOT NULL DEFAULT 100,
  status TEXT NOT NULL DEFAULT 'completed',
  safety_warning TEXT NOT NULL DEFAULT 'Sumber legal & terverifikasi.',
  is_user_created BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. SMART SHOPPING PRICE COMPARISONS
CREATE TABLE IF NOT EXISTS genvar_price_comparisons (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  source_url TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL,
  product_image_url TEXT NOT NULL DEFAULT '',
  variation TEXT NOT NULL DEFAULT '',
  detected_marketplace TEXT NOT NULL DEFAULT '',
  offers_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  verification_status TEXT NOT NULL DEFAULT 'api_unconnected',
  currency TEXT NOT NULL DEFAULT 'IDR',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. PRODUCT SEARCHES (URL & AI Image Search Logs)
CREATE TABLE IF NOT EXISTS genvar_product_searches (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  search_mode TEXT NOT NULL DEFAULT 'url',
  query_text TEXT NOT NULL DEFAULT '',
  source_url TEXT NOT NULL DEFAULT '',
  detected_product TEXT NOT NULL DEFAULT '',
  detected_category TEXT NOT NULL DEFAULT '',
  keywords_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ai_summary TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. USER BROWSER & GLOBAL PREFERENCES
CREATE TABLE IF NOT EXISTS genvar_user_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  country_code TEXT NOT NULL DEFAULT 'ID',
  language_code TEXT NOT NULL DEFAULT 'id',
  currency_code TEXT NOT NULL DEFAULT 'IDR',
  timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  default_search_engine TEXT NOT NULL DEFAULT 'Google',
  theme_mode TEXT NOT NULL DEFAULT 'dark',
  desktop_mode BOOLEAN NOT NULL DEFAULT FALSE,
  privacy_no_history BOOLEAN NOT NULL DEFAULT FALSE,
  homepage_title TEXT NOT NULL DEFAULT 'GENVAR DISCOVER',
  homepage_url TEXT NOT NULL DEFAULT 'https://genvar.world',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. GENVAR CREATOR LINK PAGES (Link-in-Bio Builder)
CREATE TABLE IF NOT EXISTS genvar_creator_pages (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '',
  theme_color TEXT NOT NULL DEFAULT '#2563EB',
  links_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. ADMIN CENTER SETTINGS & SECURITY REPORTS
CREATE TABLE IF NOT EXISTS genvar_admin_settings (
  id SERIAL PRIMARY KEY,
  setting_key TEXT NOT NULL UNIQUE,
  search_engines_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  marketplace_connectors_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  supported_countries_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  supported_languages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  announcements TEXT NOT NULL DEFAULT 'Selamat datang di GENVAR URL WORLD — Pusat Internet, Smart Link & Belanja Cerdas PT GENVAR WORLD.',
  danger_reports_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT 'admin@genvar.world',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable PostgreSQL Row Level Security across all 10 GENVAR URL WORLD tables
DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'genvar_link_folders',
    'genvar_links',
    'genvar_bookmarks',
    'genvar_browser_history',
    'genvar_download_history',
    'genvar_price_comparisons',
    'genvar_product_searches',
    'genvar_user_preferences',
    'genvar_creator_pages',
    'genvar_admin_settings'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'allow_app_all_' || t, t);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO PUBLIC USING (true) WITH CHECK (true)',
      'allow_app_all_' || t,
      t
    );
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ai_studio_app_user;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ai_studio_app_user;
  END IF;
END $$;
