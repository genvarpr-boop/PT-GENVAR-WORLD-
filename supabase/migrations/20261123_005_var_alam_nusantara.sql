-- PT GENVAR WORLD — VAR ALAM NUSANTARA MIGRATION
-- Creates all 18 VAR ALAM NUSANTARA Agritech & Video/Media Center tables with indexes and RLS

CREATE TABLE IF NOT EXISTS public.van_site_settings (
  id SERIAL PRIMARY KEY,
  brand_name TEXT NOT NULL DEFAULT 'VAR ALAM NUSANTARA',
  parent_company TEXT NOT NULL DEFAULT 'By PT GENVAR WORLD',
  tagline TEXT NOT NULL DEFAULT 'Pusat Pertanian, Perkebunan & Media Kreator Internasional',
  primary_green TEXT NOT NULL DEFAULT '#059669',
  secondary_white TEXT NOT NULL DEFAULT '#FFFFFF',
  accent_gold TEXT NOT NULL DEFAULT '#D97706',
  tech_blue TEXT NOT NULL DEFAULT '#0284C7',
  logo_url TEXT NOT NULL DEFAULT '/src/assets/images/van_brand_crest_1795422331148.jpg',
  hero_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/van_agritech_hero_1795422332324.jpg',
  profile_image_url TEXT NOT NULL DEFAULT '/src/assets/images/van_brand_crest_1795422331148.jpg',
  video_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
  custom_icons_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_user_accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL DEFAULT '',
  full_name TEXT NOT NULL DEFAULT 'Anggota Nusantara',
  phone_encrypted TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL DEFAULT 'ID',
  preferred_language TEXT NOT NULL DEFAULT 'id',
  account_role TEXT NOT NULL DEFAULT 'user',
  avatar_url TEXT NOT NULL DEFAULT '',
  channel_name TEXT NOT NULL DEFAULT '',
  channel_bio TEXT NOT NULL DEFAULT '',
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  verification_otp_hash TEXT NOT NULL DEFAULT '',
  verification_expires_at TIMESTAMPTZ,
  reset_token_hash TEXT NOT NULL DEFAULT '',
  reset_expires_at TIMESTAMPTZ,
  follower_count INTEGER NOT NULL DEFAULT 0,
  monetization_status TEXT NOT NULL DEFAULT 'not_applied',
  payout_balance_idr INTEGER NOT NULL DEFAULT 0,
  is_suspended BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_crops (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  latin_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  varieties TEXT NOT NULL DEFAULT '',
  planting_method TEXT NOT NULL DEFAULT '',
  land_prep TEXT NOT NULL DEFAULT '',
  soil_type TEXT NOT NULL DEFAULT '',
  water_needs TEXT NOT NULL DEFAULT '',
  fertilizer TEXT NOT NULL DEFAULT '',
  spacing TEXT NOT NULL DEFAULT '',
  care_guide TEXT NOT NULL DEFAULT '',
  pest_control TEXT NOT NULL DEFAULT '',
  harvest_time TEXT NOT NULL DEFAULT '',
  yield_estimate TEXT NOT NULL DEFAULT '',
  capital_estimate TEXT NOT NULL DEFAULT '',
  profit_potential TEXT NOT NULL DEFAULT '',
  regions_supported TEXT NOT NULL DEFAULT 'Indonesia, Asia Tenggara, Tropis & Global',
  image_url TEXT NOT NULL DEFAULT '/src/assets/images/van_crops_showcase_1795422332170.jpg',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_education_guides (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  topic TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  tutorial_video_url TEXT NOT NULL DEFAULT '',
  difficulty TEXT NOT NULL DEFAULT 'Pemula',
  sort_order INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_farm_devices (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  location_label TEXT NOT NULL DEFAULT 'Lahan Utama',
  device_type TEXT NOT NULL,
  protocol TEXT NOT NULL DEFAULT 'http_webhook',
  endpoint_url TEXT NOT NULL DEFAULT '',
  api_token_encrypted TEXT NOT NULL DEFAULT '',
  is_online BOOLEAN NOT NULL DEFAULT FALSE,
  is_on BOOLEAN NOT NULL DEFAULT FALSE,
  last_checked_at TIMESTAMPTZ,
  last_latency_ms INTEGER NOT NULL DEFAULT 0,
  last_error TEXT NOT NULL DEFAULT '',
  schedule_json JSONB NOT NULL DEFAULT '{"enabled":false,"onTime":"06:00","offTime":"07:00","autoMoistureThreshold":35}'::jsonb,
  telemetry_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  alerts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_marketplace_products (
  id SERIAL PRIMARY KEY,
  seller_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  seller_name TEXT NOT NULL DEFAULT 'Mitra Tani Nusantara',
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_idr INTEGER NOT NULL DEFAULT 25000,
  unit_label TEXT NOT NULL DEFAULT 'kg',
  stock_count INTEGER NOT NULL DEFAULT 50,
  country TEXT NOT NULL DEFAULT 'Indonesia',
  region TEXT NOT NULL DEFAULT 'Jawa Barat',
  image_url TEXT NOT NULL DEFAULT '/src/assets/images/van_crops_showcase_1795422332170.jpg',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_marketplace_orders (
  id SERIAL PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  buyer_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  buyer_name TEXT NOT NULL,
  buyer_phone_encrypted TEXT NOT NULL DEFAULT '',
  shipping_address TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Indonesia',
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_idr INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'QRIS / Transfer Bank',
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_ai_consultations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  language TEXT NOT NULL DEFAULT 'id',
  question TEXT NOT NULL,
  has_image BOOLEAN NOT NULL DEFAULT FALSE,
  diagnosis_summary TEXT NOT NULL DEFAULT '',
  advice_text TEXT NOT NULL,
  model_used TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_media_videos (
  id SERIAL PRIMARY KEY,
  creator_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  creator_name TEXT NOT NULL DEFAULT 'Kreator Nusantara',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Pertanian',
  hashtags TEXT NOT NULL DEFAULT '#VarAlamNusantara #Pertanian',
  thumbnail_url TEXT NOT NULL DEFAULT '/src/assets/images/van_video_creator_studio_1795422332340.jpg',
  video_url TEXT NOT NULL DEFAULT '',
  is_short BOOLEAN NOT NULL DEFAULT FALSE,
  audio_track_name TEXT NOT NULL DEFAULT 'Original Field Audio',
  edit_meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  privacy TEXT NOT NULL DEFAULT 'public',
  is_live BOOLEAN NOT NULL DEFAULT FALSE,
  duration_sec INTEGER NOT NULL DEFAULT 60,
  views_count INTEGER NOT NULL DEFAULT 0,
  likes_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  is_flagged BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_media_photos (
  id SERIAL PRIMARY KEY,
  owner_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  owner_name TEXT NOT NULL DEFAULT 'Anggota Nusantara',
  album TEXT NOT NULL DEFAULT 'publik',
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL,
  privacy TEXT NOT NULL DEFAULT 'public',
  likes_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_playlists (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  video_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_video_comments (
  id SERIAL PRIMARY KEY,
  video_id INTEGER NOT NULL REFERENCES public.van_media_videos(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  parent_id INTEGER,
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_video_likes (
  id SERIAL PRIMARY KEY,
  video_id INTEGER NOT NULL REFERENCES public.van_media_videos(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(video_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.van_creator_follows (
  id SERIAL PRIMARY KEY,
  follower_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  creator_user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(follower_user_id, creator_user_id)
);

CREATE TABLE IF NOT EXISTS public.van_watch_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  video_id INTEGER NOT NULL REFERENCES public.van_media_videos(id) ON DELETE CASCADE,
  watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_creator_payouts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  amount_idr INTEGER NOT NULL,
  bank_or_wallet TEXT NOT NULL,
  account_ref_encrypted TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.van_content_reports (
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

CREATE INDEX IF NOT EXISTS idx_van_crops_cat ON public.van_crops(category, is_published);
CREATE INDEX IF NOT EXISTS idx_van_devices_user ON public.van_farm_devices(user_id, device_type);
CREATE INDEX IF NOT EXISTS idx_van_products_cat ON public.van_marketplace_products(category, is_active);
CREATE INDEX IF NOT EXISTS idx_van_videos_feed ON public.van_media_videos(privacy, is_short, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_van_photos_album ON public.van_media_photos(album, privacy, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_van_reports_status ON public.van_content_reports(status, created_at DESC);

ALTER TABLE public.van_site_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_user_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_crops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_education_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_farm_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_marketplace_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_marketplace_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_ai_consultations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_media_videos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_media_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_video_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_video_likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_creator_follows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_watch_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_creator_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.van_content_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS van_settings_read ON public.van_site_settings;
CREATE POLICY van_settings_read ON public.van_site_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS van_crops_read ON public.van_crops;
CREATE POLICY van_crops_read ON public.van_crops FOR SELECT USING (is_published = true OR public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS van_edu_read ON public.van_education_guides;
CREATE POLICY van_edu_read ON public.van_education_guides FOR SELECT USING (true);

DROP POLICY IF EXISTS van_products_read ON public.van_marketplace_products;
CREATE POLICY van_products_read ON public.van_marketplace_products FOR SELECT USING (is_active = true OR public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS van_videos_read ON public.van_media_videos;
CREATE POLICY van_videos_read ON public.van_media_videos FOR SELECT USING (privacy = 'public' OR public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS van_photos_read ON public.van_media_photos;
CREATE POLICY van_photos_read ON public.van_media_photos FOR SELECT USING (privacy = 'public' OR public.is_genvar_recovery_admin());

DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'van_site_settings','van_user_accounts','van_crops','van_education_guides',
    'van_farm_devices','van_marketplace_products','van_marketplace_orders',
    'van_ai_consultations','van_media_videos','van_media_photos','van_playlists',
    'van_video_comments','van_video_likes','van_creator_follows','van_watch_history',
    'van_notifications','van_creator_payouts','van_content_reports'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    FOREACH t IN ARRAY tbls LOOP
      EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', t || '_app_all', t);
      EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO ai_studio_app_user USING (true) WITH CHECK (true)', t || '_app_all', t);
    END LOOP;
  END IF;
END $$;
