-- PT GENVAR WORLD — GENVAR WEDDING Migration (009)
-- 14 Required Core Tables + Settings & Live Streaming tables + RLS & Grants

CREATE TABLE IF NOT EXISTS public.wedding_settings (
  id SERIAL PRIMARY KEY,
  module_key TEXT NOT NULL UNIQUE DEFAULT 'genvar_wedding',
  brand_name TEXT NOT NULL DEFAULT 'GENVAR WEDDING',
  slogan TEXT NOT NULL DEFAULT 'YOUR LOVE, YOUR STORY, YOUR FOREVER.',
  parent_company TEXT NOT NULL DEFAULT 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
  logo_url TEXT NOT NULL DEFAULT '',
  hero_banner_url TEXT NOT NULL DEFAULT '/assets/aistudio/Screenshot_20261125-092841_bfd23eb7.png',
  royal_blue_color TEXT NOT NULL DEFAULT '#1D4ED8',
  champagne_gold_color TEXT NOT NULL DEFAULT '#D4AF37',
  emerald_color TEXT NOT NULL DEFAULT '#059669',
  soft_pink_color TEXT NOT NULL DEFAULT '#F472B6',
  motion_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  floating_petals_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  custom_languages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_templates (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Luxury',
  culture_origin TEXT NOT NULL DEFAULT 'International',
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  preview_image_url TEXT NOT NULL DEFAULT '',
  palette_json JSONB NOT NULL DEFAULT '{"primary":"#1D4ED8","secondary":"#FFFFFF","gold":"#D4AF37","bg":"#FAF8F5","surface":"#FFFFFF","text":"#0F172A","accent":"#059669"}'::jsonb,
  font_family TEXT NOT NULL DEFAULT 'Playfair Display',
  ornament_style TEXT NOT NULL DEFAULT 'floral_gold',
  animation_preset TEXT NOT NULL DEFAULT 'floating_petals',
  is_premium BOOLEAN NOT NULL DEFAULT FALSE,
  price_idr INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 10
);

CREATE TABLE IF NOT EXISTS public.wedding_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  groom_name TEXT NOT NULL,
  groom_parents TEXT NOT NULL DEFAULT '',
  groom_instagram TEXT NOT NULL DEFAULT '',
  bride_name TEXT NOT NULL,
  bride_parents TEXT NOT NULL DEFAULT '',
  bride_instagram TEXT NOT NULL DEFAULT '',
  couple_tagline TEXT NOT NULL DEFAULT 'With love & gratitude',
  love_story_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  groom_photo_url TEXT NOT NULL DEFAULT '',
  bride_photo_url TEXT NOT NULL DEFAULT '',
  couple_photo_url TEXT NOT NULL DEFAULT '',
  prewedding_video_url TEXT NOT NULL DEFAULT '',
  preferred_language TEXT NOT NULL DEFAULT 'id',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_invitations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  profile_id INTEGER REFERENCES public.wedding_profiles(id) ON DELETE SET NULL,
  template_slug TEXT NOT NULL DEFAULT 'elegant-gold-wedding',
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  opening_greeting TEXT NOT NULL DEFAULT 'Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri hari bahagia kami.',
  akad_date TEXT NOT NULL DEFAULT '2027-06-20',
  akad_time TEXT NOT NULL DEFAULT '08:00 - 10:00 WIB',
  akad_venue TEXT NOT NULL DEFAULT 'Grand Ballroom PT GENVAR WORLD',
  akad_address TEXT NOT NULL DEFAULT 'Jakarta Pusat, Indonesia',
  resepsi_date TEXT NOT NULL DEFAULT '2027-06-20',
  resepsi_time TEXT NOT NULL DEFAULT '11:00 - 14:00 WIB',
  resepsi_venue TEXT NOT NULL DEFAULT 'Grand Ballroom PT GENVAR WORLD',
  resepsi_address TEXT NOT NULL DEFAULT 'Jakarta Pusat, Indonesia',
  latitude DOUBLE PRECISION NOT NULL DEFAULT -6.2088,
  longitude DOUBLE PRECISION NOT NULL DEFAULT 106.8456,
  dress_code_json JSONB NOT NULL DEFAULT '["#FFFFFF","#D4AF37","#1D4ED8","#059669"]'::jsonb,
  rundown_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  music_track_key TEXT NOT NULL DEFAULT 'romantic_piano_waltz',
  custom_music_url TEXT NOT NULL DEFAULT '',
  custom_colors_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  decor_3d_config_json JSONB NOT NULL DEFAULT '{"presetName":"Royal Champagne Arch","themeColor":"#1D4ED8","goldAccent":"#D4AF37","flowerColor":"#F9A8D4","lightWarmth":0.7,"lightIntensity":1.2,"stageScale":1,"flowerDensity":12,"backdropStyle":"royal_arch","cameraPreset":"overview"}'::jsonb,
  gift_accounts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  is_sample_demo BOOLEAN NOT NULL DEFAULT FALSE,
  views_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_events (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  invitation_id INTEGER REFERENCES public.wedding_invitations(id) ON DELETE SET NULL,
  event_type TEXT NOT NULL DEFAULT 'Akad Nikah',
  title TEXT NOT NULL,
  event_date TEXT NOT NULL DEFAULT '',
  event_time TEXT NOT NULL DEFAULT '',
  venue_name TEXT NOT NULL DEFAULT '',
  budget_limit_idr INTEGER NOT NULL DEFAULT 0,
  budget_spent_idr INTEGER NOT NULL DEFAULT 0,
  checklist_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  tasks_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  needs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  vendor_assignments_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  reminder_days_before INTEGER NOT NULL DEFAULT 7,
  status TEXT NOT NULL DEFAULT 'planned',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_guests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  invitation_id INTEGER NOT NULL REFERENCES public.wedding_invitations(id) ON DELETE CASCADE,
  guest_name TEXT NOT NULL,
  family_group TEXT NOT NULL DEFAULT 'Keluarga & Sahabat',
  phone_number TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  vip_tier TEXT NOT NULL DEFAULT 'Regular',
  invite_token TEXT NOT NULL UNIQUE,
  rsvp_status TEXT NOT NULL DEFAULT 'pending',
  attendees_count INTEGER NOT NULL DEFAULT 1,
  checked_in BOOLEAN NOT NULL DEFAULT FALSE,
  checked_in_at TIMESTAMPTZ,
  whatsapp_sent BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_rsvp (
  id SERIAL PRIMARY KEY,
  invitation_id INTEGER NOT NULL REFERENCES public.wedding_invitations(id) ON DELETE CASCADE,
  guest_id INTEGER REFERENCES public.wedding_guests(id) ON DELETE SET NULL,
  guest_name TEXT NOT NULL,
  attendance_status TEXT NOT NULL DEFAULT 'hadir',
  guests_count INTEGER NOT NULL DEFAULT 1,
  event_choice TEXT NOT NULL DEFAULT 'Akad & Resepsi',
  notes TEXT NOT NULL DEFAULT '',
  checkin_token TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_vendors (
  id SERIAL PRIMARY KEY,
  owner_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  slug TEXT NOT NULL UNIQUE,
  category_slug TEXT NOT NULL,
  business_name TEXT NOT NULL,
  city TEXT NOT NULL DEFAULT 'Jakarta',
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  price_start_idr INTEGER NOT NULL DEFAULT 2500000,
  rating DOUBLE PRECISION NOT NULL DEFAULT 4.9,
  review_count INTEGER NOT NULL DEFAULT 0,
  portfolio_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  contact_phone TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  cover_image_url TEXT NOT NULL DEFAULT '',
  is_verified_partner BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_services (
  id SERIAL PRIMARY KEY,
  vendor_id INTEGER NOT NULL REFERENCES public.wedding_vendors(id) ON DELETE CASCADE,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_idr INTEGER NOT NULL DEFAULT 5000000,
  duration_label TEXT NOT NULL DEFAULT 'Full Day Event',
  inclusions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS public.wedding_bookings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  vendor_id INTEGER NOT NULL REFERENCES public.wedding_vendors(id) ON DELETE CASCADE,
  service_id INTEGER REFERENCES public.wedding_services(id) ON DELETE SET NULL,
  invitation_id INTEGER REFERENCES public.wedding_invitations(id) ON DELETE SET NULL,
  booking_code TEXT NOT NULL UNIQUE,
  event_date TEXT NOT NULL,
  venue_city TEXT NOT NULL DEFAULT 'Jakarta',
  notes TEXT NOT NULL DEFAULT '',
  total_price_idr INTEGER NOT NULL DEFAULT 0,
  booking_status TEXT NOT NULL DEFAULT 'pending_vendor',
  payment_status TEXT NOT NULL DEFAULT 'unpaid',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_payments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  invitation_id INTEGER REFERENCES public.wedding_invitations(id) ON DELETE SET NULL,
  booking_id INTEGER REFERENCES public.wedding_bookings(id) ON DELETE SET NULL,
  payment_kind TEXT NOT NULL DEFAULT 'amplop_digital',
  sender_or_payer_name TEXT NOT NULL,
  amount_idr INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer_manual',
  gateway_provider TEXT NOT NULL DEFAULT 'manual_confirmation',
  reference_code TEXT NOT NULL UNIQUE,
  proof_note_or_url TEXT NOT NULL DEFAULT '',
  payment_status TEXT NOT NULL DEFAULT 'awaiting_confirmation',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_galleries (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  invitation_id INTEGER REFERENCES public.wedding_invitations(id) ON DELETE CASCADE,
  media_kind TEXT NOT NULL DEFAULT 'photo',
  title TEXT NOT NULL,
  caption TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL,
  thumbnail_url TEXT NOT NULL DEFAULT '',
  filter_preset_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  music_key TEXT NOT NULL DEFAULT 'romantic_piano_waltz',
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_messages (
  id SERIAL PRIMARY KEY,
  invitation_id INTEGER NOT NULL REFERENCES public.wedding_invitations(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  relationship TEXT NOT NULL DEFAULT 'Sahabat & Keluarga',
  message TEXT NOT NULL,
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_reviews (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  vendor_id INTEGER NOT NULL REFERENCES public.wedding_vendors(id) ON DELETE CASCADE,
  reviewer_name TEXT NOT NULL,
  rating INTEGER NOT NULL DEFAULT 5,
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wedding_subscriptions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  plan_slug TEXT NOT NULL,
  plan_name TEXT NOT NULL,
  plan_type TEXT NOT NULL DEFAULT 'couple_package',
  price_idr INTEGER NOT NULL DEFAULT 0,
  features_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.wedding_live_streams (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  invitation_id INTEGER REFERENCES public.wedding_invitations(id) ON DELETE SET NULL,
  stream_key TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  stream_url TEXT NOT NULL DEFAULT '',
  privacy_mode TEXT NOT NULL DEFAULT 'private_family',
  access_code TEXT NOT NULL DEFAULT '',
  is_live BOOLEAN NOT NULL DEFAULT FALSE,
  replay_url TEXT NOT NULL DEFAULT '',
  chat_history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wedding_inv_slug ON public.wedding_invitations(slug, is_published);
CREATE INDEX IF NOT EXISTS idx_wedding_guests_inv ON public.wedding_guests(invitation_id, user_id);
CREATE INDEX IF NOT EXISTS idx_wedding_events_user ON public.wedding_events(user_id, event_date);
CREATE INDEX IF NOT EXISTS idx_wedding_vendors_cat ON public.wedding_vendors(category_slug, is_active);
CREATE INDEX IF NOT EXISTS idx_wedding_bookings_user ON public.wedding_bookings(user_id, created_at DESC);

DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'wedding_settings','wedding_templates','wedding_profiles',
    'wedding_invitations','wedding_events','wedding_guests',
    'wedding_rsvp','wedding_vendors','wedding_services',
    'wedding_bookings','wedding_payments','wedding_galleries',
    'wedding_messages','wedding_reviews','wedding_subscriptions',
    'wedding_live_streams'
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
