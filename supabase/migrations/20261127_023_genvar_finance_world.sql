-- ==============================================================================
-- GENVAR FINANCE WORLD (GFW) — GLOBAL DIGITAL FINANCIAL ECOSYSTEM
-- POWERED BY PT GENVAR WORLD | Tagline: ONE WORLD. ONE FINANCE. ONE FUTURE.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS gfw_settings (
  id serial PRIMARY KEY,
  module_key text DEFAULT 'genvar_finance_world' NOT NULL UNIQUE,
  brand_name text DEFAULT 'GENVAR FINANCE WORLD (GFW)' NOT NULL,
  powered_by text DEFAULT 'PT GENVAR WORLD' NOT NULL,
  tagline text DEFAULT 'ONE WORLD. ONE FINANCE. ONE FUTURE.' NOT NULL,
  default_currency text DEFAULT 'IDR' NOT NULL,
  default_language text DEFAULT 'id' NOT NULL,
  fx_source_label text DEFAULT 'Frankfurter / European Central Bank (ECB)' NOT NULL,
  gateway_provider_label text DEFAULT 'Partner Pembayaran Berizin (Konfigurasi Server)' NOT NULL,
  compliance_notice text DEFAULT 'PT GENVAR WORLD adalah platform teknologi & ekosistem informasi/simulasi keuangan digital. PT GENVAR WORLD bukan bank berizin dan tidak menjamin imbal hasil investasi. Transaksi keuangan riil hanya diproses melalui mitra bank/gateway pembayaran resmi berizin OJK, Bank Indonesia, dan regulator yurisdiksi terkait.' NOT NULL,
  api_config_json jsonb DEFAULT '{"fxLiveEnabled":true,"aiAssistantEnabled":true,"mediaStudioEnabled":true,"paymentWebhookRequired":true}'::jsonb NOT NULL,
  security_policies_json jsonb DEFAULT '{"neverStoreRawCard":true,"neverStorePinOtp":true,"requireAuthForLedger":true,"kycRequiredForRealTransfers":true}'::jsonb NOT NULL,
  updated_by_email text DEFAULT '' NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_countries (
  id serial PRIMARY KEY,
  country_code text NOT NULL UNIQUE,
  country_name text NOT NULL,
  flag_emoji text DEFAULT '🌐' NOT NULL,
  region_group text DEFAULT 'Global' NOT NULL,
  currency_code text NOT NULL,
  currency_name text NOT NULL,
  currency_symbol text NOT NULL,
  central_bank_name text NOT NULL,
  central_bank_url text DEFAULT '' NOT NULL,
  banking_system text NOT NULL,
  payment_systems_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  stock_exchange text NOT NULL,
  market_index text NOT NULL,
  regulations_summary text NOT NULL,
  tax_summary text NOT NULL,
  economic_overview text NOT NULL,
  trade_hub_summary text NOT NULL,
  official_services_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  lat double precision DEFAULT 0 NOT NULL,
  lng double precision DEFAULT 0 NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  sort_order integer DEFAULT 10 NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_banks_and_partners (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  partner_type text DEFAULT 'bank' NOT NULL,
  country_code text DEFAULT 'ID' NOT NULL,
  regulator_name text DEFAULT 'OJK & Bank Indonesia' NOT NULL,
  license_status text DEFAULT 'Terdaftar & Diawasi Regulator Resmi' NOT NULL,
  official_url text DEFAULT '' NOT NULL,
  services_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  savings_rate_info text DEFAULT '' NOT NULL,
  fee_summary text DEFAULT '' NOT NULL,
  is_official boolean DEFAULT true NOT NULL,
  submitted_by_user_id integer REFERENCES users(id) ON DELETE SET NULL,
  verification_status text DEFAULT 'verified_directory' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_accounts_and_ledger (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  tx_code text NOT NULL UNIQUE,
  entry_kind text NOT NULL,
  service_category text DEFAULT 'general' NOT NULL,
  sub_channel text DEFAULT 'ledger' NOT NULL,
  title text NOT NULL,
  counterparty_name text DEFAULT '' NOT NULL,
  counterparty_bank text DEFAULT '' NOT NULL,
  country_code text DEFAULT 'ID' NOT NULL,
  currency text DEFAULT 'IDR' NOT NULL,
  amount double precision DEFAULT 0 NOT NULL,
  amount_idr_equiv double precision DEFAULT 0 NOT NULL,
  fee_amount double precision DEFAULT 0 NOT NULL,
  status text DEFAULT 'recorded' NOT NULL,
  execution_mode text DEFAULT 'ledger_record' NOT NULL,
  gateway_provider text DEFAULT 'none' NOT NULL,
  gateway_ref text DEFAULT '' NOT NULL,
  invoice_number text DEFAULT '' NOT NULL,
  due_date text DEFAULT '' NOT NULL,
  notes text DEFAULT '' NOT NULL,
  meta_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_business_records (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  record_kind text NOT NULL,
  company_name text DEFAULT 'Perusahaan Pengguna' NOT NULL,
  reference_code text DEFAULT '' NOT NULL,
  category text DEFAULT 'Operasional' NOT NULL,
  title text NOT NULL,
  counterparty text DEFAULT '' NOT NULL,
  amount_idr double precision DEFAULT 0 NOT NULL,
  currency text DEFAULT 'IDR' NOT NULL,
  period_label text DEFAULT '' NOT NULL,
  status text DEFAULT 'recorded' NOT NULL,
  meta_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_investments (
  id serial PRIMARY KEY,
  symbol text NOT NULL UNIQUE,
  name text NOT NULL,
  asset_class text NOT NULL,
  country_code text DEFAULT 'ID' NOT NULL,
  exchange_name text DEFAULT '' NOT NULL,
  currency text DEFAULT 'IDR' NOT NULL,
  reference_price double precision DEFAULT 0 NOT NULL,
  daily_change_pct double precision DEFAULT 0 NOT NULL,
  risk_level text DEFAULT 'Menengah' NOT NULL,
  regulator_note text DEFAULT 'Referensi edukasi — bukan rekomendasi investasi atau jaminan profit.' NOT NULL,
  description text DEFAULT '' NOT NULL,
  chart_series_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_news (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  category text NOT NULL,
  country_code text DEFAULT 'GLOBAL' NOT NULL,
  summary text NOT NULL,
  body text NOT NULL,
  source_name text NOT NULL,
  source_url text DEFAULT '' NOT NULL,
  published_at text NOT NULL,
  image_url text DEFAULT '/src/assets/images/gfw_hero_global_finance_1795784482237.jpg' NOT NULL,
  is_featured boolean DEFAULT false NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_education_modules (
  id serial PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  topic text NOT NULL,
  level text DEFAULT 'Pemula' NOT NULL,
  duration_minutes integer DEFAULT 15 NOT NULL,
  summary text NOT NULL,
  lessons_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  quiz_json jsonb DEFAULT '[]'::jsonb NOT NULL,
  sort_order integer DEFAULT 10 NOT NULL,
  is_published boolean DEFAULT true NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_certificates (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  module_slug text NOT NULL,
  certificate_code text NOT NULL UNIQUE,
  recipient_name text NOT NULL,
  score_pct integer NOT NULL,
  passed boolean DEFAULT true NOT NULL,
  issued_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_security_events (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  event_kind text NOT NULL,
  severity text DEFAULT 'info' NOT NULL,
  title text NOT NULL,
  details text DEFAULT '' NOT NULL,
  device_label text DEFAULT 'Web Browser' NOT NULL,
  ip_hint text DEFAULT '' NOT NULL,
  status text DEFAULT 'logged' NOT NULL,
  meta_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS gfw_support_and_creator (
  id serial PRIMARY KEY,
  user_id integer REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  item_kind text NOT NULL,
  category text DEFAULT 'general' NOT NULL,
  title text NOT NULL,
  body text DEFAULT '' NOT NULL,
  priority text DEFAULT 'normal' NOT NULL,
  status text DEFAULT 'open' NOT NULL,
  scheduled_date text DEFAULT '' NOT NULL,
  meta_json jsonb DEFAULT '{}'::jsonb NOT NULL,
  admin_reply text DEFAULT '' NOT NULL,
  created_at timestamp DEFAULT now() NOT NULL,
  updated_at timestamp DEFAULT now() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gfw_ledger_user ON gfw_accounts_and_ledger(user_id);
CREATE INDEX IF NOT EXISTS idx_gfw_business_user ON gfw_business_records(user_id);
CREATE INDEX IF NOT EXISTS idx_gfw_security_user ON gfw_security_events(user_id);
CREATE INDEX IF NOT EXISTS idx_gfw_support_user ON gfw_support_and_creator(user_id);
