-- PT GENVAR WORLD — GENVAR GAMING PLATFORM MIGRATION
-- Creates all 13 GENVAR GAMING tables with strict RLS, indexes, and idempotency

CREATE TABLE IF NOT EXISTS public.game_categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.game_platforms (
  id SERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  generation_label TEXT NOT NULL DEFAULT '',
  emulator_engine TEXT NOT NULL DEFAULT '',
  compatibility_status TEXT NOT NULL DEFAULT 'available',
  legal_guidance TEXT NOT NULL DEFAULT '',
  official_url TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS public.games (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  game_id_code TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  logo_url TEXT NOT NULL DEFAULT '',
  cover_url TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  category_slug TEXT NOT NULL,
  console_gen TEXT NOT NULL DEFAULT 'PS1',
  release_year TEXT NOT NULL DEFAULT '',
  developer TEXT NOT NULL DEFAULT '',
  platform_list TEXT NOT NULL DEFAULT 'Browser, Android, Windows',
  allowed_file_formats TEXT NOT NULL DEFAULT '.bin,.cue,.iso,.chd',
  official_url TEXT NOT NULL DEFAULT '',
  emulator_type TEXT NOT NULL DEFAULT 'browser_canvas_60fps',
  default_game_code TEXT NOT NULL DEFAULT '',
  playable_engine_key TEXT NOT NULL DEFAULT '',
  compatibility_status TEXT NOT NULL DEFAULT 'playable_browser',
  compatibility_note TEXT NOT NULL DEFAULT '',
  supports_multiplayer BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.game_codes (
  id SERIAL PRIMARY KEY,
  game_id INTEGER REFERENCES public.games(id) ON DELETE SET NULL,
  game_title TEXT NOT NULL,
  platform TEXT NOT NULL,
  external_game_id TEXT NOT NULL DEFAULT '',
  code_type TEXT NOT NULL DEFAULT 'Cheat / Unlock',
  code_value TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  compatibility_status TEXT NOT NULL DEFAULT 'Compatible',
  is_verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.game_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  game_id INTEGER REFERENCES public.games(id) ON DELETE SET NULL,
  game_slug TEXT NOT NULL,
  title TEXT NOT NULL,
  console_gen TEXT NOT NULL DEFAULT 'PS1',
  launch_mode TEXT NOT NULL DEFAULT 'browser_playable',
  score INTEGER NOT NULL DEFAULT 0,
  duration_seconds INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.game_saves (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL,
  slot_name TEXT NOT NULL DEFAULT 'Slot 1',
  score_snapshot INTEGER NOT NULL DEFAULT 0,
  hp_snapshot INTEGER NOT NULL DEFAULT 100,
  save_state_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, game_slug, slot_name)
);

CREATE TABLE IF NOT EXISTS public.gaming_users (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  gamer_tag TEXT NOT NULL,
  avatar_url TEXT NOT NULL DEFAULT '',
  favorite_console TEXT NOT NULL DEFAULT 'PS5',
  role TEXT NOT NULL DEFAULT 'player',
  rank_points INTEGER NOT NULL DEFAULT 1000,
  wins_count INTEGER NOT NULL DEFAULT 0,
  matches_count INTEGER NOT NULL DEFAULT 0,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  controller_config_json JSONB NOT NULL DEFAULT '{"buttonScale":100,"opacity":85,"layoutMode":"standard","vibrationEnabled":true,"soundEnabled":true,"volume":75,"videoQuality":"auto"}'::jsonb,
  last_online_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gaming_friends (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  friend_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  friend_gamer_tag TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'accepted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, friend_user_id)
);

CREATE TABLE IF NOT EXISTS public.gaming_rooms (
  id SERIAL PRIMARY KEY,
  room_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  host_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  host_gamer_tag TEXT NOT NULL DEFAULT '',
  game_slug TEXT NOT NULL DEFAULT '',
  game_title TEXT NOT NULL DEFAULT '',
  console_gen TEXT NOT NULL DEFAULT 'PS5',
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  max_players INTEGER NOT NULL DEFAULT 4,
  status TEXT NOT NULL DEFAULT 'waiting',
  players_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gaming_tournaments (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  game_title TEXT NOT NULL,
  console_gen TEXT NOT NULL DEFAULT 'PS5',
  max_slots INTEGER NOT NULL DEFAULT 16,
  prize_info TEXT NOT NULL DEFAULT 'GENVAR World Trophy & Rank Points',
  schedule_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT NOT NULL DEFAULT 'open',
  participants_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gaming_streams (
  id SERIAL PRIMARY KEY,
  stream_key TEXT NOT NULL UNIQUE,
  streamer_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  streamer_name TEXT NOT NULL,
  title TEXT NOT NULL,
  category_slug TEXT NOT NULL DEFAULT 'action',
  game_title TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  stream_mode TEXT NOT NULL DEFAULT 'webrtc_browser',
  stream_url TEXT NOT NULL DEFAULT '',
  is_live BOOLEAN NOT NULL DEFAULT TRUE,
  allow_recording BOOLEAN NOT NULL DEFAULT TRUE,
  viewer_count INTEGER NOT NULL DEFAULT 1,
  scheduled_for TIMESTAMPTZ,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.gaming_chat (
  id SERIAL PRIMARY KEY,
  channel_type TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  sender_tag TEXT NOT NULL,
  message TEXT NOT NULL,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  moderated_by TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.gaming_statistics (
  id SERIAL PRIMARY KEY,
  metric_date TEXT NOT NULL UNIQUE,
  total_launches INTEGER NOT NULL DEFAULT 0,
  total_matches INTEGER NOT NULL DEFAULT 0,
  total_streams INTEGER NOT NULL DEFAULT 0,
  peak_online_players INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_games_category_gen ON public.games(category_slug, console_gen, is_published);
CREATE INDEX IF NOT EXISTS idx_game_codes_search ON public.game_codes(platform, external_game_id);
CREATE INDEX IF NOT EXISTS idx_game_sessions_user ON public.game_sessions(user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_game_saves_user ON public.game_saves(user_id, game_slug);
CREATE INDEX IF NOT EXISTS idx_gaming_rooms_status ON public.gaming_rooms(status, is_private);
CREATE INDEX IF NOT EXISTS idx_gaming_streams_live ON public.gaming_streams(is_live, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_gaming_chat_channel ON public.gaming_chat(channel_type, channel_id, created_at DESC);

-- Enable Row Level Security (RLS) on all 13 tables
ALTER TABLE public.game_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_platforms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_saves ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_friends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_tournaments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_chat ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gaming_statistics ENABLE ROW LEVEL SECURITY;

-- Public readable catalog / platform / verified codes / public rooms / streams
DROP POLICY IF EXISTS gaming_cat_read ON public.game_categories;
CREATE POLICY gaming_cat_read ON public.game_categories FOR SELECT USING (true);

DROP POLICY IF EXISTS gaming_plat_read ON public.game_platforms;
CREATE POLICY gaming_plat_read ON public.game_platforms FOR SELECT USING (true);

DROP POLICY IF EXISTS gaming_games_read ON public.games;
CREATE POLICY gaming_games_read ON public.games FOR SELECT USING (is_published = true OR public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS gaming_codes_read ON public.game_codes;
CREATE POLICY gaming_codes_read ON public.game_codes FOR SELECT USING (true);

DROP POLICY IF EXISTS gaming_tourn_read ON public.gaming_tournaments;
CREATE POLICY gaming_tourn_read ON public.gaming_tournaments FOR SELECT USING (true);

DROP POLICY IF EXISTS gaming_streams_read ON public.gaming_streams;
CREATE POLICY gaming_streams_read ON public.gaming_streams FOR SELECT USING (true);

DROP POLICY IF EXISTS gaming_rooms_read ON public.gaming_rooms;
CREATE POLICY gaming_rooms_read ON public.gaming_rooms FOR SELECT USING (is_private = false OR public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS gaming_chat_read ON public.gaming_chat;
CREATE POLICY gaming_chat_read ON public.gaming_chat FOR SELECT USING (is_deleted = false OR public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS gaming_stats_read ON public.gaming_statistics;
CREATE POLICY gaming_stats_read ON public.gaming_statistics FOR SELECT USING (true);

-- User-isolated tables
DROP POLICY IF EXISTS gaming_sessions_owner ON public.game_sessions;
CREATE POLICY gaming_sessions_owner ON public.game_sessions FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = game_sessions.user_id AND (u.uid = current_setting('request.jwt.claim.sub', true) OR public.is_genvar_recovery_admin())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.users u WHERE u.id = game_sessions.user_id AND (u.uid = current_setting('request.jwt.claim.sub', true) OR public.is_genvar_recovery_admin())));

DROP POLICY IF EXISTS gaming_saves_owner ON public.game_saves;
CREATE POLICY gaming_saves_owner ON public.game_saves FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = game_saves.user_id AND (u.uid = current_setting('request.jwt.claim.sub', true) OR public.is_genvar_recovery_admin())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.users u WHERE u.id = game_saves.user_id AND (u.uid = current_setting('request.jwt.claim.sub', true) OR public.is_genvar_recovery_admin())));

DROP POLICY IF EXISTS gaming_users_owner ON public.gaming_users;
CREATE POLICY gaming_users_owner ON public.gaming_users FOR SELECT USING (true);

DROP POLICY IF EXISTS gaming_friends_owner ON public.gaming_friends;
CREATE POLICY gaming_friends_owner ON public.gaming_friends FOR ALL
  USING (EXISTS (SELECT 1 FROM public.users u WHERE u.id = gaming_friends.user_id AND (u.uid = current_setting('request.jwt.claim.sub', true) OR public.is_genvar_recovery_admin())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.users u WHERE u.id = gaming_friends.user_id AND (u.uid = current_setting('request.jwt.claim.sub', true) OR public.is_genvar_recovery_admin())));

-- Backend server role compatibility
DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'game_categories','game_platforms','games','game_codes',
    'game_sessions','game_saves','gaming_users','gaming_friends',
    'gaming_rooms','gaming_tournaments','gaming_streams','gaming_chat','gaming_statistics'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    FOREACH t IN ARRAY tbls LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_app_all', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO ai_studio_app_user USING (true) WITH CHECK (true)', t || '_app_all', t);
    END LOOP;
  END IF;
END $$;
