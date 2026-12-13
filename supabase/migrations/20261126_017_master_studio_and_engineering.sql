-- ==============================================================================
-- PT GENVAR WORLD — MASTER DESIGN STUDIO & GENVAR ENGINEERING WORLD + FUTURE TECH CENTERS
-- Migration: 20261126_017_master_studio_and_engineering.sql
-- ==============================================================================

-- 1. MASTER DESIGN STUDIO CONFIGS (Versioned Draft + Published)
CREATE TABLE IF NOT EXISTS master_studio_configs (
  id SERIAL PRIMARY KEY,
  version_number INTEGER NOT NULL DEFAULT 1,
  is_draft BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  studio_name TEXT NOT NULL DEFAULT 'GENVAR WORLD MASTER DESIGN STUDIO',
  logo_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  background_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  color_theme_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  welcome_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  page_sections_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  typography_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  button_icon_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  effects_3d_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  video_editor_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  studio_settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  author_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  author_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. MASTER STUDIO MEDIA LIBRARY (Folders: Foto, Video, Logo, Background, Banner, Slideshow, Desain, Lainnya)
CREATE TABLE IF NOT EXISTS master_studio_media (
  id SERIAL PRIMARY KEY,
  folder TEXT NOT NULL DEFAULT 'Foto',
  media_kind TEXT NOT NULL DEFAULT 'image',
  title TEXT NOT NULL,
  file_name TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT 'image/png',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  media_url TEXT NOT NULL,
  tags TEXT NOT NULL DEFAULT '',
  is_in_use BOOLEAN NOT NULL DEFAULT FALSE,
  used_in_slots_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  owner_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. MASTER STUDIO SLIDESHOWS
CREATE TABLE IF NOT EXISTS master_studio_slideshows (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  target_slot TEXT NOT NULL DEFAULT 'homepage',
  slides_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  audio_url TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_template BOOLEAN NOT NULL DEFAULT FALSE,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. GENVAR ENGINEERING PROJECTS (Core + Lifecycle 7 Stages)
CREATE TABLE IF NOT EXISTS genvar_engineering_projects (
  id SERIAL PRIMARY KEY,
  project_code TEXT NOT NULL UNIQUE,
  center_slug TEXT NOT NULL DEFAULT 'engineering_world',
  category TEXT NOT NULL DEFAULT 'Engineering',
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  lifecycle_stage TEXT NOT NULL DEFAULT 'IDEA',
  is_simulation_only BOOLEAN NOT NULL DEFAULT TRUE,
  safety_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
  design_specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  bom_materials_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  energy_analysis_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  cost_estimate_idr DOUBLE PRECISION NOT NULL DEFAULT 0,
  prototype_notes TEXT NOT NULL DEFAULT '',
  testing_notes TEXT NOT NULL DEFAULT '',
  professional_review_notes TEXT NOT NULL DEFAULT '',
  stage_history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  owner_email TEXT NOT NULL DEFAULT '',
  owner_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD',
  visibility TEXT NOT NULL DEFAULT 'public',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. GENVAR VEHICLE DESIGNS (Mobil, Motor, Bus, Kereta, Pesawat, Kapal)
CREATE TABLE IF NOT EXISTS genvar_vehicle_designs (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  vehicle_group TEXT NOT NULL,
  sub_type TEXT NOT NULL DEFAULT 'EV',
  name TEXT NOT NULL,
  powertrain TEXT NOT NULL DEFAULT 'Electric Motor',
  battery_kwh DOUBLE PRECISION NOT NULL DEFAULT 60,
  motor_kw DOUBLE PRECISION NOT NULL DEFAULT 150,
  range_km DOUBLE PRECISION NOT NULL DEFAULT 420,
  top_speed_kmh DOUBLE PRECISION NOT NULL DEFAULT 180,
  payload_kg DOUBLE PRECISION NOT NULL DEFAULT 500,
  mass_kg DOUBLE PRECISION NOT NULL DEFAULT 1650,
  drag_coeff DOUBLE PRECISION NOT NULL DEFAULT 0.26,
  zero_emission_capable BOOLEAN NOT NULL DEFAULT TRUE,
  status_label TEXT NOT NULL DEFAULT 'Digital Concept / Simulation',
  specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  model_preset TEXT NOT NULL DEFAULT 'car',
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. GENVAR MACHINE CATALOG (14 Kategori Mesin Industri & Produksi)
CREATE TABLE IF NOT EXISTS genvar_machine_catalog (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  function_summary TEXT NOT NULL DEFAULT '',
  primary_materials TEXT NOT NULL DEFAULT '',
  power_kw DOUBLE PRECISION NOT NULL DEFAULT 5.5,
  est_cost_idr DOUBLE PRECISION NOT NULL DEFAULT 45000000,
  maintenance_interval TEXT NOT NULL DEFAULT 'Setiap 500 jam operasi',
  safety_standard TEXT NOT NULL DEFAULT 'ISO 12100 / Guarded Interlock',
  components_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  model_preset TEXT NOT NULL DEFAULT 'factory_machine',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. GENVAR ELECTRONICS DESIGNS (Smartphone, Computer, Home Electronics, Components)
CREATE TABLE IF NOT EXISTS genvar_electronics_designs (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  architecture TEXT NOT NULL DEFAULT '',
  voltage_v DOUBLE PRECISION NOT NULL DEFAULT 5,
  power_watt DOUBLE PRECISION NOT NULL DEFAULT 15,
  pcb_layers INTEGER NOT NULL DEFAULT 4,
  components_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. GENVAR ROBOTICS PROJECTS (10 Kategori Robot + Kinematika 3D)
CREATE TABLE IF NOT EXISTS genvar_robotics_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  dof_count INTEGER NOT NULL DEFAULT 6,
  actuator_type TEXT NOT NULL DEFAULT 'Brushless Servo',
  sensors_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  controller_stack TEXT NOT NULL DEFAULT 'ROS2 / Embedded RTOS',
  payload_kg DOUBLE PRECISION NOT NULL DEFAULT 8,
  battery_wh DOUBLE PRECISION NOT NULL DEFAULT 480,
  status_label TEXT NOT NULL DEFAULT 'Digital Kinematic Simulation',
  programming_notes TEXT NOT NULL DEFAULT '',
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. GENVAR MATERIAL CATALOG (Logam, Polimer, Komposit, Baterai, Ramah Lingkungan)
CREATE TABLE IF NOT EXISTS genvar_material_catalog (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  material_group TEXT NOT NULL,
  name TEXT NOT NULL,
  density_g_cm3 DOUBLE PRECISION NOT NULL DEFAULT 2.7,
  tensile_mpa DOUBLE PRECISION NOT NULL DEFAULT 310,
  max_temp_c DOUBLE PRECISION NOT NULL DEFAULT 250,
  thermal_conductivity DOUBLE PRECISION NOT NULL DEFAULT 160,
  est_cost_idr_kg DOUBLE PRECISION NOT NULL DEFAULT 85000,
  sustainability_note TEXT NOT NULL DEFAULT '',
  applications TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. GENVAR SIMULATIONS (Educational Digital Engineering Simulations)
CREATE TABLE IF NOT EXISTS genvar_simulations (
  id SERIAL PRIMARY KEY,
  sim_code TEXT NOT NULL UNIQUE,
  sim_type TEXT NOT NULL,
  title TEXT NOT NULL,
  inputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  outputs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  assumptions TEXT NOT NULL DEFAULT 'Educational digital simulation model under idealized boundary assumptions.',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  user_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. GENVAR INVENTIONS (Invention Lab + Experiments + Notes)
CREATE TABLE IF NOT EXISTS genvar_inventions (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  inventor_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD Lab',
  concept_summary TEXT NOT NULL DEFAULT '',
  working_principle TEXT NOT NULL DEFAULT '',
  lifecycle_stage TEXT NOT NULL DEFAULT 'IDEA',
  experiment_logs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  likes_count INTEGER NOT NULL DEFAULT 0,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. GENVAR ENGINEERING COURSES & QUIZ-GRADED CERTIFICATES
CREATE TABLE IF NOT EXISTS genvar_engineering_courses (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  field_name TEXT NOT NULL,
  title TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'Intermediate',
  duration_min INTEGER NOT NULL DEFAULT 45,
  summary TEXT NOT NULL DEFAULT '',
  modules_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  passing_score INTEGER NOT NULL DEFAULT 70,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_course_certificates (
  id SERIAL PRIMARY KEY,
  certificate_code TEXT NOT NULL UNIQUE,
  course_id INTEGER REFERENCES genvar_engineering_courses(id) ON DELETE CASCADE NOT NULL,
  course_title TEXT NOT NULL,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE NOT NULL,
  recipient_name TEXT NOT NULL,
  quiz_score INTEGER NOT NULL,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. PROJECT COLLABORATORS
CREATE TABLE IF NOT EXISTS genvar_project_collaborators (
  id SERIAL PRIMARY KEY,
  project_id INTEGER REFERENCES genvar_engineering_projects(id) ON DELETE CASCADE NOT NULL,
  collaborator_email TEXT NOT NULL,
  collaborator_name TEXT NOT NULL DEFAULT '',
  role_title TEXT NOT NULL DEFAULT 'Engineer Contributor',
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. GENVAR ENGINEERING MARKETPLACE (Verified Components & Kits Catalog)
CREATE TABLE IF NOT EXISTS genvar_engineering_marketplace (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  name TEXT NOT NULL,
  manufacturer TEXT NOT NULL DEFAULT 'Verified OEM Partner',
  specs_summary TEXT NOT NULL DEFAULT '',
  price_idr DOUBLE PRECISION NOT NULL DEFAULT 0,
  stock_status TEXT NOT NULL DEFAULT 'Available via Catalog Inquiry',
  official_url TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. 5 LARGE FUTURE TECHNOLOGY CENTERS TABLES
CREATE TABLE IF NOT EXISTS genvar_spacecraft_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  craft_type TEXT NOT NULL DEFAULT 'Civilian Launch Vehicle',
  name TEXT NOT NULL,
  mission_profile TEXT NOT NULL DEFAULT 'Earth Observation / Orbital Research',
  propulsion_type TEXT NOT NULL DEFAULT 'LOX / Methane Civilian Stage',
  payload_leo_kg DOUBLE PRECISION NOT NULL DEFAULT 1500,
  delta_v_ms DOUBLE PRECISION NOT NULL DEFAULT 9300,
  lifecycle_stage TEXT NOT NULL DEFAULT 'DESIGN',
  safety_compliance TEXT NOT NULL DEFAULT 'Civilian / Peaceful Space Exploration Only',
  specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_satellite_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  orbit_regime TEXT NOT NULL DEFAULT 'LEO 550 km',
  name TEXT NOT NULL,
  purpose TEXT NOT NULL DEFAULT 'Climate, Disaster Monitoring & Communications',
  mass_kg DOUBLE PRECISION NOT NULL DEFAULT 120,
  solar_power_w DOUBLE PRECISION NOT NULL DEFAULT 320,
  orbital_velocity_kms DOUBLE PRECISION NOT NULL DEFAULT 7.59,
  specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_energy_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  energy_source TEXT NOT NULL DEFAULT 'Solar PV + BESS',
  name TEXT NOT NULL,
  capacity_kw DOUBLE PRECISION NOT NULL DEFAULT 250,
  storage_kwh DOUBLE PRECISION NOT NULL DEFAULT 500,
  efficiency_pct DOUBLE PRECISION NOT NULL DEFAULT 21.5,
  est_co2_saved_tons_yr DOUBLE PRECISION NOT NULL DEFAULT 180,
  lifecycle_stage TEXT NOT NULL DEFAULT 'SIMULATION',
  safety_notes TEXT NOT NULL DEFAULT 'Grid interconnection requires licensed electrical engineer & PLN SLO review.',
  specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_smart_city_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  domain_focus TEXT NOT NULL DEFAULT 'Smart Mobility & Grid',
  name TEXT NOT NULL,
  district_area_km2 DOUBLE PRECISION NOT NULL DEFAULT 12,
  target_population INTEGER NOT NULL DEFAULT 85000,
  est_power_mw DOUBLE PRECISION NOT NULL DEFAULT 42,
  est_water_m3_day DOUBLE PRECISION NOT NULL DEFAULT 14500,
  lifecycle_stage TEXT NOT NULL DEFAULT 'SIMULATION',
  specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_medical_technology_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  device_category TEXT NOT NULL DEFAULT 'Patient Monitoring Concept',
  name TEXT NOT NULL,
  intended_use TEXT NOT NULL DEFAULT 'Educational biomedical instrumentation concept (Non-Diagnostic)',
  power_spec TEXT NOT NULL DEFAULT '5V DC Isolated Medical Grade',
  regulatory_note TEXT NOT NULL DEFAULT 'Concept only — NOT medically certified; requires clinical trials & Kemenkes/FDA approval.',
  lifecycle_stage TEXT NOT NULL DEFAULT 'DESIGN',
  specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_agri_machinery_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  machine_type TEXT NOT NULL DEFAULT 'Smart Tractor / Harvester',
  name TEXT NOT NULL,
  field_capacity_ha_hr DOUBLE PRECISION NOT NULL DEFAULT 1.8,
  powertrain TEXT NOT NULL DEFAULT 'Hybrid Diesel-Electric / Solar Sensor',
  working_width_m DOUBLE PRECISION NOT NULL DEFAULT 2.4,
  lifecycle_stage TEXT NOT NULL DEFAULT 'SIMULATION',
  specs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_future_technology_projects (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  center_key TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  lifecycle_stage TEXT NOT NULL DEFAULT 'IDEA',
  status_badge TEXT NOT NULL DEFAULT 'Concept / Digital Simulation',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 16. 3D ENGINEERING ASSETS, DOCUMENTS & GLOBAL COLLABORATIONS
CREATE TABLE IF NOT EXISTS genvar_engineering_assets (
  id SERIAL PRIMARY KEY,
  asset_code TEXT NOT NULL UNIQUE,
  center_slug TEXT NOT NULL DEFAULT '3d_design_studio',
  title TEXT NOT NULL,
  model_preset TEXT NOT NULL DEFAULT 'car',
  parts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  material_config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  thumbnail_data TEXT NOT NULL DEFAULT '',
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  owner_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_engineering_documents (
  id SERIAL PRIMARY KEY,
  doc_code TEXT NOT NULL UNIQUE,
  center_slug TEXT NOT NULL DEFAULT 'engineering_world',
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL DEFAULT 'Engineering Spec',
  content_md TEXT NOT NULL DEFAULT '',
  safety_disclaimer TEXT NOT NULL DEFAULT 'Conceptual / educational documentation. Professional PE review required prior to physical manufacturing.',
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genvar_engineering_collaborations (
  id SERIAL PRIMARY KEY,
  topic_title TEXT NOT NULL,
  center_slug TEXT NOT NULL DEFAULT 'engineering_world',
  collab_type TEXT NOT NULL DEFAULT 'Open Research Call',
  description TEXT NOT NULL DEFAULT '',
  needed_skills TEXT NOT NULL DEFAULT '',
  organizer_name TEXT NOT NULL DEFAULT '',
  organizer_email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable PostgreSQL Row Level Security across all new tables
DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'master_studio_configs',
    'master_studio_media',
    'master_studio_slideshows',
    'genvar_engineering_projects',
    'genvar_vehicle_designs',
    'genvar_machine_catalog',
    'genvar_electronics_designs',
    'genvar_robotics_projects',
    'genvar_material_catalog',
    'genvar_simulations',
    'genvar_inventions',
    'genvar_engineering_courses',
    'genvar_course_certificates',
    'genvar_project_collaborators',
    'genvar_engineering_marketplace',
    'genvar_spacecraft_projects',
    'genvar_satellite_projects',
    'genvar_energy_projects',
    'genvar_smart_city_projects',
    'genvar_medical_technology_projects',
    'genvar_agri_machinery_projects',
    'genvar_future_technology_projects',
    'genvar_engineering_assets',
    'genvar_engineering_documents',
    'genvar_engineering_collaborations'
  ];
BEGIN
  FOREACH t IN ARRAY tbls LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I', 'allow_app_all_' || t, t);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO PUBLIC USING (true) WITH CHECK (true)',
      'allow_app_all_' || t,
      t
    );
  END LOOP;
END $$;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ai_studio_app_user;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ai_studio_app_user;
  END IF;
END $$;
