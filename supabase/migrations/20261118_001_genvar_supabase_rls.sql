-- ============================================================================
-- PT GENVAR WORLD & GENVAR CONNECT — SUPABASE POSTGRESQL MIGRATION & RLS
-- Target Supabase Project: genvar-connect-db (zdhhhbfgmsjjkxrmyhme)
-- Region: Southeast Asia (Singapore) — Session Pooler Compatible
--
-- SAFETY GUARANTEES:
-- 1. 100% Idempotent & Re-runnable (CREATE TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS)
-- 2. Non-destructive: NEVER drops tables, columns, or existing rows
-- 3. Strict Row Level Security (RLS) on every public table
-- ============================================================================

-- 1. CORE ECOSYSTEM & IDENTITY TABLES
CREATE TABLE IF NOT EXISTS public.users (
  id SERIAL PRIMARY KEY,
  uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL,
  display_name TEXT NOT NULL DEFAULT 'GJTV Creator',
  photo_url TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'user',
  creator_tier TEXT NOT NULL DEFAULT 'none',
  creator_program TEXT NOT NULL DEFAULT 'Content Creator',
  bio TEXT NOT NULL DEFAULT '',
  followers_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.social_links (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  username TEXT NOT NULL,
  profile_url TEXT NOT NULL,
  oauth_connected BOOLEAN NOT NULL DEFAULT FALSE,
  is_official BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.news_articles (
  id SERIAL PRIMARY KEY,
  author_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  body TEXT NOT NULL,
  journalist_name TEXT NOT NULL,
  source_info TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '',
  media_image_url TEXT NOT NULL DEFAULT '',
  media_video_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'published',
  fact_checked BOOLEAN NOT NULL DEFAULT TRUE,
  revision_count INTEGER NOT NULL DEFAULT 1,
  scheduled_for TEXT NOT NULL DEFAULT '',
  published_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.news_comments (
  id SERIAL PRIMARY KEY,
  article_id INTEGER NOT NULL REFERENCES public.news_articles(id) ON DELETE CASCADE,
  author_name TEXT NOT NULL,
  content TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.studio_projects (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  module TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  summary TEXT NOT NULL DEFAULT '',
  data_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  thumbnail_data TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'public',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.museum_items (
  id SERIAL PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  year TEXT NOT NULL DEFAULT '2026',
  description TEXT NOT NULL DEFAULT '',
  personal_note TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  album_name TEXT NOT NULL DEFAULT 'Primary Archive',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.private_business_records (
  id SERIAL PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  co_owner_email TEXT NOT NULL DEFAULT '',
  section TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  amount_idr INTEGER NOT NULL DEFAULT 0,
  record_date TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.creator_transactions (
  id SERIAL PRIMARY KEY,
  creator_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_idr INTEGER NOT NULL,
  payment_method TEXT NOT NULL,
  reference_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id SERIAL PRIMARY KEY,
  actor_uid TEXT NOT NULL,
  actor_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_module TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 2. GENVAR CONNECT TABLES (ACCOUNTS, COUNTRIES, SERVICES, PROVIDERS, ORDERS, PAYMENTS, OTP, WEBHOOKS, API LOGS)
CREATE TABLE IF NOT EXISTS public.connect_accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  reset_token TEXT NOT NULL DEFAULT '',
  reset_expires_at TIMESTAMP,
  phone_preference TEXT NOT NULL DEFAULT '',
  last_login_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.connect_countries (
  id SERIAL PRIMARY KEY,
  iso_code TEXT NOT NULL UNIQUE,
  name_id TEXT NOT NULL,
  name_en TEXT NOT NULL,
  flag_emoji TEXT NOT NULL,
  dial_code TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  base_price_idr INTEGER NOT NULL DEFAULT 0,
  rental_price_per_day_idr INTEGER NOT NULL DEFAULT 0,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  nomerin_country_id INTEGER,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
ALTER TABLE public.connect_countries ADD COLUMN IF NOT EXISTS nomerin_country_id INTEGER;

CREATE TABLE IF NOT EXISTS public.connect_services (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Messaging',
  description TEXT NOT NULL DEFAULT '',
  compatibility_notice TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  default_price_multiplier INTEGER NOT NULL DEFAULT 0,
  supported_durations_days TEXT NOT NULL DEFAULT '7,14,30,90',
  nomerin_service_id INTEGER,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
ALTER TABLE public.connect_services ADD COLUMN IF NOT EXISTS nomerin_service_id INTEGER;

CREATE TABLE IF NOT EXISTS public.connect_providers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  api_base_url TEXT NOT NULL DEFAULT '',
  api_key_env_var TEXT NOT NULL DEFAULT 'CONNECT_PROVIDER_API_KEY',
  connection_status TEXT NOT NULL DEFAULT 'unconnected',
  supports_purchase BOOLEAN NOT NULL DEFAULT TRUE,
  supports_rental BOOLEAN NOT NULL DEFAULT TRUE,
  provider_balance_idr INTEGER NOT NULL DEFAULT 0,
  provider_currency TEXT NOT NULL DEFAULT 'IDR',
  last_sync_at TIMESTAMP,
  last_error TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
ALTER TABLE public.connect_providers ADD COLUMN IF NOT EXISTS provider_balance_idr INTEGER NOT NULL DEFAULT 0;
ALTER TABLE public.connect_providers ADD COLUMN IF NOT EXISTS provider_currency TEXT NOT NULL DEFAULT 'IDR';

CREATE TABLE IF NOT EXISTS public.connect_inventory (
  id SERIAL PRIMARY KEY,
  country_id INTEGER NOT NULL REFERENCES public.connect_countries(id) ON DELETE CASCADE,
  service_id INTEGER NOT NULL REFERENCES public.connect_services(id) ON DELETE CASCADE,
  provider_id INTEGER REFERENCES public.connect_providers(id) ON DELETE SET NULL,
  full_number TEXT NOT NULL,
  national_number TEXT NOT NULL,
  source_type TEXT NOT NULL DEFAULT 'provider_sync',
  transaction_type TEXT NOT NULL DEFAULT 'both',
  price_idr INTEGER NOT NULL DEFAULT 0,
  rental_daily_idr INTEGER NOT NULL DEFAULT 0,
  rental_duration_days INTEGER NOT NULL DEFAULT 30,
  stock_status TEXT NOT NULL DEFAULT 'available',
  locked_by_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  locked_until TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.connect_orders (
  id SERIAL PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  inventory_id INTEGER REFERENCES public.connect_inventory(id) ON DELETE SET NULL,
  country_name TEXT NOT NULL,
  dial_code TEXT NOT NULL,
  full_number TEXT NOT NULL,
  service_name TEXT NOT NULL,
  order_type TEXT NOT NULL,
  duration_days INTEGER NOT NULL DEFAULT 30,
  amount_idr INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  order_status TEXT NOT NULL DEFAULT 'awaiting_payment',
  provider_code TEXT NOT NULL DEFAULT 'local',
  provider_order_id TEXT NOT NULL DEFAULT '',
  nomerin_service_id INTEGER,
  nomerin_country_id INTEGER,
  offer_label TEXT NOT NULL DEFAULT '',
  activation_code_status TEXT NOT NULL DEFAULT 'waiting_payment',
  last_activation_code TEXT NOT NULL DEFAULT '',
  otp_codes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  cancel_available_at TIMESTAMP,
  failure_reason TEXT NOT NULL DEFAULT '',
  provider_raw_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
ALTER TABLE public.connect_orders ADD COLUMN IF NOT EXISTS provider_code TEXT NOT NULL DEFAULT 'local';
ALTER TABLE public.connect_orders ADD COLUMN IF NOT EXISTS nomerin_service_id INTEGER;
ALTER TABLE public.connect_orders ADD COLUMN IF NOT EXISTS nomerin_country_id INTEGER;
ALTER TABLE public.connect_orders ADD COLUMN IF NOT EXISTS offer_label TEXT NOT NULL DEFAULT '';
ALTER TABLE public.connect_orders ADD COLUMN IF NOT EXISTS otp_codes_json JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.connect_orders ADD COLUMN IF NOT EXISTS cancel_available_at TIMESTAMP;
ALTER TABLE public.connect_orders ADD COLUMN IF NOT EXISTS failure_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE public.connect_orders ADD COLUMN IF NOT EXISTS provider_raw_json JSONB NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS public.connect_payments (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES public.connect_orders(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  payment_ref TEXT NOT NULL,
  gateway_provider TEXT NOT NULL DEFAULT 'midtrans_qris_va',
  payment_method TEXT NOT NULL,
  amount_idr INTEGER NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending',
  webhook_verified BOOLEAN NOT NULL DEFAULT FALSE,
  webhook_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  paid_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.connect_notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.connect_settings (
  id SERIAL PRIMARY KEY,
  site_name TEXT NOT NULL DEFAULT 'GENVAR CONNECT',
  tagline TEXT NOT NULL DEFAULT 'Connect the World, Beyond Boundaries.',
  logo_data_url TEXT NOT NULL DEFAULT '',
  support_email TEXT NOT NULL DEFAULT 'connect@genvarworld.com',
  whatsapp_disclaimer TEXT NOT NULL DEFAULT 'Kompatibilitas WhatsApp dan WhatsApp Business bergantung pada penyedia nomor resmi serta kebijakan Meta/WhatsApp.',
  sandbox_mode_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.nomerin_webhook_events (
  id SERIAL PRIMARY KEY,
  delivery_id TEXT NOT NULL DEFAULT '',
  dedup_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  nomerin_order_id TEXT NOT NULL DEFAULT '',
  external_id TEXT NOT NULL DEFAULT '',
  phone_number TEXT NOT NULL DEFAULT '',
  order_status TEXT NOT NULL DEFAULT '',
  otp_code TEXT NOT NULL DEFAULT '',
  otp_codes_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  service_code TEXT NOT NULL DEFAULT '',
  service_name TEXT NOT NULL DEFAULT '',
  country_code TEXT NOT NULL DEFAULT '',
  country_name TEXT NOT NULL DEFAULT '',
  price_idr INTEGER NOT NULL DEFAULT 0,
  failure_reason TEXT NOT NULL DEFAULT '',
  signature_timestamp TEXT NOT NULL DEFAULT '',
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  processing_status TEXT NOT NULL DEFAULT 'processed',
  matched_connect_order_id INTEGER REFERENCES public.connect_orders(id) ON DELETE SET NULL,
  payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.connect_otp_records (
  id SERIAL PRIMARY KEY,
  order_id INTEGER REFERENCES public.connect_orders(id) ON DELETE SET NULL,
  user_id INTEGER REFERENCES public.users(id) ON DELETE CASCADE,
  source TEXT NOT NULL DEFAULT 'nomerin_webhook',
  sender TEXT NOT NULL DEFAULT '',
  phone_number TEXT NOT NULL DEFAULT '',
  otp_code TEXT NOT NULL,
  message_snippet TEXT NOT NULL DEFAULT '',
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  received_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.connect_api_logs (
  id SERIAL PRIMARY KEY,
  provider_code TEXT NOT NULL DEFAULT 'nomerin',
  method TEXT NOT NULL DEFAULT 'GET',
  endpoint TEXT NOT NULL,
  http_status INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER NOT NULL DEFAULT 0,
  attempt_count INTEGER NOT NULL DEFAULT 1,
  ok BOOLEAN NOT NULL DEFAULT FALSE,
  error_code TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 3. PT GENVAR WORLD — PREMIUM UPGRADE TABLES
CREATE TABLE IF NOT EXISTS public.site_configs (
  id SERIAL PRIMARY KEY,
  version_number INTEGER NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  hero_tagline TEXT NOT NULL DEFAULT 'PT GENVAR WORLD · GJTV TELEVISIÓN HD · GJ STUDIO · VAR ALAM NUSANTARA',
  hero_title TEXT NOT NULL DEFAULT 'One World. One Vision. Unlimited Creativity.',
  hero_subtitle TEXT NOT NULL DEFAULT '',
  hero_slogan TEXT NOT NULL DEFAULT '“YOUR WORLD, YOUR STORY, YOUR TELEVISION.”',
  hero_primary_btn_text TEXT NOT NULL DEFAULT 'Buka GJTV Broadcast',
  hero_secondary_btn_text TEXT NOT NULL DEFAULT 'GENVAR Creative Studio',
  hero_image_url TEXT NOT NULL DEFAULT '',
  hero_profile_photo_url TEXT NOT NULL DEFAULT '',
  hero_video_bg_url TEXT NOT NULL DEFAULT '',
  hero_image_position TEXT NOT NULL DEFAULT 'right',
  hero_image_size TEXT NOT NULL DEFAULT 'md',
  primary_color TEXT NOT NULL DEFAULT '#2563EB',
  accent_color TEXT NOT NULL DEFAULT '#10B981',
  motion_preset TEXT NOT NULL DEFAULT 'cinematic',
  smooth_scroll BOOLEAN NOT NULL DEFAULT TRUE,
  ambient_music_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ui_sfx_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  custom_site_logo_url TEXT NOT NULL DEFAULT '',
  custom_favicon_url TEXT NOT NULL DEFAULT '',
  logo_size_px INTEGER NOT NULL DEFAULT 36,
  logo_position TEXT NOT NULL DEFAULT 'left',
  division_logos_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  module_visibility_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.media_gallery_items (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  folder_name TEXT NOT NULL DEFAULT 'Umum',
  category TEXT NOT NULL DEFAULT 'Foto',
  title TEXT NOT NULL,
  mime_type TEXT NOT NULL DEFAULT 'image/png',
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  data_or_url TEXT NOT NULL,
  visibility TEXT NOT NULL DEFAULT 'public',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.social_oauth_accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  account_handle TEXT NOT NULL DEFAULT '',
  channel_name TEXT NOT NULL DEFAULT '',
  external_account_id TEXT NOT NULL DEFAULT '',
  oauth_status TEXT NOT NULL DEFAULT 'unconnected',
  encrypted_access_token TEXT NOT NULL DEFAULT '',
  encrypted_refresh_token TEXT NOT NULL DEFAULT '',
  scopes TEXT NOT NULL DEFAULT '',
  profile_url TEXT NOT NULL DEFAULT '',
  metrics_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  token_expires_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.content_schedule_items (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  hashtags TEXT NOT NULL DEFAULT '',
  media_item_id INTEGER REFERENCES public.media_gallery_items(id) ON DELETE SET NULL,
  media_url TEXT NOT NULL DEFAULT '',
  aspect_ratio TEXT NOT NULL DEFAULT '16:9',
  scheduled_at TIMESTAMP NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  status TEXT NOT NULL DEFAULT 'draft',
  published_url TEXT NOT NULL DEFAULT '',
  error_message TEXT NOT NULL DEFAULT '',
  job_attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.whatsapp_center_config (
  id SERIAL PRIMARY KEY,
  personal_number TEXT NOT NULL DEFAULT '',
  business_number TEXT NOT NULL DEFAULT '',
  business_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD Official',
  business_category TEXT NOT NULL DEFAULT 'Media, Broadcasting & Technology',
  greeting_message TEXT NOT NULL DEFAULT '',
  cloud_api_phone_number_id TEXT NOT NULL DEFAULT '',
  cloud_api_token_env_var TEXT NOT NULL DEFAULT 'WHATSAPP_CLOUD_API_TOKEN',
  templates_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  opt_in_logs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ecommerce_products (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Digital & Merch',
  price_idr INTEGER NOT NULL DEFAULT 99000,
  stock_count INTEGER NOT NULL DEFAULT 10,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  show_in_whatsapp_catalog BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 4. PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_connect_orders_user_id ON public.connect_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_connect_orders_provider_order_id ON public.connect_orders(provider_order_id);
CREATE INDEX IF NOT EXISTS idx_connect_payments_order_id ON public.connect_payments(order_id);
CREATE INDEX IF NOT EXISTS idx_connect_payments_user_id ON public.connect_payments(user_id);
CREATE INDEX IF NOT EXISTS idx_connect_otp_records_user_id ON public.connect_otp_records(user_id);
CREATE INDEX IF NOT EXISTS idx_connect_otp_records_order_id ON public.connect_otp_records(order_id);
CREATE INDEX IF NOT EXISTS idx_nomerin_webhook_delivery_id ON public.nomerin_webhook_events(delivery_id);
CREATE INDEX IF NOT EXISTS idx_connect_api_logs_created_at ON public.connect_api_logs(created_at DESC);

-- 5. SUPABASE ROW LEVEL SECURITY (RLS) HELPER FUNCTIONS
-- Compatible with both Supabase Auth JWT claims and plain PostgreSQL execution
CREATE OR REPLACE FUNCTION public.genvar_jwt_email()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email',
    ''
  );
$$;

CREATE OR REPLACE FUNCTION public.genvar_jwt_sub()
RETURNS TEXT
LANGUAGE SQL
STABLE
AS $$
  SELECT COALESCE(
    NULLIF(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub',
    ''
  );
$$;

CREATE OR REPLACE FUNCTION public.current_genvar_user_id()
RETURNS INTEGER
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.id
  FROM public.users u
  WHERE (
    (public.genvar_jwt_sub() <> '' AND u.uid = public.genvar_jwt_sub())
    OR (public.genvar_jwt_email() <> '' AND LOWER(u.email) = LOWER(public.genvar_jwt_email()))
  )
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_genvar_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    LOWER(public.genvar_jwt_email()) = 'genvarpr@gmail.com'
    OR EXISTS (
      SELECT 1
      FROM public.users u
      WHERE (
        (public.genvar_jwt_sub() <> '' AND u.uid = public.genvar_jwt_sub())
        OR (public.genvar_jwt_email() <> '' AND LOWER(u.email) = LOWER(public.genvar_jwt_email()))
      )
      AND u.role IN ('super_admin', 'admin_gjtv')
    );
$$;

-- 6. ENABLE ROW LEVEL SECURITY ON ALL PUBLIC TABLES
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.studio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.museum_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.private_business_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.creator_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nomerin_webhook_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_otp_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.connect_api_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_gallery_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_oauth_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_schedule_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.whatsapp_center_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ecommerce_products ENABLE ROW LEVEL SECURITY;

-- 7. STRICT RLS POLICIES (CUSTOMER ISOLATION + ADMIN RBAC + NO SECRET LEAKS)
-- Users: own profile or admin
DROP POLICY IF EXISTS users_select_own_or_admin ON public.users;
CREATE POLICY users_select_own_or_admin ON public.users
  FOR SELECT USING (id = public.current_genvar_user_id() OR public.is_genvar_admin());
DROP POLICY IF EXISTS users_update_own_or_admin ON public.users;
CREATE POLICY users_update_own_or_admin ON public.users
  FOR UPDATE USING (id = public.current_genvar_user_id() OR public.is_genvar_admin())
  WITH CHECK (id = public.current_genvar_user_id() OR public.is_genvar_admin());

-- Sensitive auth/token tables: NEVER accessible via PostgREST client roles (backend server only)
DROP POLICY IF EXISTS connect_accounts_deny_client ON public.connect_accounts;
CREATE POLICY connect_accounts_deny_client ON public.connect_accounts
  FOR ALL USING (FALSE);
DROP POLICY IF EXISTS social_oauth_accounts_deny_client ON public.social_oauth_accounts;
CREATE POLICY social_oauth_accounts_deny_client ON public.social_oauth_accounts
  FOR ALL USING (FALSE);

-- Customer-scoped GENVAR CONNECT tables
DROP POLICY IF EXISTS connect_orders_customer_or_admin ON public.connect_orders;
CREATE POLICY connect_orders_customer_or_admin ON public.connect_orders
  FOR ALL USING (user_id = public.current_genvar_user_id() OR public.is_genvar_admin())
  WITH CHECK (user_id = public.current_genvar_user_id() OR public.is_genvar_admin());

DROP POLICY IF EXISTS connect_payments_customer_or_admin ON public.connect_payments;
CREATE POLICY connect_payments_customer_or_admin ON public.connect_payments
  FOR SELECT USING (user_id = public.current_genvar_user_id() OR public.is_genvar_admin());
DROP POLICY IF EXISTS connect_payments_admin_write ON public.connect_payments;
CREATE POLICY connect_payments_admin_write ON public.connect_payments
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS connect_notifications_customer_or_admin ON public.connect_notifications;
CREATE POLICY connect_notifications_customer_or_admin ON public.connect_notifications
  FOR ALL USING (user_id = public.current_genvar_user_id() OR public.is_genvar_admin())
  WITH CHECK (user_id = public.current_genvar_user_id() OR public.is_genvar_admin());

DROP POLICY IF EXISTS connect_otp_records_customer_or_admin ON public.connect_otp_records;
CREATE POLICY connect_otp_records_customer_or_admin ON public.connect_otp_records
  FOR SELECT USING (user_id = public.current_genvar_user_id() OR public.is_genvar_admin());

-- Public read-only catalog & public PT GENVAR WORLD content (writes admin-only)
DROP POLICY IF EXISTS connect_countries_public_read ON public.connect_countries;
CREATE POLICY connect_countries_public_read ON public.connect_countries
  FOR SELECT USING (is_available = TRUE OR public.is_genvar_admin());
DROP POLICY IF EXISTS connect_countries_admin_write ON public.connect_countries;
CREATE POLICY connect_countries_admin_write ON public.connect_countries
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS connect_services_public_read ON public.connect_services;
CREATE POLICY connect_services_public_read ON public.connect_services
  FOR SELECT USING (is_enabled = TRUE OR public.is_genvar_admin());
DROP POLICY IF EXISTS connect_services_admin_write ON public.connect_services;
CREATE POLICY connect_services_admin_write ON public.connect_services
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS connect_inventory_read ON public.connect_inventory;
CREATE POLICY connect_inventory_read ON public.connect_inventory
  FOR SELECT USING (stock_status = 'available' OR locked_by_user_id = public.current_genvar_user_id() OR public.is_genvar_admin());
DROP POLICY IF EXISTS connect_inventory_admin_write ON public.connect_inventory;
CREATE POLICY connect_inventory_admin_write ON public.connect_inventory
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS connect_settings_public_read ON public.connect_settings;
CREATE POLICY connect_settings_public_read ON public.connect_settings
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS connect_settings_admin_write ON public.connect_settings;
CREATE POLICY connect_settings_admin_write ON public.connect_settings
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

-- Admin-only operational / webhook / API / audit / private records
DROP POLICY IF EXISTS connect_providers_admin_only ON public.connect_providers;
CREATE POLICY connect_providers_admin_only ON public.connect_providers
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS nomerin_webhook_events_admin_only ON public.nomerin_webhook_events;
CREATE POLICY nomerin_webhook_events_admin_only ON public.nomerin_webhook_events
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS connect_api_logs_admin_only ON public.connect_api_logs;
CREATE POLICY connect_api_logs_admin_only ON public.connect_api_logs
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS activity_logs_admin_only ON public.activity_logs;
CREATE POLICY activity_logs_admin_only ON public.activity_logs
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS private_business_admin_only ON public.private_business_records;
CREATE POLICY private_business_admin_only ON public.private_business_records
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS museum_items_admin_only ON public.museum_items;
CREATE POLICY museum_items_admin_only ON public.museum_items
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

-- Remaining PT GENVAR WORLD ecosystem tables
DROP POLICY IF EXISTS social_links_owner_or_admin ON public.social_links;
CREATE POLICY social_links_owner_or_admin ON public.social_links
  FOR ALL USING (is_official = TRUE OR user_id = public.current_genvar_user_id() OR public.is_genvar_admin())
  WITH CHECK (user_id = public.current_genvar_user_id() OR public.is_genvar_admin());

DROP POLICY IF EXISTS news_articles_public_or_admin ON public.news_articles;
CREATE POLICY news_articles_public_or_admin ON public.news_articles
  FOR SELECT USING (status = 'published' OR public.is_genvar_admin());
DROP POLICY IF EXISTS news_articles_admin_write ON public.news_articles;
CREATE POLICY news_articles_admin_write ON public.news_articles
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS news_comments_public_or_admin ON public.news_comments;
CREATE POLICY news_comments_public_or_admin ON public.news_comments
  FOR SELECT USING (moderation_status = 'approved' OR public.is_genvar_admin());

DROP POLICY IF EXISTS studio_projects_owner_or_public ON public.studio_projects;
CREATE POLICY studio_projects_owner_or_public ON public.studio_projects
  FOR ALL USING (visibility = 'public' OR owner_id = public.current_genvar_user_id() OR public.is_genvar_admin())
  WITH CHECK (owner_id = public.current_genvar_user_id() OR public.is_genvar_admin());

DROP POLICY IF EXISTS creator_transactions_owner_or_admin ON public.creator_transactions;
CREATE POLICY creator_transactions_owner_or_admin ON public.creator_transactions
  FOR SELECT USING (creator_id = public.current_genvar_user_id() OR public.is_genvar_admin());

DROP POLICY IF EXISTS site_configs_public_read ON public.site_configs;
CREATE POLICY site_configs_public_read ON public.site_configs
  FOR SELECT USING (is_active = TRUE OR public.is_genvar_admin());
DROP POLICY IF EXISTS site_configs_admin_write ON public.site_configs;
CREATE POLICY site_configs_admin_write ON public.site_configs
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS media_gallery_public_or_owner ON public.media_gallery_items;
CREATE POLICY media_gallery_public_or_owner ON public.media_gallery_items
  FOR ALL USING (visibility = 'public' OR owner_id = public.current_genvar_user_id() OR public.is_genvar_admin())
  WITH CHECK (owner_id = public.current_genvar_user_id() OR public.is_genvar_admin());

DROP POLICY IF EXISTS content_schedule_owner_or_admin ON public.content_schedule_items;
CREATE POLICY content_schedule_owner_or_admin ON public.content_schedule_items
  FOR ALL USING (user_id = public.current_genvar_user_id() OR public.is_genvar_admin())
  WITH CHECK (user_id = public.current_genvar_user_id() OR public.is_genvar_admin());

DROP POLICY IF EXISTS whatsapp_center_public_read ON public.whatsapp_center_config;
CREATE POLICY whatsapp_center_public_read ON public.whatsapp_center_config
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS whatsapp_center_admin_write ON public.whatsapp_center_config;
CREATE POLICY whatsapp_center_admin_write ON public.whatsapp_center_config
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

DROP POLICY IF EXISTS ecommerce_products_public_or_admin ON public.ecommerce_products;
CREATE POLICY ecommerce_products_public_or_admin ON public.ecommerce_products
  FOR SELECT USING (is_active = TRUE OR public.is_genvar_admin());
DROP POLICY IF EXISTS ecommerce_products_admin_write ON public.ecommerce_products;
CREATE POLICY ecommerce_products_admin_write ON public.ecommerce_products
  FOR ALL USING (public.is_genvar_admin()) WITH CHECK (public.is_genvar_admin());

-- 8. BACKEND SERVICE ROLE COMPATIBILITY (CLOUD SQL NON-SUPERUSER DEV ROLE ONLY)
-- On Supabase, `postgres` / `service_role` bypass RLS natively and `ai_studio_app_user` does not exist.
DO $$
DECLARE
  tbl RECORD;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ai_studio_app_user;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ai_studio_app_user;
    FOR tbl IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
      EXECUTE format('DROP POLICY IF EXISTS backend_app_user_all ON public.%I', tbl.tablename);
      EXECUTE format(
        'CREATE POLICY backend_app_user_all ON public.%I FOR ALL TO ai_studio_app_user USING (TRUE) WITH CHECK (TRUE)',
        tbl.tablename
      );
    END LOOP;
  END IF;
END
$$;
