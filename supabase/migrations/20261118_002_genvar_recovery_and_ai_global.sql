-- =============================================================================
-- PT GENVAR WORLD — GENVAR RECOVERY & GENVAR AI GLOBAL
-- Idempotent PostgreSQL / Supabase Migration + Row Level Security (RLS)
-- Project Ref: zdhhhbfgmsjjkxrmyhme (Southeast Asia / Singapore)
-- Safe to re-run multiple times without deleting existing tables or data.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.recovery_accounts (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  preferred_language TEXT NOT NULL DEFAULT 'id',
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_settings (
  id SERIAL PRIMARY KEY,
  brand_name TEXT NOT NULL DEFAULT 'GENVAR RECOVERY',
  hero_headline TEXT NOT NULL DEFAULT 'YOUR DIGITAL LIFE, RESTORED.',
  hero_subtitle TEXT NOT NULL DEFAULT 'Your Trusted Center for Account Recovery, Data Restoration & Digital Security.',
  hero_banner_url TEXT NOT NULL DEFAULT '/src/assets/images/genvar_recovery_hero_1795027385000.jpg',
  service_template_image_url TEXT NOT NULL DEFAULT '/src/assets/images/genvar_recovery_shield_1795027385279.jpg',
  custom_logo_url TEXT NOT NULL DEFAULT '',
  paid_services_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  support_email TEXT NOT NULL DEFAULT 'recovery@genvarworld.com',
  refund_policy TEXT NOT NULL DEFAULT 'Biaya konsultasi resmi hanya ditagihkan jika layanan berbayar diaktifkan dan pelanggan menyetujui invoice. Jika kasus dinyatakan Tidak dapat dipulihkan sebelum proses lanjutan berjalan, pengajuan refund diproses transparan sesuai verifikasi administrator.',
  security_notice TEXT NOT NULL DEFAULT 'GENVAR RECOVERY hanya membantu pemulihan melalui prosedur resmi penyedia dan persetujuan pemilik sah. Jangan pernah mengirimkan kata sandi aktif, kode OTP, atau recovery code rahasia Anda.',
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_services (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  official_procedure_notes TEXT NOT NULL DEFAULT '',
  template_image_url TEXT NOT NULL DEFAULT '',
  is_paid BOOLEAN NOT NULL DEFAULT FALSE,
  price_idr INTEGER NOT NULL DEFAULT 0,
  estimated_sla TEXT NOT NULL DEFAULT '1–3 Hari Kerja',
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_articles (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  steps_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  official_links_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  disclaimer TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 100,
  updated_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_tickets (
  id SERIAL PRIMARY KEY,
  ticket_number TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  service_id INTEGER REFERENCES public.recovery_services(id) ON DELETE SET NULL,
  category TEXT NOT NULL,
  subject TEXT NOT NULL,
  description_encrypted TEXT NOT NULL DEFAULT '',
  device_or_platform TEXT NOT NULL DEFAULT '',
  contact_email TEXT NOT NULL DEFAULT '',
  contact_phone_encrypted TEXT NOT NULL DEFAULT '',
  consent_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  evidence_meta_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'received',
  recovery_outcome_verified BOOLEAN NOT NULL DEFAULT FALSE,
  admin_notes TEXT NOT NULL DEFAULT '',
  assigned_admin_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_ticket_messages (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES public.recovery_tickets(id) ON DELETE CASCADE,
  sender_user_id INTEGER REFERENCES public.users(id) ON DELETE SET NULL,
  sender_role TEXT NOT NULL DEFAULT 'customer',
  sender_name TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  attachment_name TEXT NOT NULL DEFAULT '',
  attachment_mime TEXT NOT NULL DEFAULT '',
  attachment_data_url TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  ticket_id INTEGER REFERENCES public.recovery_tickets(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'info',
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.recovery_payments (
  id SERIAL PRIMARY KEY,
  ticket_id INTEGER NOT NULL REFERENCES public.recovery_tickets(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL UNIQUE,
  payment_ref TEXT NOT NULL,
  gateway_provider TEXT NOT NULL DEFAULT 'genvar_manual_qris_gateway',
  payment_method TEXT NOT NULL DEFAULT 'QRIS / Virtual Account',
  amount_idr INTEGER NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL DEFAULT 'pending',
  webhook_verified BOOLEAN NOT NULL DEFAULT FALSE,
  refund_reason TEXT NOT NULL DEFAULT '',
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_conversations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Percakapan Baru',
  preferred_language TEXT NOT NULL DEFAULT 'auto',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ai_messages (
  id SERIAL PRIMARY KEY,
  conversation_id INTEGER NOT NULL REFERENCES public.ai_conversations(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'auto',
  content TEXT NOT NULL,
  model_used TEXT NOT NULL DEFAULT 'gemini-4-hydrogen',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_recovery_tickets_user ON public.recovery_tickets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recovery_tickets_status ON public.recovery_tickets(status);
CREATE INDEX IF NOT EXISTS idx_recovery_messages_ticket ON public.recovery_ticket_messages(ticket_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_recovery_notifs_user ON public.recovery_notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_recovery_payments_user ON public.recovery_payments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_user ON public.ai_conversations(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_conv ON public.ai_messages(conversation_id, created_at ASC);

-- Enable Row Level Security on all 10 new tables
ALTER TABLE public.recovery_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recovery_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;

-- Ensure helper function recognizes recovery_admin as well
CREATE OR REPLACE FUNCTION public.is_genvar_recovery_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    public.is_genvar_admin()
    OR EXISTS (
      SELECT 1
      FROM public.users u
      WHERE (
        (public.genvar_jwt_sub() <> '' AND u.uid = public.genvar_jwt_sub())
        OR (public.genvar_jwt_email() <> '' AND LOWER(u.email) = LOWER(public.genvar_jwt_email()))
      )
      AND u.role IN ('super_admin', 'admin_gjtv', 'recovery_admin')
    );
$$;

-- Credentials table: NEVER accessible via PostgREST client roles
DROP POLICY IF EXISTS recovery_accounts_deny_client ON public.recovery_accounts;
CREATE POLICY recovery_accounts_deny_client ON public.recovery_accounts
  FOR ALL USING (FALSE);

-- Public read-only catalog/settings/guides (writes admin-only)
DROP POLICY IF EXISTS recovery_settings_public_read ON public.recovery_settings;
CREATE POLICY recovery_settings_public_read ON public.recovery_settings
  FOR SELECT USING (TRUE);
DROP POLICY IF EXISTS recovery_settings_admin_write ON public.recovery_settings;
CREATE POLICY recovery_settings_admin_write ON public.recovery_settings
  FOR ALL USING (public.is_genvar_recovery_admin()) WITH CHECK (public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS recovery_services_public_read ON public.recovery_services;
CREATE POLICY recovery_services_public_read ON public.recovery_services
  FOR SELECT USING (is_enabled = TRUE OR public.is_genvar_recovery_admin());
DROP POLICY IF EXISTS recovery_services_admin_write ON public.recovery_services;
CREATE POLICY recovery_services_admin_write ON public.recovery_services
  FOR ALL USING (public.is_genvar_recovery_admin()) WITH CHECK (public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS recovery_articles_public_read ON public.recovery_articles;
CREATE POLICY recovery_articles_public_read ON public.recovery_articles
  FOR SELECT USING (is_published = TRUE OR public.is_genvar_recovery_admin());
DROP POLICY IF EXISTS recovery_articles_admin_write ON public.recovery_articles;
CREATE POLICY recovery_articles_admin_write ON public.recovery_articles
  FOR ALL USING (public.is_genvar_recovery_admin()) WITH CHECK (public.is_genvar_recovery_admin());

-- Strict Customer Isolation on Tickets, Messages, Notifications, Payments
DROP POLICY IF EXISTS recovery_tickets_customer_or_admin ON public.recovery_tickets;
CREATE POLICY recovery_tickets_customer_or_admin ON public.recovery_tickets
  FOR ALL USING (user_id = public.current_genvar_user_id() OR public.is_genvar_recovery_admin())
  WITH CHECK (user_id = public.current_genvar_user_id() OR public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS recovery_messages_customer_or_admin ON public.recovery_ticket_messages;
CREATE POLICY recovery_messages_customer_or_admin ON public.recovery_ticket_messages
  FOR ALL USING (
    public.is_genvar_recovery_admin()
    OR EXISTS (
      SELECT 1 FROM public.recovery_tickets t
      WHERE t.id = recovery_ticket_messages.ticket_id
      AND t.user_id = public.current_genvar_user_id()
    )
  )
  WITH CHECK (
    public.is_genvar_recovery_admin()
    OR EXISTS (
      SELECT 1 FROM public.recovery_tickets t
      WHERE t.id = recovery_ticket_messages.ticket_id
      AND t.user_id = public.current_genvar_user_id()
    )
  );

DROP POLICY IF EXISTS recovery_notifications_customer_or_admin ON public.recovery_notifications;
CREATE POLICY recovery_notifications_customer_or_admin ON public.recovery_notifications
  FOR ALL USING (user_id = public.current_genvar_user_id() OR public.is_genvar_recovery_admin())
  WITH CHECK (user_id = public.current_genvar_user_id() OR public.is_genvar_recovery_admin());

DROP POLICY IF EXISTS recovery_payments_customer_or_admin ON public.recovery_payments;
CREATE POLICY recovery_payments_customer_or_admin ON public.recovery_payments
  FOR SELECT USING (user_id = public.current_genvar_user_id() OR public.is_genvar_recovery_admin());
DROP POLICY IF EXISTS recovery_payments_admin_write ON public.recovery_payments;
CREATE POLICY recovery_payments_admin_write ON public.recovery_payments
  FOR ALL USING (public.is_genvar_recovery_admin()) WITH CHECK (public.is_genvar_recovery_admin());

-- AI Conversations & Messages: strict owner isolation
DROP POLICY IF EXISTS ai_conversations_owner_or_admin ON public.ai_conversations;
CREATE POLICY ai_conversations_owner_or_admin ON public.ai_conversations
  FOR ALL USING (user_id = public.current_genvar_user_id() OR public.is_genvar_admin())
  WITH CHECK (user_id = public.current_genvar_user_id() OR public.is_genvar_admin());

DROP POLICY IF EXISTS ai_messages_owner_or_admin ON public.ai_messages;
CREATE POLICY ai_messages_owner_or_admin ON public.ai_messages
  FOR ALL USING (
    public.is_genvar_admin()
    OR EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = ai_messages.conversation_id
      AND c.user_id = public.current_genvar_user_id()
    )
  )
  WITH CHECK (
    public.is_genvar_admin()
    OR EXISTS (
      SELECT 1 FROM public.ai_conversations c
      WHERE c.id = ai_messages.conversation_id
      AND c.user_id = public.current_genvar_user_id()
    )
  );

-- Cloud SQL dev role compatibility (skipped on Supabase where ai_studio_app_user does not exist)
DO $$
DECLARE
  tbl TEXT;
  new_tables TEXT[] := ARRAY[
    'recovery_accounts',
    'recovery_settings',
    'recovery_services',
    'recovery_articles',
    'recovery_tickets',
    'recovery_ticket_messages',
    'recovery_notifications',
    'recovery_payments',
    'ai_conversations',
    'ai_messages'
  ];
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ai_studio_app_user') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ai_studio_app_user;
    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ai_studio_app_user;
    FOREACH tbl IN ARRAY new_tables LOOP
      EXECUTE format('DROP POLICY IF EXISTS backend_app_user_all ON public.%I', tbl);
      EXECUTE format(
        'CREATE POLICY backend_app_user_all ON public.%I FOR ALL TO ai_studio_app_user USING (TRUE) WITH CHECK (TRUE)',
        tbl
      );
    END LOOP;
  END IF;
END
$$;
