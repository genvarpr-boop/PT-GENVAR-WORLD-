-- GENVAR FUTURE & SUCCESS CENTER (PT GENVAR WORLD)
-- Idempotent migration creating 14 tables + grants for ai_studio_app_user

CREATE TABLE IF NOT EXISTS public.future_settings (
  id SERIAL PRIMARY KEY,
  module_key TEXT NOT NULL UNIQUE DEFAULT 'genvar_future',
  brand_name TEXT NOT NULL DEFAULT 'GENVAR FUTURE & SUCCESS CENTER',
  slogan TEXT NOT NULL DEFAULT 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.',
  parent_company TEXT NOT NULL DEFAULT 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
  primary_color TEXT NOT NULL DEFAULT '#1D4ED8',
  electric_blue_color TEXT NOT NULL DEFAULT '#2563EB',
  emerald_color TEXT NOT NULL DEFAULT '#059669',
  theme_preset TEXT NOT NULL DEFAULT 'royal_navy_future',
  custom_categories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_menus_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_charts_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_custom_modules (
  id SERIAL PRIMARY KEY,
  module_slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  subtitle TEXT NOT NULL DEFAULT '',
  icon_name TEXT NOT NULL DEFAULT 'sparkles',
  image_url TEXT NOT NULL DEFAULT '',
  primary_color TEXT NOT NULL DEFAULT '#1D4ED8',
  theme_style TEXT NOT NULL DEFAULT 'glass_navy',
  sort_order INTEGER NOT NULL DEFAULT 10,
  role_access TEXT NOT NULL DEFAULT 'all',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  pages_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_dreams (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Future',
  photo_url TEXT NOT NULL DEFAULT '',
  target_milestone TEXT NOT NULL DEFAULT '',
  deadline_date TEXT NOT NULL DEFAULT '',
  progress_percent INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  journey_notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_plans (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'Life',
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  target_date TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'medium',
  status TEXT NOT NULL DEFAULT 'planned',
  milestones_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_business_items (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  entry_kind TEXT NOT NULL DEFAULT 'business_plan',
  title TEXT NOT NULL,
  industry TEXT NOT NULL DEFAULT 'Umum',
  capital_idr INTEGER NOT NULL DEFAULT 0,
  revenue_idr INTEGER NOT NULL DEFAULT 0,
  expense_idr INTEGER NOT NULL DEFAULT 0,
  sales_target_idr INTEGER NOT NULL DEFAULT 0,
  marketing_strategy TEXT NOT NULL DEFAULT '',
  customer_notes TEXT NOT NULL DEFAULT '',
  products_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  growth_notes TEXT NOT NULL DEFAULT '',
  is_template BOOLEAN NOT NULL DEFAULT FALSE,
  record_month TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_financial_records (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  record_type TEXT NOT NULL DEFAULT 'income',
  category TEXT NOT NULL DEFAULT 'Operasional',
  title TEXT NOT NULL,
  amount_idr INTEGER NOT NULL DEFAULT 0,
  record_date TEXT NOT NULL DEFAULT '',
  due_date TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  is_settled BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_knowledge_items (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  media_type TEXT NOT NULL DEFAULT 'article',
  image_url TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  author_name TEXT NOT NULL DEFAULT 'Redaksi PT GENVAR WORLD',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_calendar_events (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_category TEXT NOT NULL DEFAULT 'activity',
  event_date TEXT NOT NULL,
  event_time TEXT NOT NULL DEFAULT '09:00',
  timezone TEXT NOT NULL DEFAULT 'Asia/Jakarta',
  reminder_minutes_before INTEGER NOT NULL DEFAULT 30,
  notes TEXT NOT NULL DEFAULT '',
  is_done BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_productivity_entries (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL DEFAULT 'todo',
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  priority TEXT NOT NULL DEFAULT 'medium',
  due_date TEXT NOT NULL DEFAULT '',
  is_completed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_skills_progress (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  track_slug TEXT NOT NULL,
  completed_lessons_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  quiz_score INTEGER NOT NULL DEFAULT 0,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  certificate_code TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_collection_boxes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Ide',
  description TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT '#1D4ED8',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_collection_items (
  id SERIAL PRIMARY KEY,
  box_id INTEGER NOT NULL REFERENCES public.future_collection_boxes(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Ide',
  content TEXT NOT NULL DEFAULT '',
  image_url TEXT NOT NULL DEFAULT '',
  document_url TEXT NOT NULL DEFAULT '',
  document_name TEXT NOT NULL DEFAULT '',
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_calculators (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Custom',
  description TEXT NOT NULL DEFAULT '',
  inputs_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  formula_expr TEXT NOT NULL,
  result_unit TEXT NOT NULL DEFAULT 'IDR',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.future_documents (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  doc_type TEXT NOT NULL DEFAULT 'Rencana sukses',
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  ai_draft TEXT NOT NULL DEFAULT '',
  share_token TEXT NOT NULL DEFAULT '',
  is_public_shared BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON
      public.future_settings,
      public.future_custom_modules,
      public.future_dreams,
      public.future_plans,
      public.future_business_items,
      public.future_financial_records,
      public.future_knowledge_items,
      public.future_calendar_events,
      public.future_productivity_entries,
      public.future_skills_progress,
      public.future_collection_boxes,
      public.future_collection_items,
      public.future_calculators,
      public.future_documents
    TO ai_studio_app_user;

    GRANT USAGE, SELECT ON
      public.future_settings_id_seq,
      public.future_custom_modules_id_seq,
      public.future_dreams_id_seq,
      public.future_plans_id_seq,
      public.future_business_items_id_seq,
      public.future_financial_records_id_seq,
      public.future_knowledge_items_id_seq,
      public.future_calendar_events_id_seq,
      public.future_productivity_entries_id_seq,
      public.future_skills_progress_id_seq,
      public.future_collection_boxes_id_seq,
      public.future_collection_items_id_seq,
      public.future_calculators_id_seq,
      public.future_documents_id_seq
    TO ai_studio_app_user;
  END IF;
END $$;
