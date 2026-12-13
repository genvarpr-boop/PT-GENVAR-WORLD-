-- PT GENVAR WORLD — GENVAR TEHNOLOGI: INTERNET, PULSA, DATA, WIFI & LISTRIK (014)
-- 6 PostgreSQL tables + Row Level Security (RLS) + ai_studio_app_user DML Grants

CREATE TABLE IF NOT EXISTS connectivity_providers (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  provider_type TEXT NOT NULL DEFAULT 'ppob_pulsa_data',
  endpoint_url TEXT NOT NULL DEFAULT '',
  env_var_name TEXT NOT NULL DEFAULT '',
  encrypted_secret TEXT NOT NULL DEFAULT '',
  has_configured_secret BOOLEAN NOT NULL DEFAULT FALSE,
  connection_status TEXT NOT NULL DEFAULT 'BELUM TERHUBUNG',
  auto_retry_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  max_retries INTEGER NOT NULL DEFAULT 3,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS connectivity_products (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'internet',
  operator_name TEXT NOT NULL DEFAULT 'Telkomsel',
  region_scope TEXT NOT NULL DEFAULT 'nasional',
  region_detail TEXT NOT NULL DEFAULT 'Seluruh Indonesia',
  billing_cycle TEXT NOT NULL DEFAULT 'bulanan',
  speed_mbps INTEGER NOT NULL DEFAULT 50,
  quota_label TEXT NOT NULL DEFAULT '',
  fup_policy TEXT NOT NULL DEFAULT '',
  validity_days INTEGER NOT NULL DEFAULT 30,
  base_cost_idr INTEGER NOT NULL DEFAULT 0,
  profit_margin_idr INTEGER NOT NULL DEFAULT 0,
  selling_price_idr INTEGER NOT NULL DEFAULT 0,
  is_unlimited_contract BOOLEAN NOT NULL DEFAULT FALSE,
  contract_tier TEXT NOT NULL DEFAULT '',
  specs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  space_targets_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 10,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conn_products_cat ON connectivity_products (category, is_active);

CREATE TABLE IF NOT EXISTS connectivity_subscriptions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES connectivity_products(id) ON DELETE SET NULL,
  order_id INTEGER,
  customer_label TEXT NOT NULL DEFAULT '',
  target_number_or_meter TEXT NOT NULL DEFAULT '',
  plan_title TEXT NOT NULL,
  package_type TEXT NOT NULL DEFAULT 'wifi_install',
  speed_mbps INTEGER NOT NULL DEFAULT 50,
  quota_total_gb INTEGER NOT NULL DEFAULT 0,
  quota_remaining_gb INTEGER NOT NULL DEFAULT 0,
  fup_status TEXT NOT NULL DEFAULT 'Normal (Belum Mencapai Batas FUP)',
  status TEXT NOT NULL DEFAULT 'pending_payment',
  auto_renew BOOLEAN NOT NULL DEFAULT TRUE,
  monthly_fee_idr INTEGER NOT NULL DEFAULT 0,
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conn_subs_user ON connectivity_subscriptions (user_id, status);

CREATE TABLE IF NOT EXISTS connectivity_wifi_routers (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id INTEGER REFERENCES connectivity_subscriptions(id) ON DELETE SET NULL,
  profile_name TEXT NOT NULL DEFAULT 'WiFi Utama',
  space_type TEXT NOT NULL DEFAULT 'Rumah',
  ssid_name TEXT NOT NULL,
  wifi_password_enc TEXT NOT NULL DEFAULT '',
  security_protocol TEXT NOT NULL DEFAULT 'WPA2/WPA3',
  band_mode TEXT NOT NULL DEFAULT 'Dual-Band 2.4GHz + 5GHz',
  channel_number INTEGER NOT NULL DEFAULT 36,
  signal_strength_pct INTEGER NOT NULL DEFAULT 92,
  signal_dbm INTEGER NOT NULL DEFAULT -44,
  max_mbps INTEGER NOT NULL DEFAULT 100,
  max_devices INTEGER NOT NULL DEFAULT 24,
  is_connected BOOLEAN NOT NULL DEFAULT TRUE,
  router_model TEXT NOT NULL DEFAULT 'GENVAR Fiber WiFi 6 AX3000',
  wan_ip_label TEXT NOT NULL DEFAULT 'Menunggu Aktivasi ISP',
  connected_devices_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  installation_address TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conn_wifi_user ON connectivity_wifi_routers (user_id);

CREATE TABLE IF NOT EXISTS connectivity_orders (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_code TEXT NOT NULL UNIQUE,
  idempotency_key TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'pulsa',
  product_id INTEGER REFERENCES connectivity_products(id) ON DELETE SET NULL,
  product_title TEXT NOT NULL,
  target_number TEXT NOT NULL DEFAULT '',
  operator_name TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price_idr INTEGER NOT NULL DEFAULT 0,
  base_cost_idr INTEGER NOT NULL DEFAULT 0,
  profit_idr INTEGER NOT NULL DEFAULT 0,
  total_amount_idr INTEGER NOT NULL DEFAULT 0,
  payment_method TEXT NOT NULL DEFAULT 'QRIS',
  payment_status TEXT NOT NULL DEFAULT 'pending',
  provider_status TEXT NOT NULL DEFAULT 'unconnected',
  provider_ref TEXT NOT NULL DEFAULT '',
  token_code TEXT NOT NULL DEFAULT '',
  retry_count INTEGER NOT NULL DEFAULT 0,
  max_retries INTEGER NOT NULL DEFAULT 3,
  gateway_provider TEXT NOT NULL DEFAULT 'Manual / Belum Terhubung',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conn_orders_user ON connectivity_orders (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS connectivity_complaints (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  ticket_code TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL DEFAULT 'wifi_gangguan',
  target_ref TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'normal',
  status TEXT NOT NULL DEFAULT 'open',
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_conn_complaints_user ON connectivity_complaints (user_id, status);

-- Enable Row Level Security (RLS)
ALTER TABLE connectivity_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE connectivity_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE connectivity_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE connectivity_wifi_routers ENABLE ROW LEVEL SECURITY;
ALTER TABLE connectivity_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE connectivity_complaints ENABLE ROW LEVEL SECURITY;

-- Public Read Policies for Active Storefront Products & Non-Secret Provider Metadata
DROP POLICY IF EXISTS conn_products_public_read ON connectivity_products;
CREATE POLICY conn_products_public_read ON connectivity_products FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS conn_providers_public_read ON connectivity_providers;
CREATE POLICY conn_providers_public_read ON connectivity_providers FOR SELECT USING (is_active = TRUE);

-- User-Scoped RLS Policies
DROP POLICY IF EXISTS conn_subs_user_rw ON connectivity_subscriptions;
CREATE POLICY conn_subs_user_rw ON connectivity_subscriptions FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS conn_wifi_user_rw ON connectivity_wifi_routers;
CREATE POLICY conn_wifi_user_rw ON connectivity_wifi_routers FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS conn_orders_user_rw ON connectivity_orders;
CREATE POLICY conn_orders_user_rw ON connectivity_orders FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS conn_complaints_user_rw ON connectivity_complaints;
CREATE POLICY conn_complaints_user_rw ON connectivity_complaints FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

-- Backend Application Role Grants & Policies (matching PT GENVAR WORLD tables)
DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'connectivity_providers',
    'connectivity_products',
    'connectivity_subscriptions',
    'connectivity_wifi_routers',
    'connectivity_orders',
    'connectivity_complaints'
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
