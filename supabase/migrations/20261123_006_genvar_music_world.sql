-- PT GENVAR WORLD — GENVAR MUSIC WORLD MIGRATION
-- Creates all 17 music_* tables with indexes, RLS, and ai_studio_app_user permissions

CREATE TABLE IF NOT EXISTS public.music_site_settings (
  id SERIAL PRIMARY KEY,
  brand_name TEXT NOT NULL DEFAULT 'GENVAR MUSIC WORLD',
  slogan TEXT NOT NULL DEFAULT 'Satu Dunia, Sejuta Musik, Satu Panggung Hiburan.',
  parent_company TEXT NOT NULL DEFAULT 'PT GENVAR WORLD',
  primary_color TEXT NOT NULL DEFAULT '#D97706',
  accent_color TEXT NOT NULL DEFAULT '#0284C7',
  hero_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/music_world_hero_1795423641072.jpg',
  logo_url TEXT NOT NULL DEFAULT '',
  default_audio_quality TEXT NOT NULL DEFAULT 'high',
  custom_icons_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  group_type TEXT NOT NULL DEFAULT 'genre',
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.music_countries (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  language_label TEXT NOT NULL DEFAULT '',
  traditional_style TEXT NOT NULL DEFAULT '',
  modern_scene TEXT NOT NULL DEFAULT '',
  featured_genres TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.music_artists (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  artist_type TEXT NOT NULL DEFAULT 'singer',
  country_code TEXT NOT NULL DEFAULT 'ID',
  genre_slug TEXT NOT NULL DEFAULT 'pop-indonesia',
  bio TEXT NOT NULL DEFAULT '',
  avatar_url TEXT NOT NULL DEFAULT '/src/assets/images/music_world_hero_1795423641072.jpg',
  follower_count INTEGER NOT NULL DEFAULT 0,
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_albums (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  artist_id INTEGER REFERENCES public.music_artists(id) ON DELETE SET NULL,
  artist_name TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'ID',
  genre_slug TEXT NOT NULL DEFAULT 'pop-indonesia',
  release_year TEXT NOT NULL DEFAULT '2026',
  cover_url TEXT NOT NULL DEFAULT '/src/assets/images/music_world_hero_1795423641072.jpg',
  license_type TEXT NOT NULL DEFAULT 'Lisensi Resmi Studio PT GENVAR WORLD',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_tracks (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  artist_name TEXT NOT NULL,
  album_title TEXT NOT NULL DEFAULT 'Single Resmi',
  category_slug TEXT NOT NULL DEFAULT 'pop-indonesia',
  country_code TEXT NOT NULL DEFAULT 'ID',
  region_label TEXT NOT NULL DEFAULT 'Nasional',
  bpm INTEGER NOT NULL DEFAULT 118,
  musical_key TEXT NOT NULL DEFAULT 'C Major',
  duration_sec INTEGER NOT NULL DEFAULT 90,
  cover_url TEXT NOT NULL DEFAULT '/src/assets/images/music_world_hero_1795423641072.jpg',
  audio_url TEXT NOT NULL DEFAULT '',
  synth_preset TEXT NOT NULL DEFAULT 'pop_groove',
  lyrics_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  license_status TEXT NOT NULL DEFAULT 'official_studio',
  license_owner TEXT NOT NULL DEFAULT 'PT GENVAR WORLD Studio',
  allow_offline BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured_today BOOLEAN NOT NULL DEFAULT FALSE,
  is_editor_pick BOOLEAN NOT NULL DEFAULT FALSE,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  is_karaoke_ready BOOLEAN NOT NULL DEFAULT TRUE,
  plays_count INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  uploaded_by_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_playlists (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  owner_user_id INTEGER REFERENCES public.users(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL DEFAULT 'Kurator GENVAR MUSIC',
  country_code TEXT NOT NULL DEFAULT 'ID',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  is_official BOOLEAN NOT NULL DEFAULT FALSE,
  track_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cover_url TEXT NOT NULL DEFAULT '/src/assets/images/music_world_hero_1795423641072.jpg',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  track_id INTEGER NOT NULL REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, track_id)
);

CREATE TABLE IF NOT EXISTS public.music_track_likes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  track_id INTEGER NOT NULL REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, track_id)
);

CREATE TABLE IF NOT EXISTS public.music_play_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  track_id INTEGER NOT NULL REFERENCES public.music_tracks(id) ON DELETE CASCADE,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_artist_follows (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  artist_id INTEGER NOT NULL REFERENCES public.music_artists(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, artist_id)
);

CREATE TABLE IF NOT EXISTS public.music_recordings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL DEFAULT 'Pengguna GENVAR',
  title TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'microphone',
  track_id INTEGER REFERENCES public.music_tracks(id) ON DELETE SET NULL,
  mime_type TEXT NOT NULL DEFAULT 'audio/webm',
  duration_sec INTEGER NOT NULL DEFAULT 0,
  media_data_url TEXT NOT NULL,
  is_public BOOLEAN NOT NULL DEFAULT FALSE,
  likes_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_karaoke_rooms (
  id SERIAL PRIMARY KEY,
  room_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  track_id INTEGER REFERENCES public.music_tracks(id) ON DELETE SET NULL,
  host_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  host_name TEXT NOT NULL DEFAULT 'Host Karaoke',
  is_competition BOOLEAN NOT NULL DEFAULT FALSE,
  participants_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_live BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_instruments (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  family TEXT NOT NULL DEFAULT 'keyboard',
  origin_label TEXT NOT NULL DEFAULT 'Internasional',
  description TEXT NOT NULL DEFAULT '',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS public.music_comments (
  id SERIAL PRIMARY KEY,
  target_type TEXT NOT NULL DEFAULT 'track',
  target_id INTEGER NOT NULL,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_reports (
  id SERIAL PRIMARY KEY,
  reporter_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  reviewed_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.music_user_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  theme_mode TEXT NOT NULL DEFAULT 'dark',
  accent_color TEXT NOT NULL DEFAULT '#D97706',
  bg_style TEXT NOT NULL DEFAULT 'concert',
  audio_quality TEXT NOT NULL DEFAULT 'high',
  language TEXT NOT NULL DEFAULT 'id',
  eq_preset_json JSONB NOT NULL DEFAULT '{"bass":2,"lowMid":0,"mid":0,"highMid":1,"treble":2}'::jsonb,
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_profile_public BOOLEAN NOT NULL DEFAULT TRUE,
  mic_gain INTEGER NOT NULL DEFAULT 100,
  camera_allowed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_music_tracks_cat ON public.music_tracks(category_slug, country_code);
CREATE INDEX IF NOT EXISTS idx_music_tracks_plays ON public.music_tracks(plays_count DESC, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_music_rec_public ON public.music_recordings(is_public, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_music_comments_target ON public.music_comments(target_type, target_id, created_at DESC);

DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'music_site_settings','music_categories','music_countries','music_artists',
    'music_albums','music_tracks','music_playlists','music_favorites',
    'music_track_likes','music_play_history','music_artist_follows','music_recordings',
    'music_karaoke_rooms','music_instruments','music_comments','music_reports',
    'music_user_preferences'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    FOREACH t IN ARRAY tbls LOOP
      EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.%I TO ai_studio_app_user', t);
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_app_all', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO ai_studio_app_user USING (true) WITH CHECK (true)', t || '_app_all', t);
    END LOOP;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ai_studio_app_user;
  END IF;
END $$;
