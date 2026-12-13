-- PT GENVAR WORLD — MODUL 5: GENVAR WORLD DRAMA & MOVIE CENTER (013)
-- 11 PostgreSQL tables + Row Level Security (RLS)

CREATE TABLE IF NOT EXISTS entertainment_categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  media_kind TEXT NOT NULL DEFAULT 'drama',
  country_code TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  subcategories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entertainment_genres (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  accent_hex TEXT NOT NULL DEFAULT '#2563EB',
  sort_order INTEGER NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entertainment_dramas (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  synopsis TEXT NOT NULL DEFAULT '',
  category_slug TEXT NOT NULL,
  subcategory TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Indonesia',
  release_year INTEGER NOT NULL DEFAULT 2026,
  genres_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cast_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  director TEXT NOT NULL DEFAULT '',
  poster_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  trailer_url TEXT NOT NULL DEFAULT '',
  access_tier TEXT NOT NULL DEFAULT 'free',
  rating_avg DOUBLE PRECISION NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  views_count INTEGER NOT NULL DEFAULT 0,
  total_episodes INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_original BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  allow_offline_download BOOLEAN NOT NULL DEFAULT FALSE,
  license_owner TEXT NOT NULL DEFAULT 'PT GENVAR WORLD Studio',
  status TEXT NOT NULL DEFAULT 'published',
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ent_dramas_cat ON entertainment_dramas (category_slug, status);

CREATE TABLE IF NOT EXISTS entertainment_movies (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  synopsis TEXT NOT NULL DEFAULT '',
  category_slug TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Indonesia',
  release_year INTEGER NOT NULL DEFAULT 2026,
  duration_min INTEGER NOT NULL DEFAULT 95,
  genres_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cast_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  director TEXT NOT NULL DEFAULT '',
  poster_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  trailer_url TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  hls_url TEXT NOT NULL DEFAULT '',
  dash_url TEXT NOT NULL DEFAULT '',
  quality_urls_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  audio_languages_json JSONB NOT NULL DEFAULT '["Indonesia"]'::jsonb,
  access_tier TEXT NOT NULL DEFAULT 'free',
  rating_avg DOUBLE PRECISION NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  views_count INTEGER NOT NULL DEFAULT 0,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_original BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  allow_offline_download BOOLEAN NOT NULL DEFAULT FALSE,
  license_owner TEXT NOT NULL DEFAULT 'PT GENVAR WORLD Studio',
  status TEXT NOT NULL DEFAULT 'published',
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ent_movies_cat ON entertainment_movies (category_slug, status);

CREATE TABLE IF NOT EXISTS entertainment_seasons (
  id SERIAL PRIMARY KEY,
  drama_id INTEGER NOT NULL REFERENCES entertainment_dramas(id) ON DELETE CASCADE,
  season_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL DEFAULT 'Season 1',
  synopsis TEXT NOT NULL DEFAULT '',
  release_year INTEGER NOT NULL DEFAULT 2026,
  poster_url TEXT NOT NULL DEFAULT '',
  episode_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entertainment_episodes (
  id SERIAL PRIMARY KEY,
  drama_id INTEGER NOT NULL REFERENCES entertainment_dramas(id) ON DELETE CASCADE,
  season_id INTEGER NOT NULL REFERENCES entertainment_seasons(id) ON DELETE CASCADE,
  episode_number INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  synopsis TEXT NOT NULL DEFAULT '',
  duration_min INTEGER NOT NULL DEFAULT 45,
  duration_sec INTEGER NOT NULL DEFAULT 2700,
  intro_end_sec INTEGER NOT NULL DEFAULT 8,
  thumbnail_url TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  hls_url TEXT NOT NULL DEFAULT '',
  dash_url TEXT NOT NULL DEFAULT '',
  quality_urls_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  audio_languages_json JSONB NOT NULL DEFAULT '["Indonesia"]'::jsonb,
  allow_offline_download BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'published',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ent_ep_drama_season ON entertainment_episodes (drama_id, season_id, episode_number);

CREATE TABLE IF NOT EXISTS entertainment_subtitles (
  id SERIAL PRIMARY KEY,
  target_type TEXT NOT NULL DEFAULT 'episode',
  movie_id INTEGER REFERENCES entertainment_movies(id) ON DELETE CASCADE,
  episode_id INTEGER REFERENCES entertainment_episodes(id) ON DELETE CASCADE,
  language_code TEXT NOT NULL DEFAULT 'id',
  language_label TEXT NOT NULL DEFAULT 'Bahasa Indonesia',
  format TEXT NOT NULL DEFAULT 'vtt',
  vtt_content TEXT NOT NULL DEFAULT '',
  subtitle_url TEXT NOT NULL DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entertainment_watch_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL DEFAULT 'drama',
  drama_id INTEGER REFERENCES entertainment_dramas(id) ON DELETE CASCADE,
  episode_id INTEGER REFERENCES entertainment_episodes(id) ON DELETE CASCADE,
  movie_id INTEGER REFERENCES entertainment_movies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  poster_url TEXT NOT NULL DEFAULT '',
  season_number INTEGER NOT NULL DEFAULT 1,
  episode_number INTEGER NOT NULL DEFAULT 1,
  last_position_sec INTEGER NOT NULL DEFAULT 0,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  watched_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ent_history_user ON entertainment_watch_history (user_id, watched_at DESC);

CREATE TABLE IF NOT EXISTS entertainment_favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  list_type TEXT NOT NULL DEFAULT 'favorite',
  content_type TEXT NOT NULL DEFAULT 'drama',
  drama_id INTEGER REFERENCES entertainment_dramas(id) ON DELETE CASCADE,
  movie_id INTEGER REFERENCES entertainment_movies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  poster_url TEXT NOT NULL DEFAULT '',
  genres_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  release_year INTEGER NOT NULL DEFAULT 2026,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_ent_fav_user ON entertainment_favorites (user_id, list_type);

CREATE TABLE IF NOT EXISTS entertainment_reviews (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Member PT GENVAR WORLD',
  content_type TEXT NOT NULL DEFAULT 'drama',
  drama_id INTEGER REFERENCES entertainment_dramas(id) ON DELETE CASCADE,
  movie_id INTEGER REFERENCES entertainment_movies(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS entertainment_live_channels (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Live TV',
  description TEXT NOT NULL DEFAULT '',
  poster_url TEXT NOT NULL DEFAULT '',
  stream_url TEXT NOT NULL DEFAULT '',
  hls_url TEXT NOT NULL DEFAULT '',
  schedule_time TEXT NOT NULL DEFAULT 'Setiap Hari · 24 Jam',
  is_live BOOLEAN NOT NULL DEFAULT FALSE,
  is_licensed BOOLEAN NOT NULL DEFAULT TRUE,
  license_owner TEXT NOT NULL DEFAULT 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
  access_tier TEXT NOT NULL DEFAULT 'free',
  viewer_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS) across all 11 entertainment tables
ALTER TABLE entertainment_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_genres ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_dramas ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_movies ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_seasons ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_subtitles ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_watch_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE entertainment_live_channels ENABLE ROW LEVEL SECURITY;

-- Public Read Policies for Published Catalogs & Reviews
DROP POLICY IF EXISTS ent_cat_public_read ON entertainment_categories;
CREATE POLICY ent_cat_public_read ON entertainment_categories FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS ent_genre_public_read ON entertainment_genres;
CREATE POLICY ent_genre_public_read ON entertainment_genres FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS ent_drama_public_read ON entertainment_dramas;
CREATE POLICY ent_drama_public_read ON entertainment_dramas FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS ent_movie_public_read ON entertainment_movies;
CREATE POLICY ent_movie_public_read ON entertainment_movies FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS ent_season_public_read ON entertainment_seasons;
CREATE POLICY ent_season_public_read ON entertainment_seasons FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS ent_episode_public_read ON entertainment_episodes;
CREATE POLICY ent_episode_public_read ON entertainment_episodes FOR SELECT USING (status = 'published');

DROP POLICY IF EXISTS ent_sub_public_read ON entertainment_subtitles;
CREATE POLICY ent_sub_public_read ON entertainment_subtitles FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS ent_live_public_read ON entertainment_live_channels;
CREATE POLICY ent_live_public_read ON entertainment_live_channels FOR SELECT USING (status = 'active');

DROP POLICY IF EXISTS ent_rev_public_read ON entertainment_reviews;
CREATE POLICY ent_rev_public_read ON entertainment_reviews FOR SELECT USING (is_published = TRUE);

-- Owner/User-Scoped RLS Policies for Watch History, Favorites, Reviews
DROP POLICY IF EXISTS ent_hist_user_rw ON entertainment_watch_history;
CREATE POLICY ent_hist_user_rw ON entertainment_watch_history FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS ent_fav_user_rw ON entertainment_favorites;
CREATE POLICY ent_fav_user_rw ON entertainment_favorites FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS ent_rev_user_rw ON entertainment_reviews;
CREATE POLICY ent_rev_user_rw ON entertainment_reviews FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

-- Backend Application Role Policies & Least-Privilege DML Grants (matching existing PT GENVAR WORLD tables)
DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'entertainment_categories',
    'entertainment_genres',
    'entertainment_dramas',
    'entertainment_movies',
    'entertainment_seasons',
    'entertainment_episodes',
    'entertainment_subtitles',
    'entertainment_watch_history',
    'entertainment_favorites',
    'entertainment_reviews',
    'entertainment_live_channels'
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

