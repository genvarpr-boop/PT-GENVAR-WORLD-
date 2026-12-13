-- GENVAR WILDLIFE & NATURE WORLD (GWN) — PT GENVAR WORLD
-- Permanent global wildlife, paleontology, conservation, and nature tourism schema

CREATE TABLE IF NOT EXISTS gwn_geological_periods (
  id SERIAL PRIMARY KEY,
  period_code TEXT NOT NULL UNIQUE,
  era_name TEXT NOT NULL,
  period_name TEXT NOT NULL,
  approx_start_mya DOUBLE PRECISION DEFAULT 0 NOT NULL,
  approx_end_mya DOUBLE PRECISION DEFAULT 0 NOT NULL,
  year_range_label TEXT DEFAULT '' NOT NULL,
  earth_condition TEXT DEFAULT '' NOT NULL,
  summary TEXT DEFAULT '' NOT NULL,
  living_fauna_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  fossil_findings_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  reconstruction_notes TEXT DEFAULT '' NOT NULL,
  photo_url TEXT DEFAULT '' NOT NULL,
  scientific_source TEXT DEFAULT 'Paleobiology Database / ICS Stratigraphic Chart' NOT NULL,
  sort_order INTEGER DEFAULT 10 NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS gwn_animal_species (
  id SERIAL PRIMARY KEY,
  species_uid TEXT NOT NULL UNIQUE,
  local_name TEXT NOT NULL,
  international_name TEXT NOT NULL,
  scientific_name TEXT NOT NULL,
  category TEXT DEFAULT 'mammals' NOT NULL,
  existence_status TEXT DEFAULT 'extant' NOT NULL,
  kingdom TEXT DEFAULT 'Animalia' NOT NULL,
  phylum TEXT DEFAULT 'Chordata' NOT NULL,
  tax_class TEXT DEFAULT '' NOT NULL,
  tax_order TEXT DEFAULT '' NOT NULL,
  family TEXT DEFAULT '' NOT NULL,
  habitat TEXT DEFAULT '' NOT NULL,
  origin_region TEXT DEFAULT '' NOT NULL,
  distribution TEXT DEFAULT '' NOT NULL,
  diet TEXT DEFAULT '' NOT NULL,
  weight_info TEXT DEFAULT '' NOT NULL,
  size_info TEXT DEFAULT '' NOT NULL,
  lifespan_info TEXT DEFAULT '' NOT NULL,
  behavior TEXT DEFAULT '' NOT NULL,
  reproduction TEXT DEFAULT '' NOT NULL,
  evolution_history TEXT DEFAULT '' NOT NULL,
  conservation_status TEXT DEFAULT 'NE' NOT NULL,
  extinction_threats TEXT DEFAULT '' NOT NULL,
  geological_period_code TEXT DEFAULT 'holocene' NOT NULL,
  photo_url TEXT DEFAULT '' NOT NULL,
  video_url TEXT DEFAULT '' NOT NULL,
  scientific_source TEXT DEFAULT 'IUCN Red List / GBIF' NOT NULL,
  data_origin TEXT DEFAULT 'verified_scientific' NOT NULL,
  verification_status TEXT DEFAULT 'verified' NOT NULL,
  is_sensitive_location BOOLEAN DEFAULT false NOT NULL,
  is_featured BOOLEAN DEFAULT false NOT NULL,
  created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gwn_species_category ON gwn_animal_species(category);
CREATE INDEX IF NOT EXISTS idx_gwn_species_status ON gwn_animal_species(conservation_status);

CREATE TABLE IF NOT EXISTS gwn_conservation_facilities (
  id SERIAL PRIMARY KEY,
  facility_uid TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'zoo' NOT NULL,
  country TEXT DEFAULT 'Indonesia' NOT NULL,
  city TEXT DEFAULT '' NOT NULL,
  address TEXT DEFAULT '' NOT NULL,
  latitude DOUBLE PRECISION DEFAULT 0 NOT NULL,
  longitude DOUBLE PRECISION DEFAULT 0 NOT NULL,
  operating_hours TEXT DEFAULT '' NOT NULL,
  ticket_info TEXT DEFAULT 'Periksa situs resmi pengelola' NOT NULL,
  gallery_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  video_url TEXT DEFAULT '' NOT NULL,
  featured_species_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  facilities_list_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  visitor_info TEXT DEFAULT '' NOT NULL,
  visit_rules TEXT DEFAULT '' NOT NULL,
  official_contact TEXT DEFAULT '' NOT NULL,
  official_website TEXT DEFAULT '' NOT NULL,
  conservation_program TEXT DEFAULT '' NOT NULL,
  partner_status TEXT DEFAULT 'public_directory' NOT NULL,
  verification_status TEXT DEFAULT 'verified' NOT NULL,
  created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gwn_facilities_country ON gwn_conservation_facilities(country);

CREATE TABLE IF NOT EXISTS gwn_animal_individuals (
  id SERIAL PRIMARY KEY,
  animal_uid TEXT NOT NULL UNIQUE,
  species_id INTEGER REFERENCES gwn_animal_species(id) ON DELETE CASCADE NOT NULL,
  facility_id INTEGER REFERENCES gwn_conservation_facilities(id) ON DELETE CASCADE NOT NULL,
  qr_payload TEXT NOT NULL,
  photo_url TEXT DEFAULT '' NOT NULL,
  given_name TEXT NOT NULL,
  scientific_name TEXT NOT NULL,
  sex TEXT DEFAULT 'unknown' NOT NULL,
  birth_or_age_estimate TEXT DEFAULT '' NOT NULL,
  birth_place TEXT DEFAULT '' NOT NULL,
  origin_note TEXT DEFAULT '' NOT NULL,
  care_location_public TEXT DEFAULT '' NOT NULL,
  conservation_status TEXT DEFAULT 'NE' NOT NULL,
  managing_institution TEXT NOT NULL,
  life_history_public TEXT DEFAULT '' NOT NULL,
  timeline_photos_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  development_video_url TEXT DEFAULT '' NOT NULL,
  keeper_access_note TEXT DEFAULT 'Terbatas untuk penjaga satwa terverifikasi' NOT NULL,
  transfer_history_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  is_sensitive_location BOOLEAN DEFAULT true NOT NULL,
  verification_status TEXT DEFAULT 'verified_by_partner' NOT NULL,
  verified_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS gwn_animal_health_care_records (
  id SERIAL PRIMARY KEY,
  individual_id INTEGER REFERENCES gwn_animal_individuals(id) ON DELETE CASCADE NOT NULL,
  record_type TEXT DEFAULT 'vet_exam' NOT NULL,
  recorded_date TEXT NOT NULL,
  summary TEXT NOT NULL,
  medical_notes TEXT DEFAULT '' NOT NULL,
  diet_plan TEXT DEFAULT '' NOT NULL,
  weight_kg DOUBLE PRECISION DEFAULT 0 NOT NULL,
  height_cm DOUBLE PRECISION DEFAULT 0 NOT NULL,
  vaccination_name TEXT DEFAULT '' NOT NULL,
  recorded_by_role TEXT DEFAULT 'veterinarian' NOT NULL,
  recorded_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS gwn_nature_destinations (
  id SERIAL PRIMARY KEY,
  dest_uid TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT DEFAULT 'mountain' NOT NULL,
  subcategory TEXT DEFAULT '' NOT NULL,
  country TEXT DEFAULT 'Indonesia' NOT NULL,
  region_location TEXT DEFAULT '' NOT NULL,
  latitude DOUBLE PRECISION DEFAULT 0 NOT NULL,
  longitude DOUBLE PRECISION DEFAULT 0 NOT NULL,
  elevation_meters INTEGER DEFAULT 0 NOT NULL,
  height_meters INTEGER DEFAULT 0 NOT NULL,
  length_km DOUBLE PRECISION DEFAULT 0 NOT NULL,
  hiking_routes_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  difficulty_level TEXT DEFAULT '' NOT NULL,
  duration_info TEXT DEFAULT '' NOT NULL,
  weather_notes TEXT DEFAULT '' NOT NULL,
  trail_condition TEXT DEFAULT '' NOT NULL,
  safety_info TEXT DEFAULT '' NOT NULL,
  access_info TEXT DEFAULT '' NOT NULL,
  ticket_info TEXT DEFAULT '' NOT NULL,
  operating_hours TEXT DEFAULT '' NOT NULL,
  facilities_json JSONB DEFAULT '[]'::jsonb NOT NULL,
  photo_url TEXT DEFAULT '' NOT NULL,
  video_url TEXT DEFAULT '' NOT NULL,
  scientific_source TEXT DEFAULT 'UNESCO / Kementerian LHK / Geospatial Registry' NOT NULL,
  partner_reservation_url TEXT DEFAULT '' NOT NULL,
  is_sensitive_habitat BOOLEAN DEFAULT false NOT NULL,
  verification_status TEXT DEFAULT 'verified' NOT NULL,
  created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_gwn_dest_category ON gwn_nature_destinations(category);

CREATE TABLE IF NOT EXISTS gwn_documentaries_and_media (
  id SERIAL PRIMARY KEY,
  doc_uid TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'wildlife' NOT NULL,
  summary TEXT DEFAULT '' NOT NULL,
  media_type TEXT DEFAULT 'video' NOT NULL,
  media_url TEXT DEFAULT '' NOT NULL,
  thumbnail_url TEXT DEFAULT '' NOT NULL,
  subtitle_langs_json JSONB DEFAULT '["id","en"]'::jsonb NOT NULL,
  quality_label TEXT DEFAULT 'HD 1080p' NOT NULL,
  license_info TEXT DEFAULT 'Official Educational Archive' NOT NULL,
  source_attribution TEXT DEFAULT '' NOT NULL,
  duration_label TEXT DEFAULT '08:00' NOT NULL,
  verification_status TEXT DEFAULT 'verified' NOT NULL,
  created_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS gwn_scientific_references (
  id SERIAL PRIMARY KEY,
  ref_code TEXT NOT NULL UNIQUE,
  organization_name TEXT NOT NULL,
  domain_scope TEXT NOT NULL,
  description TEXT DEFAULT '' NOT NULL,
  official_url TEXT NOT NULL,
  api_status TEXT DEFAULT 'reference_linked' NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS gwn_user_favorites_and_plans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  item_kind TEXT DEFAULT 'species' NOT NULL,
  item_uid TEXT NOT NULL,
  item_title TEXT NOT NULL,
  notes TEXT DEFAULT '' NOT NULL,
  planned_date TEXT DEFAULT '' NOT NULL,
  rating INTEGER DEFAULT 0 NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS gwn_role_assignments (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  gwn_role TEXT DEFAULT 'visitor' NOT NULL,
  institution_name TEXT DEFAULT '' NOT NULL,
  assigned_by_email TEXT DEFAULT '' NOT NULL,
  updated_at TIMESTAMP DEFAULT NOW() NOT NULL
);

CREATE TABLE IF NOT EXISTS gwn_audit_and_backups (
  id SERIAL PRIMARY KEY,
  action_type TEXT NOT NULL,
  target_table TEXT NOT NULL,
  target_uid TEXT DEFAULT '' NOT NULL,
  actor_email TEXT DEFAULT '' NOT NULL,
  summary TEXT DEFAULT '' NOT NULL,
  snapshot_meta_json JSONB DEFAULT '{}'::jsonb NOT NULL,
  created_at TIMESTAMP DEFAULT NOW() NOT NULL
);
