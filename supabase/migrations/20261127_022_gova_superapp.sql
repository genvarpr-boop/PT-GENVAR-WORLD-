-- ==============================================================================
-- GOVA — GLOBAL MOBILITY & DIGITAL SUPERAPP (POWERED BY PT GENVAR WORLD)
-- Tagline: ONE APP. ALL MOVEMENT. ONE WORLD.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS gova_settings (
  id serial PRIMARY KEY,
  module_key text DEFAULT 'gova' NOT NULL UNIQUE,
  brand_name text DEFAULT 'GOVA' NOT NULL,
  powered_by text DEFAULT 'PT GENVAR WORLD' NOT NULL,
  tagline text DEFAULT 'ONE APP. ALL MOVEMENT. ONE WORLD.' NOT NULL,
  default_country_code text DEFAULT 'ID' NOT NULL,
  default_currency text DEFAULT 'IDR' NOT NULL,
  default_language text DEFAULT 'id' NOT NULL,
  default_timezone text DEFAULT 'Asia/Jakarta' NOT NULL,
  base_fare_ride_idr integer DEFAULT 10000 NOT NULL,
  per_km_ride_idr integer DEFAULT 3500 NOT NULL,
  base_fare_send_idr integer DEFAULT 12000 NOT NULL,
  per_km_send_idr integer DEFAULT 3000 NOT NULL,
  operational_regions_json jsonb DEFAULT '["Jabodetabek","Bandung","Surabaya","Bali","Medan","Makassar","Singapore","Kuala Lumpur"]'::jsonb NOT NULL,
  payment_gateway_label text DEFAULT 'Gateway Pembayaran Resmi (Konfigurasi Server)' NOT NULL,
  maps_provider_label text DEFAULT 'Google Maps Platform (Resmi)' NOT NULL,
  updated_by_email text DEFAULT '' NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_global_regions (
  id serial PRIMARY KEY,
  country_code text NOT NULL UNIQUE,
  country_name text NOT NULL,
  currency_code text NOT NULL,
  currency_symbol text NOT NULL,
  exchange_rate_from_idr double precision DEFAULT 1 NOT NULL,
  language_code text NOT NULL,
  language_name text NOT NULL,
  timezone text NOT NULL,
  region_group text DEFAULT 'Asia-Pacific' NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  sort_order integer DEFAULT 10 NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_identities (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  gova_role text DEFAULT 'customer' NOT NULL,
  full_name text NOT NULL,
  phone text DEFAULT '' NOT NULL,
  phone_verified boolean DEFAULT false NOT NULL,
  email text NOT NULL,
  email_verified boolean DEFAULT false NOT NULL,
  avatar_url text DEFAULT '' NOT NULL,
  id_type text DEFAULT 'KTP' NOT NULL,
  id_number_encrypted text DEFAULT '' NOT NULL,
  id_number_masked text DEFAULT '' NOT NULL,
  home_address_encrypted text DEFAULT '' NOT NULL,
  document_ref_encrypted text DEFAULT '' NOT NULL,
  verification_status text DEFAULT 'unverified' NOT NULL,
  privacy_hide_contact boolean DEFAULT true NOT NULL,
  emergency_contact_name text DEFAULT '' NOT NULL,
  emergency_contact_phone text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_drivers (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  driver_code text NOT NULL UNIQUE,
  vehicle_category text DEFAULT 'ojek' NOT NULL,
  vehicle_brand text DEFAULT '' NOT NULL,
  vehicle_model text DEFAULT '' NOT NULL,
  plate_number text DEFAULT '' NOT NULL,
  license_number_encrypted text DEFAULT '' NOT NULL,
  license_expiry text DEFAULT '' NOT NULL,
  vehicle_photo_url text DEFAULT '/src/assets/images/gova_driver_fleet_1795781668990.jpg' NOT NULL,
  verification_status text DEFAULT 'pending' NOT NULL,
  is_online boolean DEFAULT false NOT NULL,
  current_lat double precision,
  current_lng double precision,
  last_location_at timestamp,
  rating_avg double precision DEFAULT 5 NOT NULL,
  total_trips integer DEFAULT 0 NOT NULL,
  earnings_idr integer DEFAULT 0 NOT NULL,
  bonus_idr integer DEFAULT 0 NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_partners (
  id serial PRIMARY KEY,
  owner_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE,
  business_name text NOT NULL,
  partner_type text NOT NULL,
  service_vertical text DEFAULT 'food' NOT NULL,
  city text DEFAULT 'Jakarta' NOT NULL,
  address text DEFAULT '' NOT NULL,
  license_number text DEFAULT '' NOT NULL,
  logo_url text DEFAULT '' NOT NULL,
  banner_url text DEFAULT '/src/assets/images/gova_food_mart_banner_1795781668901.jpg' NOT NULL,
  is_verified boolean DEFAULT true NOT NULL,
  is_open boolean DEFAULT true NOT NULL,
  rating_avg double precision DEFAULT 4.8 NOT NULL,
  employees_count integer DEFAULT 1 NOT NULL,
  vehicles_count integer DEFAULT 0 NOT NULL,
  revenue_idr integer DEFAULT 0 NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_catalog_items (
  id serial PRIMARY KEY,
  partner_id integer REFERENCES gova_partners(id) ON DELETE CASCADE NOT NULL,
  service_vertical text NOT NULL,
  category text NOT NULL,
  name text NOT NULL,
  description text DEFAULT '' NOT NULL,
  price_idr integer NOT NULL,
  currency text DEFAULT 'IDR' NOT NULL,
  stock_qty integer DEFAULT 50 NOT NULL,
  image_url text DEFAULT '/src/assets/images/gova_food_mart_banner_1795781668901.jpg' NOT NULL,
  requires_license_note text DEFAULT '' NOT NULL,
  is_available boolean DEFAULT true NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_vehicles (
  id serial PRIMARY KEY,
  partner_id integer REFERENCES gova_partners(id) ON DELETE SET NULL,
  driver_id integer REFERENCES gova_drivers(id) ON DELETE SET NULL,
  ride_type text NOT NULL,
  brand_model text NOT NULL,
  plate_number text DEFAULT '' NOT NULL,
  year text DEFAULT '2025' NOT NULL,
  is_electric boolean DEFAULT false NOT NULL,
  capacity integer DEFAULT 4 NOT NULL,
  hourly_rate_idr integer DEFAULT 75000 NOT NULL,
  status text DEFAULT 'active' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_orders (
  id serial PRIMARY KEY,
  order_code text NOT NULL UNIQUE,
  customer_user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  driver_id integer REFERENCES gova_drivers(id) ON DELETE SET NULL,
  partner_id integer REFERENCES gova_partners(id) ON DELETE SET NULL,
  service_type text NOT NULL,
  sub_service text NOT NULL,
  pickup_address text NOT NULL,
  pickup_lat double precision,
  pickup_lng double precision,
  dropoff_address text NOT NULL,
  dropoff_lat double precision,
  dropoff_lng double precision,
  distance_km double precision DEFAULT 0 NOT NULL,
  eta_minutes integer DEFAULT 0 NOT NULL,
  currency text DEFAULT 'IDR' NOT NULL,
  estimated_fare integer DEFAULT 0 NOT NULL,
  discount_amount integer DEFAULT 0 NOT NULL,
  final_fare integer DEFAULT 0 NOT NULL,
  promo_code text DEFAULT '' NOT NULL,
  payment_method text DEFAULT 'cash' NOT NULL,
  payment_status text DEFAULT 'unpaid' NOT NULL,
  order_status text DEFAULT 'requested' NOT NULL,
  items_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  package_meta_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  share_token text DEFAULT '' NOT NULL,
  rating_score integer,
  rating_note text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_location_history (
  id serial PRIMARY KEY,
  order_id integer REFERENCES gova_orders(id) ON DELETE CASCADE,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  role text DEFAULT 'customer' NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  heading double precision,
  speed_kmh double precision,
  source_type text DEFAULT 'browser_gps' NOT NULL,
  recorded_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_wallets_and_tx (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  order_id integer REFERENCES gova_orders(id) ON DELETE SET NULL,
  tx_code text NOT NULL UNIQUE,
  tx_type text NOT NULL,
  method text NOT NULL,
  amount integer NOT NULL,
  currency text DEFAULT 'IDR' NOT NULL,
  status text NOT NULL,
  gateway_provider text DEFAULT 'none' NOT NULL,
  gateway_ref text DEFAULT '' NOT NULL,
  description text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_promos (
  id serial PRIMARY KEY,
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  service_type text DEFAULT 'all' NOT NULL,
  discount_percent integer DEFAULT 10 NOT NULL,
  max_discount_idr integer DEFAULT 20000 NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  valid_until text DEFAULT '2027-12-31' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_safety_incidents (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  order_id integer REFERENCES gova_orders(id) ON DELETE SET NULL,
  incident_type text NOT NULL,
  severity text DEFAULT 'medium' NOT NULL,
  lat double precision,
  lng double precision,
  description text NOT NULL,
  status text DEFAULT 'open' NOT NULL,
  admin_notes text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_user_settings (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL UNIQUE,
  language_code text DEFAULT 'id' NOT NULL,
  country_code text DEFAULT 'ID' NOT NULL,
  currency_code text DEFAULT 'IDR' NOT NULL,
  timezone text DEFAULT 'Asia/Jakarta' NOT NULL,
  theme_mode text DEFAULT 'dark' NOT NULL,
  notifications_enabled boolean DEFAULT true NOT NULL,
  location_consent boolean DEFAULT false NOT NULL,
  privacy_hide_activity boolean DEFAULT false NOT NULL,
  accessibility_large_text boolean DEFAULT false NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gova_notifications (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  order_id integer REFERENCES gova_orders(id) ON DELETE SET NULL,
  title text NOT NULL,
  message text NOT NULL,
  category text DEFAULT 'order' NOT NULL,
  is_read boolean DEFAULT false NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gova_orders_customer ON gova_orders(customer_user_id);
CREATE INDEX IF NOT EXISTS idx_gova_orders_status ON gova_orders(order_status);
CREATE INDEX IF NOT EXISTS idx_gova_catalog_partner ON gova_catalog_items(partner_id);
CREATE INDEX IF NOT EXISTS idx_gova_loc_user ON gova_location_history(user_id);
CREATE INDEX IF NOT EXISTS idx_gova_tx_user ON gova_wallets_and_tx(user_id);
CREATE INDEX IF NOT EXISTS idx_gova_notif_user ON gova_notifications(user_id);

DO $$
DECLARE tbl text;
BEGIN
  FOR tbl IN SELECT unnest(ARRAY[
    'gova_settings','gova_global_regions','gova_identities','gova_drivers',
    'gova_partners','gova_catalog_items','gova_vehicles','gova_orders',
    'gova_location_history','gova_wallets_and_tx','gova_promos',
    'gova_safety_incidents','gova_user_settings','gova_notifications'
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
