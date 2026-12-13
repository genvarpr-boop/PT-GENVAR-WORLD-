-- PT GENVAR WORLD — MEGA DIGITAL ECOSYSTEM MIGRATION
-- 7 unified tables for 20+ modules, notifications, cloud drive, 3D space, global appearance & 3D dashboard widgets

CREATE TABLE IF NOT EXISTS mega_module_configs (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  category_group TEXT NOT NULL DEFAULT 'Layanan & Digital',
  icon_key TEXT NOT NULL DEFAULT 'sparkles',
  custom_icon_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  primary_color TEXT NOT NULL DEFAULT '#1D4ED8',
  accent_color TEXT NOT NULL DEFAULT '#059669',
  sort_order INTEGER NOT NULL DEFAULT 10,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  is_core_permanent BOOLEAN NOT NULL DEFAULT TRUE,
  parent_slug TEXT NOT NULL DEFAULT '',
  allowed_roles_json JSONB NOT NULL DEFAULT '["super_admin","admin_genvar_world","admin_gjtv","admin_modul","moderator","editor","mitra","user"]'::jsonb,
  subcategories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  extra_pages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  settings_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mega_module_records (
  id SERIAL PRIMARY KEY,
  module_slug TEXT NOT NULL,
  record_kind TEXT NOT NULL DEFAULT 'catalog',
  category TEXT NOT NULL DEFAULT 'Umum',
  subcategory TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  amount_value DOUBLE PRECISION NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'IDR',
  location_label TEXT NOT NULL DEFAULT '',
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  media_url TEXT NOT NULL DEFAULT '',
  video_url TEXT NOT NULL DEFAULT '',
  external_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  is_private BOOLEAN NOT NULL DEFAULT FALSE,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  owner_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mega_records_module_kind ON mega_module_records (module_slug, record_kind);
CREATE INDEX IF NOT EXISTS idx_mega_records_owner_priv ON mega_module_records (owner_user_id, is_private);

CREATE TABLE IF NOT EXISTS mega_notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'announcement',
  module_slug TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  action_url TEXT NOT NULL DEFAULT '',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mega_notifications_user ON mega_notifications (user_id, is_read);

CREATE TABLE IF NOT EXISTS mega_cloud_files (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  folder_name TEXT NOT NULL DEFAULT 'My Drive',
  file_name TEXT NOT NULL,
  file_kind TEXT NOT NULL DEFAULT 'document',
  mime_type TEXT NOT NULL DEFAULT 'application/octet-stream',
  size_bytes INTEGER NOT NULL DEFAULT 0,
  data_or_url TEXT NOT NULL,
  is_private BOOLEAN NOT NULL DEFAULT TRUE,
  tags TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mega_cloud_user_folder ON mega_cloud_files (user_id, folder_name);

CREATE TABLE IF NOT EXISTS mega_space_scenes (
  id SERIAL PRIMARY KEY,
  scene_kind TEXT NOT NULL DEFAULT 'avatar',
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  room_slug TEXT NOT NULL DEFAULT 'plaza_utama',
  label TEXT NOT NULL,
  pos_x DOUBLE PRECISION NOT NULL DEFAULT 0,
  pos_y DOUBLE PRECISION NOT NULL DEFAULT 0,
  pos_z DOUBLE PRECISION NOT NULL DEFAULT 0,
  color_hex TEXT NOT NULL DEFAULT '#2563EB',
  message TEXT NOT NULL DEFAULT '',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mega_global_appearance (
  id SERIAL PRIMARY KEY,
  config_key TEXT NOT NULL UNIQUE DEFAULT 'default',
  brand_name TEXT NOT NULL DEFAULT 'PT GENVAR WORLD',
  slogan TEXT NOT NULL DEFAULT 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
  parent_company TEXT NOT NULL DEFAULT 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
  company_email TEXT NOT NULL DEFAULT 'genvarpr@gmail.com',
  company_website TEXT NOT NULL DEFAULT 'https://genvarworld.com',
  company_address TEXT NOT NULL DEFAULT 'Jakarta, Indonesia — Global Digital Headquarters',
  logo_url TEXT NOT NULL DEFAULT '',
  background_url TEXT NOT NULL DEFAULT '',
  hero_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/gjtv_studio_hero_1794926039434.jpg',
  theme_mode TEXT NOT NULL DEFAULT 'dark_navy',
  royal_blue_color TEXT NOT NULL DEFAULT '#1D4ED8',
  electric_blue_color TEXT NOT NULL DEFAULT '#2563EB',
  emerald_green_color TEXT NOT NULL DEFAULT '#059669',
  silver_color TEXT NOT NULL DEFAULT '#E2E8F0',
  font_family TEXT NOT NULL DEFAULT 'Plus Jakarta Sans',
  layout_mode TEXT NOT NULL DEFAULT 'sidebar_classic',
  custom_menu_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_pages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mega_widget_preferences (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  widgets_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON
  mega_module_configs,
  mega_module_records,
  mega_notifications,
  mega_cloud_files,
  mega_space_scenes,
  mega_global_appearance,
  mega_widget_preferences
TO ai_studio_app_user;

GRANT USAGE, SELECT ON SEQUENCE
  mega_module_configs_id_seq,
  mega_module_records_id_seq,
  mega_notifications_id_seq,
  mega_cloud_files_id_seq,
  mega_space_scenes_id_seq,
  mega_global_appearance_id_seq,
  mega_widget_preferences_id_seq
TO ai_studio_app_user;
