-- ==============================================================================
-- PT GENVAR WORLD — GENVAR APP WORLD (GLOBAL APPLICATION CENTER)
-- Migration: 20261126_018_genvar_app_world.sql
-- ==============================================================================

-- 1. APP CATEGORIES (A-M + Custom Admin Categories)
CREATE TABLE IF NOT EXISTS genvar_app_categories (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  name_id TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  nav_group TEXT NOT NULL DEFAULT 'general',
  icon_name TEXT NOT NULL DEFAULT 'Layers',
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. APP DEVELOPERS (Verified Official & Community Developers)
CREATE TABLE IF NOT EXISTS genvar_app_developers (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Global',
  website_url TEXT NOT NULL DEFAULT '',
  support_email TEXT NOT NULL DEFAULT '',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  verification_note TEXT NOT NULL DEFAULT 'Official third-party developer identity listed for directory reference.',
  total_apps_count INTEGER NOT NULL DEFAULT 0,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. MAIN APPLICATION CATALOG
CREATE TABLE IF NOT EXISTS genvar_apps (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  category_slug TEXT NOT NULL,
  category_label TEXT NOT NULL DEFAULT '',
  developer_id INTEGER REFERENCES genvar_app_developers(id) ON DELETE SET NULL,
  developer_name TEXT NOT NULL,
  developer_verified BOOLEAN NOT NULL DEFAULT TRUE,
  icon_url TEXT NOT NULL DEFAULT '',
  icon_bg_color TEXT NOT NULL DEFAULT '#1E3A8A',
  icon_initials TEXT NOT NULL DEFAULT 'APP',
  screenshots_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  platforms_json JSONB NOT NULL DEFAULT '["Android","iPhone","Web"]'::jsonb,
  os_compatibility_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  version_label TEXT NOT NULL DEFAULT '1.0.0',
  size_label TEXT NOT NULL DEFAULT 'Varies with device',
  age_rating TEXT NOT NULL DEFAULT '4+ / Everyone',
  pricing_type TEXT NOT NULL DEFAULT 'free',
  price_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  price_label TEXT NOT NULL DEFAULT 'Gratis',
  countries_json JSONB NOT NULL DEFAULT '["ID","US","SG","JP","GB","GLOBAL"]'::jsonb,
  languages_json JSONB NOT NULL DEFAULT '["Indonesia","English"]'::jsonb,
  regional_notes TEXT NOT NULL DEFAULT 'Tersedia secara global mengikuti kebijakan toko aplikasi resmi masing-masing negara.',
  official_website_url TEXT NOT NULL DEFAULT '',
  google_play_url TEXT NOT NULL DEFAULT '',
  app_store_url TEXT NOT NULL DEFAULT '',
  desktop_download_url TEXT NOT NULL DEFAULT '',
  web_app_url TEXT NOT NULL DEFAULT '',
  official_apk_url TEXT NOT NULL DEFAULT '',
  apk_safety_note TEXT NOT NULL DEFAULT '',
  source_status TEXT NOT NULL DEFAULT 'official_verified',
  ownership_disclaimer TEXT NOT NULL DEFAULT 'Hak cipta, merek dagang, dan ikon resmi sepenuhnya milik pengembang terkait. PT GENVAR WORLD bertindak sebagai direktori terkurasi dengan tautan sumber resmi.',
  permissions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  features_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  rating_avg DOUBLE PRECISION NOT NULL DEFAULT 4.6,
  rating_count INTEGER NOT NULL DEFAULT 1,
  view_count INTEGER NOT NULL DEFAULT 0,
  is_popular BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_genvar_pick BOOLEAN NOT NULL DEFAULT FALSE,
  is_genvar_official BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_updated_date TEXT NOT NULL DEFAULT '2026-11-20',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_genvar_apps_category ON genvar_apps(category_slug);
CREATE INDEX IF NOT EXISTS idx_genvar_apps_pricing ON genvar_apps(pricing_type);

-- 4. USER FAVORITES, FOLDERS, WISHLIST ("Ingin Dipasang"), & PERSONAL LISTS
CREATE TABLE IF NOT EXISTS genvar_app_favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  app_id INTEGER NOT NULL REFERENCES genvar_apps(id) ON DELETE CASCADE,
  folder_name TEXT NOT NULL DEFAULT 'Favorit Utama',
  list_status TEXT NOT NULL DEFAULT 'favorite',
  personal_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, app_id)
);

-- 5. APP REVIEWS & RATINGS
CREATE TABLE IF NOT EXISTS genvar_app_reviews (
  id SERIAL PRIMARY KEY,
  app_id INTEGER NOT NULL REFERENCES genvar_apps(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Pengguna GENVAR',
  rating INTEGER NOT NULL DEFAULT 5,
  title TEXT NOT NULL DEFAULT '',
  comment TEXT NOT NULL DEFAULT '',
  platform_used TEXT NOT NULL DEFAULT 'Android',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_genvar_app_reviews_app ON genvar_app_reviews(app_id);

-- 6. DEVELOPER SUBMISSIONS (Admin Review Gate Before Public Listing)
CREATE TABLE IF NOT EXISTS genvar_app_submissions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  submitter_email TEXT NOT NULL DEFAULT '',
  app_name TEXT NOT NULL,
  developer_name TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  icon_url TEXT NOT NULL DEFAULT '',
  screenshots_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  platforms_json JSONB NOT NULL DEFAULT '["Android"]'::jsonb,
  version_label TEXT NOT NULL DEFAULT '1.0.0',
  size_label TEXT NOT NULL DEFAULT '25 MB',
  pricing_type TEXT NOT NULL DEFAULT 'free',
  price_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  official_website_url TEXT NOT NULL DEFAULT '',
  google_play_url TEXT NOT NULL DEFAULT '',
  app_store_url TEXT NOT NULL DEFAULT '',
  desktop_download_url TEXT NOT NULL DEFAULT '',
  web_app_url TEXT NOT NULL DEFAULT '',
  permissions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  features_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  languages_json JSONB NOT NULL DEFAULT '["Indonesia","English"]'::jsonb,
  countries_json JSONB NOT NULL DEFAULT '["ID","GLOBAL"]'::jsonb,
  review_status TEXT NOT NULL DEFAULT 'pending_review',
  admin_notes TEXT NOT NULL DEFAULT '',
  approved_app_id INTEGER REFERENCES genvar_apps(id) ON DELETE SET NULL,
  reviewed_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. APP VERSION UPDATES & CHANGELOGS
CREATE TABLE IF NOT EXISTS genvar_app_updates (
  id SERIAL PRIMARY KEY,
  app_id INTEGER NOT NULL REFERENCES genvar_apps(id) ON DELETE CASCADE,
  version_label TEXT NOT NULL,
  release_date TEXT NOT NULL,
  changelog TEXT NOT NULL DEFAULT '',
  security_patch_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. SUSPICIOUS / FAKE APP REPORTS
CREATE TABLE IF NOT EXISTS genvar_app_reports (
  id SERIAL PRIMARY KEY,
  app_id INTEGER REFERENCES genvar_apps(id) ON DELETE SET NULL,
  app_name TEXT NOT NULL,
  reporter_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reporter_email TEXT NOT NULL DEFAULT 'guest@genvar.world',
  reason_category TEXT NOT NULL DEFAULT 'suspicious_link',
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  resolution_note TEXT NOT NULL DEFAULT '',
  reviewed_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. USER REGION / LANGUAGE / CURRENCY / OS PREFERENCES & RECENT HISTORY
CREATE TABLE IF NOT EXISTS genvar_app_user_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  preferred_country TEXT NOT NULL DEFAULT 'ID',
  preferred_language TEXT NOT NULL DEFAULT 'id',
  preferred_currency TEXT NOT NULL DEFAULT 'IDR',
  preferred_os TEXT NOT NULL DEFAULT 'all',
  recent_app_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable PostgreSQL Row Level Security across all 9 GENVAR APP WORLD tables
DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'genvar_app_categories',
    'genvar_app_developers',
    'genvar_apps',
    'genvar_app_favorites',
    'genvar_app_reviews',
    'genvar_app_submissions',
    'genvar_app_updates',
    'genvar_app_reports',
    'genvar_app_user_preferences'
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
