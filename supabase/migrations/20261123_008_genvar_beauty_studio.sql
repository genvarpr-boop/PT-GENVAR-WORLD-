-- PT GENVAR WORLD — GENVAR BEAUTY STUDIO MIGRATION
-- Creates 10 beauty_* tables with indexes, RLS, and ai_studio_app_user permissions

CREATE TABLE IF NOT EXISTS public.beauty_settings (
  id SERIAL PRIMARY KEY,
  module_key TEXT NOT NULL UNIQUE DEFAULT 'genvar_beauty',
  is_permanent_core BOOLEAN NOT NULL DEFAULT TRUE,
  brand_name TEXT NOT NULL DEFAULT 'GENVAR BEAUTY STUDIO',
  tagline TEXT NOT NULL DEFAULT 'THE COMPLETE WORLD OF BEAUTY',
  slogan TEXT NOT NULL DEFAULT 'BEAUTY IS ART, CONFIDENCE IS POWER.',
  parent_company TEXT NOT NULL DEFAULT 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
  royal_blue_color TEXT NOT NULL DEFAULT '#1D4ED8',
  electric_blue_color TEXT NOT NULL DEFAULT '#2563EB',
  soft_pink_color TEXT NOT NULL DEFAULT '#F472B6',
  elegant_purple_color TEXT NOT NULL DEFAULT '#7C3AED',
  silver_color TEXT NOT NULL DEFAULT '#E2E8F0',
  logo_url TEXT NOT NULL DEFAULT '',
  mascot_name TEXT NOT NULL DEFAULT 'AURA BELLA',
  mascot_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  promo_banner_text TEXT NOT NULL DEFAULT 'PT GENVAR WORLD OFFICIAL BEAUTY STORE · Curated Skincare, Makeup, Hair & Salon Pro Equipment',
  hero_image_url TEXT NOT NULL DEFAULT '/assets/aistudio/629e00c7-b6a3-472f-bbfd-cea8254eddf7_e7a21108.jpeg',
  secondary_hero_image_url TEXT NOT NULL DEFAULT '/assets/aistudio/8826a59a-f4fe-4762-bc3a-28a125eb8209_bb47706f.jpeg',
  hero_slides_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  motion_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  motion_speed TEXT NOT NULL DEFAULT 'normal',
  motion_preset TEXT NOT NULL DEFAULT 'editorial',
  tilt_3d_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  background_style TEXT NOT NULL DEFAULT 'porcelain_royal',
  custom_icons_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  saved_designs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.beauty_categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  section_group TEXT NOT NULL DEFAULT 'skincare',
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  icon_name TEXT NOT NULL DEFAULT 'sparkles',
  sort_order INTEGER NOT NULL DEFAULT 10,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.beauty_products (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category_slug TEXT NOT NULL,
  section_group TEXT NOT NULL DEFAULT 'skincare',
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT 'GENVAR ATELIER',
  description TEXT NOT NULL DEFAULT '',
  price_idr INTEGER NOT NULL DEFAULT 149000,
  original_price_idr INTEGER NOT NULL DEFAULT 189000,
  stock INTEGER NOT NULL DEFAULT 25,
  rating DOUBLE PRECISION NOT NULL DEFAULT 4.9,
  review_count INTEGER NOT NULL DEFAULT 120,
  badge_text TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  usage_guide TEXT NOT NULL DEFAULT '',
  key_ingredients TEXT NOT NULL DEFAULT '',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.beauty_equipment (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category_name TEXT NOT NULL DEFAULT 'Facial & Skin Device',
  name TEXT NOT NULL,
  brand TEXT NOT NULL DEFAULT 'GENVAR PRO TOOLS',
  description TEXT NOT NULL DEFAULT '',
  price_idr INTEGER NOT NULL DEFAULT 450000,
  stock INTEGER NOT NULL DEFAULT 15,
  power_spec TEXT NOT NULL DEFAULT 'USB-C / 220V Certified',
  usage_guide TEXT NOT NULL DEFAULT '',
  safety_note TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  is_professional_grade BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.beauty_services (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  service_category TEXT NOT NULL,
  title TEXT NOT NULL,
  specialist_name TEXT NOT NULL,
  specialist_role TEXT NOT NULL DEFAULT 'Senior Stylist & Therapist',
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  price_idr INTEGER NOT NULL DEFAULT 250000,
  available_slots_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL DEFAULT '',
  procedure_steps TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  rating DOUBLE PRECISION NOT NULL DEFAULT 4.9,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.beauty_orders (
  id SERIAL PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  shipping_address TEXT NOT NULL DEFAULT '',
  order_type TEXT NOT NULL DEFAULT 'shop',
  items_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_amount_idr INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'cod',
  payment_status TEXT NOT NULL DEFAULT 'cod_pending',
  fulfillment_status TEXT NOT NULL DEFAULT 'confirmed',
  gateway_provider TEXT NOT NULL DEFAULT 'manual_cod',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.beauty_gallery (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category_slug TEXT NOT NULL DEFAULT 'foto-kecantikan',
  media_kind TEXT NOT NULL DEFAULT 'photo',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL DEFAULT '',
  uploaded_by_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  uploaded_by_name TEXT NOT NULL DEFAULT 'GENVAR Editorial',
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.beauty_tutorials (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  track_slug TEXT NOT NULL DEFAULT 'skincare',
  title TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'Pemula - Mahir',
  duration_label TEXT NOT NULL DEFAULT '12 Menit',
  instructor_name TEXT NOT NULL DEFAULT 'Tim Edukasi GENVAR BEAUTY',
  summary TEXT NOT NULL DEFAULT '',
  steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  article_body TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.beauty_favorites (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL,
  item_id INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, item_type, item_id)
);

CREATE TABLE IF NOT EXISTS public.beauty_users (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  skin_type TEXT NOT NULL DEFAULT 'Normal / Kombinasi',
  hair_type TEXT NOT NULL DEFAULT 'Normal',
  beauty_goals TEXT NOT NULL DEFAULT 'Brightening & Barrier Care',
  role_tier TEXT NOT NULL DEFAULT 'member',
  total_orders INTEGER NOT NULL DEFAULT 0,
  designer_projects_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_beauty_products_cat ON public.beauty_products(section_group, category_slug, is_active);
CREATE INDEX IF NOT EXISTS idx_beauty_orders_user ON public.beauty_orders(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_beauty_gallery_cat ON public.beauty_gallery(category_slug, is_approved);
CREATE INDEX IF NOT EXISTS idx_beauty_tutorials_track ON public.beauty_tutorials(track_slug, is_published);

DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'beauty_settings','beauty_categories','beauty_products',
    'beauty_equipment','beauty_services','beauty_orders',
    'beauty_gallery','beauty_tutorials','beauty_favorites',
    'beauty_users'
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
