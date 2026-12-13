-- ==============================================================================
-- GJTV SPORTS NETWORK — INTERNATIONAL SPORTS BROADCASTING (PT GENVAR WORLD)
-- Tables: sports_channels, sports_competitions, sports_clubs, sports_matches,
--         sports_news, sports_videos, sports_user_library, sports_network_settings
-- ==============================================================================

CREATE TABLE IF NOT EXISTS sports_network_settings (
  id serial PRIMARY KEY,
  module_key text DEFAULT 'gjtv_sports' NOT NULL UNIQUE,
  brand_name text DEFAULT 'GJTV SPORTS NETWORK' NOT NULL,
  subtitle text DEFAULT 'INTERNATIONAL SPORTS BROADCASTING' NOT NULL,
  tagline text DEFAULT 'THE WORLD OF SPORTS. LIVE. EXCLUSIVE. EVERYWHERE.' NOT NULL,
  logo_url text DEFAULT '' NOT NULL,
  hero_banner_url text DEFAULT '/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg' NOT NULL,
  smart_tv_enabled boolean DEFAULT true NOT NULL,
  chromecast_enabled boolean DEFAULT true NOT NULL,
  updated_by_email text DEFAULT '' NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sports_channels (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  sport_category text NOT NULL,
  channel_number text NOT NULL,
  description text DEFAULT '' NOT NULL,
  stream_url text DEFAULT '' NOT NULL,
  stream_type text DEFAULT 'unconnected' NOT NULL,
  license_note text DEFAULT '' NOT NULL,
  quality_options_json jsonb DEFAULT '["HD","Full HD"]'::jsonb NOT NULL,
  is_live boolean DEFAULT false NOT NULL,
  is_enabled boolean DEFAULT true NOT NULL,
  current_program text DEFAULT '' NOT NULL,
  next_program text DEFAULT '' NOT NULL,
  thumbnail_url text DEFAULT '/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg' NOT NULL,
  sort_order integer DEFAULT 10 NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sports_competitions (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  region text DEFAULT 'International' NOT NULL,
  season text DEFAULT '2026/2027' NOT NULL,
  focus_type text DEFAULT 'league' NOT NULL,
  summary text DEFAULT '' NOT NULL,
  standings_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  data_source_label text DEFAULT 'Jadwal & Klasemen Resmi Terkurasi (Database GJTV Sports)' NOT NULL,
  sort_order integer DEFAULT 10 NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sports_clubs (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  short_name text NOT NULL,
  country text DEFAULT 'Indonesia' NOT NULL,
  competition_slug text NOT NULL,
  founded_year text DEFAULT '1933' NOT NULL,
  stadium_name text DEFAULT '' NOT NULL,
  coach_name text DEFAULT '' NOT NULL,
  primary_color text DEFAULT '#1D4ED8' NOT NULL,
  secondary_color text DEFAULT '#10B981' NOT NULL,
  squad_summary_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  club_history text DEFAULT '' NOT NULL,
  is_featured boolean DEFAULT false NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sports_matches (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  competition_slug text NOT NULL,
  sport_category text DEFAULT 'Football' NOT NULL,
  home_team text NOT NULL,
  away_team text NOT NULL,
  home_score integer,
  away_score integer,
  match_status text DEFAULT 'SCHEDULED' NOT NULL,
  kickoff_at text NOT NULL,
  venue text DEFAULT '' NOT NULL,
  stats_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  lineups_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  data_source_label text DEFAULT 'Jadwal & Klasemen Resmi Terkurasi (Database GJTV Sports)' NOT NULL,
  updated_by_email text DEFAULT '' NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sports_news (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  category text DEFAULT 'Latest' NOT NULL,
  competition_slug text DEFAULT 'liga-indonesia' NOT NULL,
  title text NOT NULL,
  summary text DEFAULT '' NOT NULL,
  body text NOT NULL,
  author_name text DEFAULT 'Redaksi GJTV Sports' NOT NULL,
  source_name text NOT NULL,
  source_url text DEFAULT '' NOT NULL,
  image_url text DEFAULT '/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg' NOT NULL,
  published_at text NOT NULL,
  is_published boolean DEFAULT true NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sports_videos (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  video_type text DEFAULT 'Highlight' NOT NULL,
  sport_category text DEFAULT 'Football' NOT NULL,
  competition_slug text DEFAULT 'liga-indonesia' NOT NULL,
  title text NOT NULL,
  description text DEFAULT '' NOT NULL,
  video_url text DEFAULT '' NOT NULL,
  thumbnail_url text DEFAULT '/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg' NOT NULL,
  duration_label text DEFAULT '04:30' NOT NULL,
  quality_label text DEFAULT 'Full HD' NOT NULL,
  is_licensed boolean DEFAULT false NOT NULL,
  license_note text DEFAULT '' NOT NULL,
  allow_download boolean DEFAULT false NOT NULL,
  views_count integer DEFAULT 0 NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS sports_user_library (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  item_type text NOT NULL,
  item_id integer NOT NULL,
  is_favorite boolean DEFAULT true NOT NULL,
  last_watched_at timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sports_channels_cat ON sports_channels(sport_category);
CREATE INDEX IF NOT EXISTS idx_sports_matches_comp ON sports_matches(competition_slug);
CREATE INDEX IF NOT EXISTS idx_sports_news_cat ON sports_news(category);
CREATE INDEX IF NOT EXISTS idx_sports_videos_type ON sports_videos(video_type);
CREATE INDEX IF NOT EXISTS idx_sports_user_library_user ON sports_user_library(user_id);

DO $$
DECLARE tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'sports_network_settings','sports_channels','sports_competitions','sports_clubs',
    'sports_matches','sports_news','sports_videos','sports_user_library'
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
