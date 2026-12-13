-- PT GENVAR WORLD — GENVAR PLAYSTATION HUB (PS1–PS5) MIGRATION
-- Safe & Idempotent PostgreSQL Migration for Supabase (zdhhhbfgmsjjkxrmyhme) & Runtime DB

CREATE TABLE IF NOT EXISTS public.playstation_catalog (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  console_gen TEXT NOT NULL,
  title TEXT NOT NULL,
  genre TEXT NOT NULL,
  release_year TEXT NOT NULL DEFAULT '',
  publisher TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  cover_url TEXT NOT NULL DEFAULT '',
  play_mode TEXT NOT NULL DEFAULT 'browser_playable',
  playable_engine_key TEXT NOT NULL DEFAULT '',
  compatibility_status TEXT NOT NULL DEFAULT 'playable_browser',
  compatibility_note TEXT NOT NULL DEFAULT '',
  official_url TEXT NOT NULL DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.playstation_player_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  gamer_tag TEXT NOT NULL DEFAULT 'GENVAR_PLAYER',
  favorite_console TEXT NOT NULL DEFAULT 'PS5',
  controller_config_json JSONB NOT NULL DEFAULT '{"buttonScale":100,"opacity":85,"layoutMode":"standard","vibrationEnabled":true,"soundEnabled":true,"volume":75,"videoQuality":"auto"}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.playstation_favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL,
  console_gen TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, game_slug)
);

CREATE TABLE IF NOT EXISTS public.playstation_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL,
  console_gen TEXT NOT NULL,
  title TEXT NOT NULL,
  launch_mode TEXT NOT NULL DEFAULT 'browser_playable',
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ps_catalog_gen ON public.playstation_catalog(console_gen, sort_order);
CREATE INDEX IF NOT EXISTS idx_ps_favorites_user ON public.playstation_favorites(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ps_history_user ON public.playstation_history(user_id, played_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE public.playstation_catalog ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playstation_player_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playstation_favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playstation_history ENABLE ROW LEVEL SECURITY;

-- Public read access for curated PlayStation Hub catalog
DROP POLICY IF EXISTS ps_catalog_public_read ON public.playstation_catalog;
CREATE POLICY ps_catalog_public_read
  ON public.playstation_catalog
  FOR SELECT
  USING (true);

-- Customer isolation for profiles, favorites, and play history
DROP POLICY IF EXISTS ps_profile_owner_policy ON public.playstation_player_profiles;
CREATE POLICY ps_profile_owner_policy
  ON public.playstation_player_profiles
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = playstation_player_profiles.user_id
        AND (
          u.uid = current_setting('request.jwt.claim.sub', true)
          OR lower(u.email) = lower(current_setting('request.jwt.claim.email', true))
          OR public.is_genvar_recovery_admin()
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = playstation_player_profiles.user_id
        AND (
          u.uid = current_setting('request.jwt.claim.sub', true)
          OR lower(u.email) = lower(current_setting('request.jwt.claim.email', true))
          OR public.is_genvar_recovery_admin()
        )
    )
  );

DROP POLICY IF EXISTS ps_favorites_owner_policy ON public.playstation_favorites;
CREATE POLICY ps_favorites_owner_policy
  ON public.playstation_favorites
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = playstation_favorites.user_id
        AND (
          u.uid = current_setting('request.jwt.claim.sub', true)
          OR lower(u.email) = lower(current_setting('request.jwt.claim.email', true))
          OR public.is_genvar_recovery_admin()
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = playstation_favorites.user_id
        AND (
          u.uid = current_setting('request.jwt.claim.sub', true)
          OR lower(u.email) = lower(current_setting('request.jwt.claim.email', true))
          OR public.is_genvar_recovery_admin()
        )
    )
  );

DROP POLICY IF EXISTS ps_history_owner_policy ON public.playstation_history;
CREATE POLICY ps_history_owner_policy
  ON public.playstation_history
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = playstation_history.user_id
        AND (
          u.uid = current_setting('request.jwt.claim.sub', true)
          OR lower(u.email) = lower(current_setting('request.jwt.claim.email', true))
          OR public.is_genvar_recovery_admin()
        )
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.users u
      WHERE u.id = playstation_history.user_id
        AND (
          u.uid = current_setting('request.jwt.claim.sub', true)
          OR lower(u.email) = lower(current_setting('request.jwt.claim.email', true))
          OR public.is_genvar_recovery_admin()
        )
    )
  );

-- Backend server role compatibility in Cloud SQL / Node pool runtime
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    EXECUTE 'DROP POLICY IF EXISTS ps_catalog_app_all ON public.playstation_catalog';
    EXECUTE 'CREATE POLICY ps_catalog_app_all ON public.playstation_catalog FOR ALL TO ai_studio_app_user USING (true) WITH CHECK (true)';
    EXECUTE 'DROP POLICY IF EXISTS ps_profile_app_all ON public.playstation_player_profiles';
    EXECUTE 'CREATE POLICY ps_profile_app_all ON public.playstation_player_profiles FOR ALL TO ai_studio_app_user USING (true) WITH CHECK (true)';
    EXECUTE 'DROP POLICY IF EXISTS ps_favorites_app_all ON public.playstation_favorites';
    EXECUTE 'CREATE POLICY ps_favorites_app_all ON public.playstation_favorites FOR ALL TO ai_studio_app_user USING (true) WITH CHECK (true)';
    EXECUTE 'DROP POLICY IF EXISTS ps_history_app_all ON public.playstation_history';
    EXECUTE 'CREATE POLICY ps_history_app_all ON public.playstation_history FOR ALL TO ai_studio_app_user USING (true) WITH CHECK (true)';
  END IF;
END $$;
