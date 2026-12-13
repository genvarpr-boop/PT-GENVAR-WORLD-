-- PT GENVAR WORLD — PERMANENT MASTER EXPANSION MIGRATION (012)
-- 8 specialized PostgreSQL tables for GENBUMI, GENLOKER, GENVAR BUILDING, GENVAR VERIFIED,
-- GENVAR TRUST CENTER, GENVAR ACCOUNT HEALTH, GLOBAL DEVELOPER CENTER & GLOBAL APPLICATION DIRECTORY.

CREATE TABLE IF NOT EXISTS expansion_genbumi_snapshots (
  id SERIAL PRIMARY KEY,
  snapshot_kind TEXT NOT NULL DEFAULT 'earthquake',
  source_name TEXT NOT NULL DEFAULT 'BMKG',
  data_kind TEXT NOT NULL DEFAULT 'live',
  title TEXT NOT NULL,
  location_label TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 0,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  captured_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exp_genbumi_kind ON expansion_genbumi_snapshots (snapshot_kind, captured_at DESC);

CREATE TABLE IF NOT EXISTS expansion_genloker_entries (
  id SERIAL PRIMARY KEY,
  entry_kind TEXT NOT NULL DEFAULT 'job',
  country_code TEXT NOT NULL DEFAULT 'ID',
  country_name TEXT NOT NULL DEFAULT 'Indonesia',
  sector TEXT NOT NULL DEFAULT 'Swasta',
  title TEXT NOT NULL,
  organization TEXT NOT NULL DEFAULT '',
  education_level TEXT NOT NULL DEFAULT 'Semua Lulusan',
  experience_level TEXT NOT NULL DEFAULT 'Tanpa Pengalaman',
  min_age_note TEXT NOT NULL DEFAULT 'Sesuai ketentuan hukum ketenagakerjaan',
  salary_monthly DOUBLE PRECISION NOT NULL DEFAULT 0,
  salary_currency TEXT NOT NULL DEFAULT 'IDR',
  summary TEXT NOT NULL DEFAULT '',
  official_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exp_genloker_kind_priv ON expansion_genloker_entries (entry_kind, is_private, user_id);

CREATE TABLE IF NOT EXISTS expansion_building_projects (
  id SERIAL PRIMARY KEY,
  project_kind TEXT NOT NULL DEFAULT 'architecture',
  category TEXT NOT NULL DEFAULT 'Arsitektur Modern',
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  area_sqm DOUBLE PRECISION NOT NULL DEFAULT 0,
  estimated_cost_idr DOUBLE PRECISION NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'IDR',
  model_key TEXT NOT NULL DEFAULT 'skyscraper',
  media_url TEXT NOT NULL DEFAULT '',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exp_building_kind ON expansion_building_projects (project_kind, is_private, user_id);

CREATE TABLE IF NOT EXISTS expansion_verified_checks (
  id SERIAL PRIMARY KEY,
  platform_slug TEXT NOT NULL,
  platform_name TEXT NOT NULL,
  account_handle TEXT NOT NULL DEFAULT '',
  profile_url TEXT NOT NULL DEFAULT '',
  account_type TEXT NOT NULL DEFAULT 'personal',
  verification_status TEXT NOT NULL DEFAULT 'Menunggu pemeriksaan',
  evidence_note TEXT NOT NULL DEFAULT '',
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  checked_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exp_verified_user ON expansion_verified_checks (user_id, checked_at DESC);

CREATE TABLE IF NOT EXISTS expansion_trust_scans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  target_name TEXT NOT NULL DEFAULT '',
  username TEXT NOT NULL DEFAULT '',
  profile_url TEXT NOT NULL DEFAULT '',
  website_url TEXT NOT NULL DEFAULT '',
  phone_input TEXT NOT NULL DEFAULT '',
  risk_level TEXT NOT NULL DEFAULT 'Perlu pemeriksaan lebih lanjut',
  risk_score INTEGER NOT NULL DEFAULT 0,
  reasons_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  indicators_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  protection_steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  source_label TEXT NOT NULL DEFAULT 'Analisis Indikator Domain & Pola Lokal',
  limitation_note TEXT NOT NULL DEFAULT '',
  scanned_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exp_trust_user ON expansion_trust_scans (user_id, scanned_at DESC);

CREATE TABLE IF NOT EXISTS expansion_account_health_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_kind TEXT NOT NULL DEFAULT 'security_check',
  platform TEXT NOT NULL DEFAULT 'YouTube',
  title TEXT NOT NULL,
  followers_count INTEGER NOT NULL DEFAULT 0,
  engagement_rate_pct DOUBLE PRECISION NOT NULL DEFAULT 0,
  revenue_amount_idr DOUBLE PRECISION NOT NULL DEFAULT 0,
  notes TEXT NOT NULL DEFAULT '',
  scheduled_date TEXT NOT NULL DEFAULT '',
  checklist_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_exp_health_user ON expansion_account_health_logs (user_id, log_kind, created_at DESC);

CREATE TABLE IF NOT EXISTS expansion_developer_assets (
  id SERIAL PRIMARY KEY,
  asset_kind TEXT NOT NULL DEFAULT 'source_code',
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Core',
  env_var_name TEXT NOT NULL DEFAULT '',
  connection_status TEXT NOT NULL DEFAULT 'BELUM TERHUBUNG',
  code_or_config TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expansion_app_directory (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Produktivitas',
  description TEXT NOT NULL DEFAULT '',
  icon_key TEXT NOT NULL DEFAULT 'globe',
  logo_url TEXT NOT NULL DEFAULT '',
  official_url TEXT NOT NULL DEFAULT '',
  integration_status TEXT NOT NULL DEFAULT 'BELUM TERHUBUNG',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON
  expansion_genbumi_snapshots,
  expansion_genloker_entries,
  expansion_building_projects,
  expansion_verified_checks,
  expansion_trust_scans,
  expansion_account_health_logs,
  expansion_developer_assets,
  expansion_app_directory
TO ai_studio_app_user;

GRANT USAGE, SELECT ON SEQUENCE
  expansion_genbumi_snapshots_id_seq,
  expansion_genloker_entries_id_seq,
  expansion_building_projects_id_seq,
  expansion_verified_checks_id_seq,
  expansion_trust_scans_id_seq,
  expansion_account_health_logs_id_seq,
  expansion_developer_assets_id_seq,
  expansion_app_directory_id_seq
TO ai_studio_app_user;
