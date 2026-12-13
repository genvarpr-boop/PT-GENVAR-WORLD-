-- PT GENVAR WORLD — GENVAR MUSLIM CENTER MIGRATION
-- Creates 13 muslim_* tables with indexes, RLS, and ai_studio_app_user permissions

CREATE TABLE IF NOT EXISTS public.muslim_site_settings (
  id SERIAL PRIMARY KEY,
  brand_name TEXT NOT NULL DEFAULT 'GENVAR MUSLIM CENTER',
  subtitle TEXT NOT NULL DEFAULT 'Pusat Ibadah, Al-Qur''an, Dakwah & Sejarah Peradaban Islam PT GENVAR WORLD',
  parent_company TEXT NOT NULL DEFAULT 'PT GENVAR WORLD',
  primary_color TEXT NOT NULL DEFAULT '#059669',
  accent_color TEXT NOT NULL DEFAULT '#D97706',
  hero_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/muslim_hero_mosque_1795425286441.jpg',
  logo_url TEXT NOT NULL DEFAULT '',
  custom_icons_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.muslim_categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  section_group TEXT NOT NULL DEFAULT 'ceramah',
  description TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.muslim_prayers_guide (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category_type TEXT NOT NULL DEFAULT 'wajib',
  rakaat_info TEXT NOT NULL DEFAULT '2 Rakaat',
  summary TEXT NOT NULL DEFAULT '',
  steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  beginner_guide TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS public.muslim_ngaji_lessons (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  level_group TEXT NOT NULL DEFAULT 'iqra',
  title TEXT NOT NULL,
  arabic_sample TEXT NOT NULL DEFAULT '',
  latin_sample TEXT NOT NULL DEFAULT '',
  pronunciation_tip TEXT NOT NULL DEFAULT '',
  explanation TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS public.muslim_audio_media (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  media_kind TEXT NOT NULL DEFAULT 'ceramah',
  category_slug TEXT NOT NULL DEFAULT 'ceramah-harian',
  title TEXT NOT NULL,
  speaker_or_qari TEXT NOT NULL DEFAULT 'Tim Kajian PT GENVAR WORLD',
  source_attribution TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  transcript TEXT NOT NULL DEFAULT '',
  audio_url TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  duration_label TEXT NOT NULL DEFAULT '05:00',
  is_verified_source BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.muslim_duas (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category_name TEXT NOT NULL DEFAULT 'Doa Harian',
  title TEXT NOT NULL,
  arabic_text TEXT NOT NULL,
  latin_text TEXT NOT NULL,
  translation_id TEXT NOT NULL,
  source_ref TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS public.muslim_hadiths (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  collection_name TEXT NOT NULL DEFAULT 'Sahih Bukhari',
  topic_category TEXT NOT NULL DEFAULT 'Akhlak',
  hadith_number TEXT NOT NULL DEFAULT '',
  grade_status TEXT NOT NULL DEFAULT 'Sahih',
  arabic_text TEXT NOT NULL DEFAULT '',
  translation_id TEXT NOT NULL,
  narrator_info TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.muslim_history (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  era_group TEXT NOT NULL DEFAULT 'para_nabi',
  chronology_order INTEGER NOT NULL DEFAULT 1,
  title TEXT NOT NULL,
  period_label TEXT NOT NULL DEFAULT '',
  key_figures TEXT NOT NULL DEFAULT '',
  location_label TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  historical_reference TEXT NOT NULL,
  authenticity_note TEXT NOT NULL DEFAULT 'Riwayat Mu''tamad / Rujukan Sejarah Islam'
);

CREATE TABLE IF NOT EXISTS public.muslim_asmaul_husna (
  id SERIAL PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE,
  arabic TEXT NOT NULL,
  latin TEXT NOT NULL,
  meaning_id TEXT NOT NULL,
  explanation TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.muslim_kids_quizzes (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category_name TEXT NOT NULL DEFAULT 'Kisah Nabi',
  question TEXT NOT NULL,
  options_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_index INTEGER NOT NULL DEFAULT 0,
  explanation TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.muslim_user_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  city_label TEXT NOT NULL DEFAULT 'Jakarta, Indonesia',
  country_code TEXT NOT NULL DEFAULT 'ID',
  latitude DOUBLE PRECISION NOT NULL DEFAULT -6.2088,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 106.8456,
  calculation_method INTEGER NOT NULL DEFAULT 20,
  time_zone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  tune_offsets TEXT NOT NULL DEFAULT '0,0,0,0,0,0,0,0,0',
  adzan_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  selected_muadzin TEXT NOT NULL DEFAULT 'mekah',
  silent_mode BOOLEAN NOT NULL DEFAULT FALSE,
  adzan_volume INTEGER NOT NULL DEFAULT 80,
  font_size_px INTEGER NOT NULL DEFAULT 26,
  night_read_mode BOOLEAN NOT NULL DEFAULT TRUE,
  last_read_surah INTEGER NOT NULL DEFAULT 1,
  last_read_ayah INTEGER NOT NULL DEFAULT 1,
  favorites_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  language_code TEXT NOT NULL DEFAULT 'id',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.muslim_tasbih_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  dhikr_label TEXT NOT NULL,
  arabic_text TEXT NOT NULL DEFAULT '',
  target_count INTEGER NOT NULL DEFAULT 33,
  completed_count INTEGER NOT NULL DEFAULT 0,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.muslim_reports (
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

CREATE INDEX IF NOT EXISTS idx_muslim_audio_kind ON public.muslim_audio_media(media_kind, category_slug);
CREATE INDEX IF NOT EXISTS idx_muslim_history_era ON public.muslim_history(era_group, chronology_order);
CREATE INDEX IF NOT EXISTS idx_muslim_tasbih_user ON public.muslim_tasbih_history(user_id, recorded_at DESC);

DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'muslim_site_settings','muslim_categories','muslim_prayers_guide',
    'muslim_ngaji_lessons','muslim_audio_media','muslim_duas',
    'muslim_hadiths','muslim_history','muslim_asmaul_husna',
    'muslim_kids_quizzes','muslim_user_preferences','muslim_tasbih_history',
    'muslim_reports'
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
