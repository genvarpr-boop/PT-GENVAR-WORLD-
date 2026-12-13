-- PT GENVAR WORLD — ULTIMATE GLOBAL ECOSYSTEM (FINAL MASTER BUILD)
-- Migration 024: Strategi Struktur PT GENVAR WORLD, GENVAR HORROR, GENVAR LIFE, GENVAR MASJID & KA'BAH

CREATE TABLE IF NOT EXISTS public.ptgw_strategy_settings (
  id SERIAL PRIMARY KEY,
  module_key TEXT NOT NULL UNIQUE DEFAULT 'genvar_strategi_struktur',
  company_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD',
  main_control_title TEXT NOT NULL DEFAULT 'STRATEGI STRUKTUR PT GENVAR WORLD',
  tagline TEXT NOT NULL DEFAULT 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
  success_motto TEXT NOT NULL DEFAULT 'KUNCI SUKSES UNTUK SEMUA',
  vision TEXT NOT NULL DEFAULT 'Membangun satu ekosistem digital global terpadu yang memberdayakan kreativitas, teknologi, pendidikan, bisnis, hiburan, spiritualitas, dan kesejahteraan keluarga manusia di seluruh dunia.',
  mission TEXT NOT NULL DEFAULT 'Menghadirkan platform terintegrasi berbasis kejujuran data, keamanan berlapis, desain berkelas internasional, dan akses terbuka dari generasi ke generasi.',
  hq_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/pt_genvar_strategy_hq_banner_1795788602107.jpg',
  legacy_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/pt_genvar_legacy_parents_1795788603196.jpg',
  horror_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/genvar_horror_hero_1795788602531.jpg',
  masjid_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/genvar_masjid_kabah_hero_1795788604105.jpg',
  flags_json JSONB NOT NULL DEFAULT '{"allowPublicProposals":true,"strictFinancialZeroFake":true,"allowCameraHorrorWithConsent":true}'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ptgw_org_units (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  tier_level INTEGER NOT NULL DEFAULT 3,
  unit_type TEXT NOT NULL DEFAULT 'department',
  code TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  holder_name TEXT NOT NULL DEFAULT '',
  parent_slug TEXT NOT NULL DEFAULT 'pt-genvar-world',
  linked_module_id TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  operational_notes TEXT NOT NULL DEFAULT '',
  target_summary TEXT NOT NULL DEFAULT '',
  budget_idr DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  sort_order INTEGER NOT NULL DEFAULT 10,
  is_official BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ptgw_roadmap_and_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  record_kind TEXT NOT NULL DEFAULT 'roadmap_stage',
  planning_horizon TEXT NOT NULL DEFAULT 'strategic',
  phase_number TEXT NOT NULL DEFAULT '01',
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  owner_unit TEXT NOT NULL DEFAULT 'STRATEGI STRUKTUR PT GENVAR WORLD',
  target_kpi TEXT NOT NULL DEFAULT '',
  target_date TEXT NOT NULL DEFAULT '',
  progress_pct INTEGER NOT NULL DEFAULT 0,
  budget_idr DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'planned',
  pin_color TEXT NOT NULL DEFAULT '#1D4ED8',
  notes TEXT NOT NULL DEFAULT '',
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ptgw_partnerships_and_docs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  doc_kind TEXT NOT NULL DEFAULT 'partnership_proposal',
  category TEXT NOT NULL DEFAULT 'B2B Partner',
  organization_name TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL DEFAULT 'ID',
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  official_url TEXT NOT NULL DEFAULT '',
  value_idr DOUBLE PRECISION NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'submitted',
  is_public_legacy BOOLEAN NOT NULL DEFAULT FALSE,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ptgw_horror_entries (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES public.users(id) ON DELETE CASCADE,
  entry_kind TEXT NOT NULL DEFAULT 'encyclopedia',
  category TEXT NOT NULL DEFAULT 'Indonesian Ghost',
  region TEXT NOT NULL DEFAULT 'Nusantara',
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  story_body TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  filter_preset TEXT NOT NULL DEFAULT 'crimson_shadow',
  ai_analysis_text TEXT NOT NULL DEFAULT '',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ptgw_life_family_records (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  record_kind TEXT NOT NULL DEFAULT 'milestone',
  stage_id TEXT NOT NULL DEFAULT 'family',
  member_name TEXT NOT NULL DEFAULT '',
  relation_label TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  is_private BOOLEAN NOT NULL DEFAULT TRUE,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ptgw_masjid_directory (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  category_slug TEXT NOT NULL DEFAULT 'MASJID INDONESIA',
  name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Indonesia',
  built_year TEXT NOT NULL DEFAULT '',
  architectural_style TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  history_body TEXT NOT NULL DEFAULT '',
  official_url TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL DEFAULT -6.1702,
  lng DOUBLE PRECISION NOT NULL DEFAULT 106.8314,
  is_official BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
