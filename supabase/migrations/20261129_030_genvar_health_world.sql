-- PT GENVAR WORLD — GENVAR HEALTH WORLD (MIGRATION 030)
-- Global Digital Healthcare & Hospital Ecosystem

CREATE TABLE IF NOT EXISTS health_centers (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  name TEXT NOT NULL,
  category_group TEXT NOT NULL DEFAULT 'Fasilitas & Layanan',
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  capabilities_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  safety_notice TEXT NOT NULL DEFAULT 'Informasi kesehatan bersifat edukatif dan direktori. Untuk diagnosis atau pengobatan darurat, hubungi tenaga medis berlisensi atau 112/119.',
  source_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD — GENVAR HEALTH WORLD',
  verification_status TEXT NOT NULL DEFAULT 'BELUM TERINTEGRASI API EKSTERNAL',
  updated_date TEXT NOT NULL DEFAULT '2026-11-29',
  country_origin TEXT NOT NULL DEFAULT 'Global / Indonesia',
  accuracy_note TEXT NOT NULL DEFAULT 'Struktur direktori & modul siap integrasi API resmi kesehatan nasional/internasional.',
  api_integration_status TEXT NOT NULL DEFAULT 'BELUM TERINTEGRASI',
  default_language TEXT NOT NULL DEFAULT 'id',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_hospitals (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  facility_type TEXT NOT NULL DEFAULT 'Hospital',
  country TEXT NOT NULL DEFAULT 'Indonesia',
  province TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  photo_url TEXT NOT NULL DEFAULT '',
  specialties_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  service_schedule TEXT NOT NULL DEFAULT '',
  has_emergency_igd BOOLEAN NOT NULL DEFAULT FALSE,
  igd_info TEXT NOT NULL DEFAULT '',
  inpatient_info TEXT NOT NULL DEFAULT '',
  outpatient_info TEXT NOT NULL DEFAULT '',
  has_ambulance BOOLEAN NOT NULL DEFAULT FALSE,
  ambulance_info TEXT NOT NULL DEFAULT '',
  source_name TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'pending',
  updated_date TEXT NOT NULL DEFAULT '2026-11-29',
  country_origin TEXT NOT NULL DEFAULT 'Indonesia',
  accuracy_note TEXT NOT NULL DEFAULT '',
  api_integration_status TEXT NOT NULL DEFAULT 'BELUM TERINTEGRASI',
  submitted_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_by_admin_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_professionals (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  photo_url TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL DEFAULT '',
  specialty TEXT NOT NULL DEFAULT '',
  profession_type TEXT NOT NULL DEFAULT 'doctor',
  country TEXT NOT NULL DEFAULT 'Indonesia',
  facility_name TEXT NOT NULL DEFAULT '',
  practice_address TEXT NOT NULL DEFAULT '',
  schedule_text TEXT NOT NULL DEFAULT '',
  registration_number TEXT NOT NULL DEFAULT '',
  license_authority TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'pending',
  rejection_reason TEXT NOT NULL DEFAULT '',
  source_name TEXT NOT NULL DEFAULT '',
  updated_date TEXT NOT NULL DEFAULT '2026-11-29',
  country_origin TEXT NOT NULL DEFAULT 'Indonesia',
  accuracy_note TEXT NOT NULL DEFAULT '',
  api_integration_status TEXT NOT NULL DEFAULT 'BELUM TERINTEGRASI',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reviewed_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_medicines (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  generic_name TEXT NOT NULL,
  brand_names TEXT NOT NULL DEFAULT '',
  active_ingredient TEXT NOT NULL DEFAULT '',
  uses_summary TEXT NOT NULL DEFAULT '',
  dosage_form TEXT NOT NULL DEFAULT '',
  side_effects TEXT NOT NULL DEFAULT '',
  drug_interactions TEXT NOT NULL DEFAULT '',
  warnings TEXT NOT NULL DEFAULT '',
  contraindications TEXT NOT NULL DEFAULT '',
  storage_info TEXT NOT NULL DEFAULT '',
  prescription_status TEXT NOT NULL DEFAULT '',
  manufacturer TEXT NOT NULL DEFAULT '',
  regulator_ref TEXT NOT NULL DEFAULT '',
  country_origin TEXT NOT NULL DEFAULT 'Global (WHO / BPOM / FDA)',
  source_name TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'verified_reference',
  updated_date TEXT NOT NULL DEFAULT '2026-11-29',
  accuracy_note TEXT NOT NULL DEFAULT 'Referensi edukasi farmakologi; bukan resep atau dosis individual.',
  api_integration_status TEXT NOT NULL DEFAULT 'BELUM TERINTEGRASI',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_digital_hospital_records (
  id SERIAL PRIMARY KEY,
  hospital_id INTEGER REFERENCES health_hospitals(id) ON DELETE SET NULL,
  hospital_name TEXT NOT NULL DEFAULT 'GENVAR Partner Digital Hospital',
  country_regulation_code TEXT NOT NULL DEFAULT 'ID-KEMENKES',
  record_kind TEXT NOT NULL,
  title TEXT NOT NULL,
  department TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  details_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  assigned_staff TEXT NOT NULL DEFAULT '',
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_appointments (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  center_slug TEXT NOT NULL DEFAULT 'hospital-center',
  hospital_id INTEGER REFERENCES health_hospitals(id) ON DELETE SET NULL,
  professional_id INTEGER REFERENCES health_professionals(id) ON DELETE SET NULL,
  facility_label TEXT NOT NULL DEFAULT '',
  preferred_date TEXT NOT NULL DEFAULT '',
  consultation_type TEXT NOT NULL DEFAULT 'outpatient',
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'requested',
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_medical_records (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL DEFAULT 'checkup',
  title TEXT NOT NULL,
  facility_or_doctor TEXT NOT NULL DEFAULT '',
  record_date TEXT NOT NULL DEFAULT '',
  encrypted_payload TEXT NOT NULL,
  country_compliance_code TEXT NOT NULL DEFAULT 'ID-UU-PDP',
  consent_granted BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_body_measurements (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  height_cm DOUBLE PRECISION NOT NULL,
  weight_kg DOUBLE PRECISION NOT NULL,
  bmi_value DOUBLE PRECISION NOT NULL,
  bmi_category TEXT NOT NULL,
  source_mode TEXT NOT NULL DEFAULT 'manual',
  is_estimated BOOLEAN NOT NULL DEFAULT FALSE,
  target_weight_kg DOUBLE PRECISION,
  reminder_note TEXT NOT NULL DEFAULT '',
  reminder_time TEXT NOT NULL DEFAULT '',
  recorded_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_ai_sessions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  mode TEXT NOT NULL DEFAULT 'disease_education',
  language TEXT NOT NULL DEFAULT 'id',
  user_message TEXT NOT NULL,
  ai_response TEXT NOT NULL,
  model_used TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_user_consents (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  consent_medical_records BOOLEAN NOT NULL DEFAULT FALSE,
  consent_location_map BOOLEAN NOT NULL DEFAULT FALSE,
  consent_ai_education BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_language TEXT NOT NULL DEFAULT 'id',
  country_code TEXT NOT NULL DEFAULT 'ID',
  consent_updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_admin_settings (
  id SERIAL PRIMARY KEY,
  default_language TEXT NOT NULL DEFAULT 'id',
  strict_medical_disclaimer BOOLEAN NOT NULL DEFAULT TRUE,
  enforce_country_compliance BOOLEAN NOT NULL DEFAULT TRUE,
  country_regulations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  api_integrations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_audit_logs (
  id SERIAL PRIMARY KEY,
  actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT NOT NULL DEFAULT '',
  country_compliance TEXT NOT NULL DEFAULT 'GLOBAL',
  details TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_health_centers_group ON health_centers(category_group, sort_order);
CREATE INDEX IF NOT EXISTS idx_health_hospitals_country ON health_hospitals(country, city);
CREATE INDEX IF NOT EXISTS idx_health_professionals_type ON health_professionals(profession_type, country);
CREATE INDEX IF NOT EXISTS idx_health_meds_name ON health_medicines(generic_name);
CREATE INDEX IF NOT EXISTS idx_health_records_user ON health_medical_records(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_body_user ON health_body_measurements(user_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_health_digital_hosp_user ON health_digital_hospital_records(owner_user_id, record_kind);

-- Strict Row-Level Security (Supabase PostgreSQL compatibility)
ALTER TABLE health_medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_body_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_user_consents ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE health_digital_hospital_records ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'health_medical_records' AND policyname = 'health_medical_records_owner_only') THEN
    CREATE POLICY health_medical_records_owner_only ON health_medical_records
      FOR ALL USING (current_setting('app.current_user_id', true)::int = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'health_body_measurements' AND policyname = 'health_body_measurements_owner_only') THEN
    CREATE POLICY health_body_measurements_owner_only ON health_body_measurements
      FOR ALL USING (current_setting('app.current_user_id', true)::int = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'health_user_consents' AND policyname = 'health_user_consents_owner_only') THEN
    CREATE POLICY health_user_consents_owner_only ON health_user_consents
      FOR ALL USING (current_setting('app.current_user_id', true)::int = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'health_appointments' AND policyname = 'health_appointments_owner_only') THEN
    CREATE POLICY health_appointments_owner_only ON health_appointments
      FOR ALL USING (current_setting('app.current_user_id', true)::int = user_id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'health_digital_hospital_records' AND policyname = 'health_digital_hospital_owner_only') THEN
    CREATE POLICY health_digital_hospital_owner_only ON health_digital_hospital_records
      FOR ALL USING (current_setting('app.current_user_id', true)::int = owner_user_id);
  END IF;
END $$;
