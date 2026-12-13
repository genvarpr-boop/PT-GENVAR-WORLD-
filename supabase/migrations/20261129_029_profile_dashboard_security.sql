CREATE TABLE IF NOT EXISTS user_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  username TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'Indonesia',
  city TEXT NOT NULL DEFAULT '',
  allow_city_public BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp_number TEXT NOT NULL DEFAULT '',
  account_status TEXT NOT NULL DEFAULT 'active',
  activity_status TEXT NOT NULL DEFAULT 'online',
  last_online_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  active_banner_url TEXT NOT NULL DEFAULT '',
  active_banner_type TEXT NOT NULL DEFAULT 'image',
  banner_theme TEXT NOT NULL DEFAULT 'neon_royal_emerald',
  banner_position TEXT NOT NULL DEFAULT '50% 50%',
  avatar_frame TEXT NOT NULL DEFAULT 'royal_neon',
  avatar_style TEXT NOT NULL DEFAULT 'photo',
  profile_color_accent TEXT NOT NULL DEFAULT '#2563EB',
  profile_theme TEXT NOT NULL DEFAULT 'obsidian_royal',
  public_visibility_json JSONB NOT NULL DEFAULT '{"showEmail":false,"showWhatsapp":false,"showBio":true,"showCountry":true,"showBadges":true}'::jsonb,
  privacy_settings_json JSONB NOT NULL DEFAULT '{"allowSearch":true,"allowFollowers":true,"showActivityStatus":true}'::jsonb,
  remember_session_pref BOOLEAN NOT NULL DEFAULT TRUE,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS profile_banners (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  media_type TEXT NOT NULL DEFAULT 'image',
  media_url TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Banner Profil',
  theme TEXT NOT NULL DEFAULT 'neon_royal_emerald',
  position_css TEXT NOT NULL DEFAULT '50% 50%',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_profile_banners_user ON profile_banners (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS profile_badges (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge_code TEXT NOT NULL,
  label TEXT NOT NULL,
  granted_by_admin_email TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, badge_code)
);

CREATE TABLE IF NOT EXISTS verification_requests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requested_badge TEXT NOT NULL DEFAULT 'blue_verified',
  full_name TEXT NOT NULL,
  document_summary TEXT NOT NULL DEFAULT '',
  proof_links_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  rejection_reason TEXT NOT NULL DEFAULT '',
  reviewed_by_email TEXT NOT NULL DEFAULT '',
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_verification_requests_user ON verification_requests (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_profile_items (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_key TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  media_url TEXT NOT NULL DEFAULT '',
  media_type TEXT NOT NULL DEFAULT 'text',
  external_ref TEXT NOT NULL DEFAULT '',
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  visibility TEXT NOT NULL DEFAULT 'public',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_profile_items_user_cat ON user_profile_items (user_id, category_key, created_at DESC);

CREATE TABLE IF NOT EXISTS user_security_credentials (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  password_hash TEXT NOT NULL DEFAULT '',
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  two_factor_method TEXT NOT NULL DEFAULT 'none',
  two_factor_secret TEXT NOT NULL DEFAULT '',
  recovery_email TEXT NOT NULL DEFAULT '',
  suspicious_alert_count INTEGER NOT NULL DEFAULT 0,
  last_password_changed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_sessions (
  id SERIAL PRIMARY KEY,
  session_token_id TEXT NOT NULL UNIQUE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  method TEXT NOT NULL DEFAULT 'google',
  device_label TEXT NOT NULL DEFAULT 'Perangkat Web',
  user_agent TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  is_trusted BOOLEAN NOT NULL DEFAULT FALSE,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  remember_session BOOLEAN NOT NULL DEFAULT TRUE,
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_user ON user_sessions (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_memberships (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  tier TEXT NOT NULL DEFAULT 'FREE_MEMBER',
  payment_verified BOOLEAN NOT NULL DEFAULT FALSE,
  payment_reference TEXT NOT NULL DEFAULT '',
  selected_frame TEXT NOT NULL DEFAULT 'royal_neon',
  selected_theme TEXT NOT NULL DEFAULT 'obsidian_royal',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS membership_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_tier TEXT NOT NULL DEFAULT 'FREE_MEMBER',
  to_tier TEXT NOT NULL,
  payment_verified BOOLEAN NOT NULL DEFAULT FALSE,
  payment_reference TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  changed_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_notifications (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category TEXT NOT NULL DEFAULT 'account',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  action_module TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_user_notifications_user ON user_notifications (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_notification_settings (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  account_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  security_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  followers_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  verification_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  system_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  genvar_ai_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  gjtv_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  genvar_chat_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  sound_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS account_recovery_requests (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  request_type TEXT NOT NULL DEFAULT 'recovery',
  email TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending',
  reviewed_by_email TEXT NOT NULL DEFAULT '',
  admin_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_reports (
  id SERIAL PRIMARY KEY,
  reporter_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  target_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open',
  admin_note TEXT NOT NULL DEFAULT '',
  reviewed_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
