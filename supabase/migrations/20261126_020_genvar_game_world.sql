-- ==============================================================================
-- GENVAR GAME WORLD — GLOBAL GAMING UNIVERSE (MODULE 72)
-- Extends existing games/gaming tables without duplicating or removing old data
-- ==============================================================================

ALTER TABLE games ADD COLUMN IF NOT EXISTS genre_code text DEFAULT 'A' NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS price_idr integer DEFAULT 0 NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS is_free boolean DEFAULT true NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS is_genvar_original boolean DEFAULT false NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS is_creator_game boolean DEFAULT false NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS file_size_mb double precision DEFAULT 4.5 NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS language text DEFAULT 'Indonesia / English' NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS game_mode text DEFAULT 'Single Player' NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS rating_avg double precision DEFAULT 4.8 NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS rating_count integer DEFAULT 1 NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS downloads_count integer DEFAULT 0 NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS play_count integer DEFAULT 0 NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS status text DEFAULT 'PUBLISHED' NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS html_bundle text DEFAULT '' NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS is_editors_choice boolean DEFAULT false NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS is_trending boolean DEFAULT false NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS is_new_release boolean DEFAULT false NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS trailer_url text DEFAULT '' NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS screenshots_json jsonb DEFAULT '[]'::jsonb NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS device_requirements text DEFAULT 'Browser Modern (Chrome, Safari, Edge, Firefox) • RAM 2GB+' NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS copyright_info text DEFAULT '© PT GENVAR WORLD — Hak Cipta Terlindungi' NOT NULL;
ALTER TABLE games ADD COLUMN IF NOT EXISTS privacy_policy text DEFAULT 'Progres permainan disimpan aman di akun PT GENVAR WORLD.' NOT NULL;

CREATE TABLE IF NOT EXISTS game_versions (
  id serial PRIMARY KEY,
  game_id integer REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  version_label text DEFAULT '1.0.0' NOT NULL,
  changelog text DEFAULT '' NOT NULL,
  file_size_mb double precision DEFAULT 4.5 NOT NULL,
  html_bundle text DEFAULT '' NOT NULL,
  is_latest boolean DEFAULT true NOT NULL,
  created_by_email text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_projects (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  genre text DEFAULT 'Racing' NOT NULL,
  engine_type text DEFAULT 'GENVAR WebGL/HTML5 Studio' NOT NULL,
  creation_mode text DEFAULT 'manual' NOT NULL,
  ai_prompt text DEFAULT '' NOT NULL,
  design_doc_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  scene_config_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  code_html text DEFAULT '' NOT NULL,
  code_css text DEFAULT '' NOT NULL,
  code_js text DEFAULT '' NOT NULL,
  compiled_html text DEFAULT '' NOT NULL,
  audio_config_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  status text DEFAULT 'DRAFT' NOT NULL,
  published_game_id integer REFERENCES games(id) ON DELETE SET NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_assets (
  id serial PRIMARY KEY,
  creator_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  title text NOT NULL,
  asset_type text DEFAULT 'Template' NOT NULL,
  category text DEFAULT 'Game Templates' NOT NULL,
  description text DEFAULT '' NOT NULL,
  preview_url text DEFAULT '' NOT NULL,
  data_payload_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  price_idr integer DEFAULT 0 NOT NULL,
  is_free boolean DEFAULT true NOT NULL,
  is_published boolean DEFAULT true NOT NULL,
  sales_count integer DEFAULT 0 NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_imports (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  title text NOT NULL,
  import_type text DEFAULT 'zip_html5' NOT NULL,
  original_filename text NOT NULL,
  file_size_bytes integer DEFAULT 0 NOT NULL,
  manifest_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  files_summary_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  security_scan_status text DEFAULT 'passed' NOT NULL,
  security_scan_notes text DEFAULT '' NOT NULL,
  sandbox_html text DEFAULT '' NOT NULL,
  copyright_confirmed boolean DEFAULT false NOT NULL,
  status text DEFAULT 'READY' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_builds (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  project_id integer REFERENCES game_projects(id) ON DELETE SET NULL,
  game_id integer REFERENCES games(id) ON DELETE SET NULL,
  app_name text NOT NULL,
  package_name text NOT NULL,
  version_name text DEFAULT '1.0.0' NOT NULL,
  version_code integer DEFAULT 1 NOT NULL,
  build_target text DEFAULT 'APK' NOT NULL,
  permissions_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  signing_mode text DEFAULT 'debug_or_keystore_pending' NOT NULL,
  build_status text DEFAULT 'BUNDLE_READY_ANDROID_CLI_REQUIRED' NOT NULL,
  build_logs text DEFAULT '' NOT NULL,
  download_bundle_url text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_publications (
  id serial PRIMARY KEY,
  game_id integer REFERENCES games(id) ON DELETE CASCADE NOT NULL UNIQUE,
  project_id integer REFERENCES game_projects(id) ON DELETE SET NULL,
  publisher_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  permanent_slug text NOT NULL UNIQUE,
  status text DEFAULT 'UNDER REVIEW' NOT NULL,
  copyright_declared boolean DEFAULT true NOT NULL,
  privacy_policy_text text DEFAULT '' NOT NULL,
  review_notes text DEFAULT '' NOT NULL,
  reviewed_by_email text DEFAULT '' NOT NULL,
  published_at timestamp,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_reviews (
  id serial PRIMARY KEY,
  game_id integer REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  gamer_tag text DEFAULT 'Player' NOT NULL,
  rating integer DEFAULT 5 NOT NULL,
  comment text DEFAULT '' NOT NULL,
  helpful_count integer DEFAULT 0 NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_favorites (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  game_id integer REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  is_wishlist boolean DEFAULT false NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  UNIQUE(user_id, game_id)
);

CREATE TABLE IF NOT EXISTS game_library (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  game_id integer REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  ownership_type text DEFAULT 'free_claim' NOT NULL,
  is_downloaded boolean DEFAULT false NOT NULL,
  installed_version text DEFAULT '1.0.0' NOT NULL,
  last_played_at timestamp DEFAULT now() NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  UNIQUE(user_id, game_id)
);

CREATE TABLE IF NOT EXISTS game_progress (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  game_id integer REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  level_number integer DEFAULT 1 NOT NULL,
  score integer DEFAULT 0 NOT NULL,
  progress_pct integer DEFAULT 0 NOT NULL,
  state_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL,
  UNIQUE(user_id, game_id)
);

CREATE TABLE IF NOT EXISTS game_achievements (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  game_id integer REFERENCES games(id) ON DELETE SET NULL,
  badge_code text NOT NULL,
  title text NOT NULL,
  description text DEFAULT '' NOT NULL,
  points integer DEFAULT 50 NOT NULL,
  unlocked_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_orders (
  id serial PRIMARY KEY,
  order_code text NOT NULL UNIQUE,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  items_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  subtotal_idr integer DEFAULT 0 NOT NULL,
  voucher_code text DEFAULT '' NOT NULL,
  discount_idr integer DEFAULT 0 NOT NULL,
  total_idr integer DEFAULT 0 NOT NULL,
  currency text DEFAULT 'IDR' NOT NULL,
  payment_method text DEFAULT 'PT GENVAR Pay / Virtual Invoice' NOT NULL,
  status text DEFAULT 'paid_verified' NOT NULL,
  refund_status text DEFAULT 'none' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_transactions (
  id serial PRIMARY KEY,
  order_id integer REFERENCES game_orders(id) ON DELETE SET NULL,
  buyer_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  creator_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  item_type text DEFAULT 'game' NOT NULL,
  item_title text NOT NULL,
  gross_idr integer DEFAULT 0 NOT NULL,
  platform_fee_idr integer DEFAULT 0 NOT NULL,
  creator_net_idr integer DEFAULT 0 NOT NULL,
  status text DEFAULT 'settled' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_creator_profiles (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  studio_name text NOT NULL,
  bio text DEFAULT '' NOT NULL,
  website_url text DEFAULT '' NOT NULL,
  country text DEFAULT 'Indonesia' NOT NULL,
  is_verified boolean DEFAULT false NOT NULL,
  support_email text DEFAULT '' NOT NULL,
  payout_bank_info text DEFAULT '' NOT NULL,
  total_followers integer DEFAULT 0 NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_creator_revenues (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  gross_sales_idr integer DEFAULT 0 NOT NULL,
  platform_commission_idr integer DEFAULT 0 NOT NULL,
  available_balance_idr integer DEFAULT 0 NOT NULL,
  withdrawn_total_idr integer DEFAULT 0 NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_payouts (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  amount_idr integer NOT NULL,
  destination_info text NOT NULL,
  status text DEFAULT 'PENDING_REVIEW' NOT NULL,
  admin_note text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_reports (
  id serial PRIMARY KEY,
  game_id integer REFERENCES games(id) ON DELETE CASCADE NOT NULL,
  reporter_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  reporter_email text DEFAULT '' NOT NULL,
  reason text NOT NULL,
  details text DEFAULT '' NOT NULL,
  status text DEFAULT 'OPEN' NOT NULL,
  resolution_note text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_moderation (
  id serial PRIMARY KEY,
  admin_email text NOT NULL,
  action_type text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  notes text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS game_analytics (
  id serial PRIMARY KEY,
  game_id integer REFERENCES games(id) ON DELETE CASCADE NOT NULL UNIQUE,
  plays_count integer DEFAULT 0 NOT NULL,
  unique_players_count integer DEFAULT 0 NOT NULL,
  downloads_count integer DEFAULT 0 NOT NULL,
  purchases_count integer DEFAULT 0 NOT NULL,
  avg_session_seconds integer DEFAULT 0 NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_game_projects_user ON game_projects(user_id);
CREATE INDEX IF NOT EXISTS idx_game_publications_status ON game_publications(status);
CREATE INDEX IF NOT EXISTS idx_game_reviews_game ON game_reviews(game_id);
CREATE INDEX IF NOT EXISTS idx_game_library_user ON game_library(user_id);
CREATE INDEX IF NOT EXISTS idx_game_orders_user ON game_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_game_reports_status ON game_reports(status);

DO $$
DECLARE tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'game_versions','game_projects','game_assets','game_imports','game_builds',
    'game_publications','game_reviews','game_favorites','game_library','game_progress',
    'game_achievements','game_orders','game_transactions','game_creator_profiles',
    'game_creator_revenues','game_payouts','game_reports','game_moderation','game_analytics'
  ]) LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tbl);
    EXECUTE format('DROP POLICY IF EXISTS allow_all_%I ON %I', tbl, tbl);
    EXECUTE format('CREATE POLICY allow_all_%I ON %I FOR ALL USING (true) WITH CHECK (true)', tbl, tbl);
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ai_studio_app_user;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ai_studio_app_user;
  END IF;
END $$;
