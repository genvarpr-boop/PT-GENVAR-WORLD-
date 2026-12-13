-- PT GENVAR WORLD — GJ STUDIO ULTIMATE CREATIVE & PRINT PRO (015)
-- 3 PostgreSQL tables + Row Level Security (RLS) + ai_studio_app_user DML Grants

CREATE TABLE IF NOT EXISTS gj_studio_templates (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Corporate',
  studio_mode TEXT NOT NULL DEFAULT 'logo',
  sub_format TEXT NOT NULL DEFAULT 'Logo Perusahaan',
  width_px INTEGER NOT NULL DEFAULT 1200,
  height_px INTEGER NOT NULL DEFAULT 800,
  paper_format TEXT NOT NULL DEFAULT 'A4',
  design_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  thumbnail_svg TEXT NOT NULL DEFAULT '',
  is_system_free BOOLEAN NOT NULL DEFAULT TRUE,
  owner_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_gj_tpl_cat ON gj_studio_templates (category, studio_mode);

CREATE TABLE IF NOT EXISTS gj_studio_projects (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  studio_mode TEXT NOT NULL DEFAULT 'logo',
  category TEXT NOT NULL DEFAULT 'Logo Perusahaan',
  sub_format TEXT NOT NULL DEFAULT '',
  width_px INTEGER NOT NULL DEFAULT 1200,
  height_px INTEGER NOT NULL DEFAULT 800,
  paper_format TEXT NOT NULL DEFAULT 'A4',
  color_space TEXT NOT NULL DEFAULT 'RGB',
  dpi INTEGER NOT NULL DEFAULT 300,
  design_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  preview_data_url TEXT NOT NULL DEFAULT '',
  is_draft BOOLEAN NOT NULL DEFAULT TRUE,
  version_number INTEGER NOT NULL DEFAULT 1,
  autosaved_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_gj_proj_user ON gj_studio_projects (user_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS gj_studio_render_jobs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  project_id INTEGER REFERENCES gj_studio_projects(id) ON DELETE SET NULL,
  job_code TEXT NOT NULL UNIQUE,
  job_type TEXT NOT NULL DEFAULT 'pdf_render',
  input_spec TEXT NOT NULL DEFAULT '',
  output_format TEXT NOT NULL DEFAULT 'PDF',
  output_width INTEGER NOT NULL DEFAULT 0,
  output_height INTEGER NOT NULL DEFAULT 0,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'completed',
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_gj_jobs_user ON gj_studio_render_jobs (user_id, created_at DESC);

ALTER TABLE gj_studio_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE gj_studio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE gj_studio_render_jobs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS gj_tpl_public_read ON gj_studio_templates;
CREATE POLICY gj_tpl_public_read ON gj_studio_templates FOR SELECT USING (
  is_public = TRUE OR owner_user_id::text = current_setting('app.current_user_id', true)
);

DROP POLICY IF EXISTS gj_tpl_owner_rw ON gj_studio_templates;
CREATE POLICY gj_tpl_owner_rw ON gj_studio_templates FOR ALL
  USING (owner_user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (owner_user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS gj_proj_user_rw ON gj_studio_projects;
CREATE POLICY gj_proj_user_rw ON gj_studio_projects FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DROP POLICY IF EXISTS gj_jobs_user_rw ON gj_studio_render_jobs;
CREATE POLICY gj_jobs_user_rw ON gj_studio_render_jobs FOR ALL
  USING (user_id::text = current_setting('app.current_user_id', true))
  WITH CHECK (user_id::text = current_setting('app.current_user_id', true));

DO $$
DECLARE
  t TEXT;
  tbls TEXT[] := ARRAY[
    'gj_studio_templates',
    'gj_studio_projects',
    'gj_studio_render_jobs'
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
