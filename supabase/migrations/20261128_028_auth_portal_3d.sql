CREATE TABLE IF NOT EXISTS auth_portal_settings (
  id SERIAL PRIMARY KEY,
  custom_logo_url TEXT NOT NULL DEFAULT '',
  visual_preset TEXT NOT NULL DEFAULT 'cyber_neon',
  particle_density TEXT NOT NULL DEFAULT 'high',
  glow_intensity_pct INTEGER NOT NULL DEFAULT 85,
  sound_default_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  enable_whatsapp BOOLEAN NOT NULL DEFAULT TRUE,
  enable_phone_sms BOOLEAN NOT NULL DEFAULT TRUE,
  enable_google BOOLEAN NOT NULL DEFAULT TRUE,
  enable_facebook BOOLEAN NOT NULL DEFAULT TRUE,
  enable_instagram BOOLEAN NOT NULL DEFAULT TRUE,
  enable_tiktok BOOLEAN NOT NULL DEFAULT TRUE,
  enable_qr_login BOOLEAN NOT NULL DEFAULT TRUE,
  idle_timeout_minutes INTEGER NOT NULL DEFAULT 120,
  otp_max_attempts INTEGER NOT NULL DEFAULT 5,
  otp_lockout_minutes INTEGER NOT NULL DEFAULT 15,
  updated_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_otp_challenges (
  id SERIAL PRIMARY KEY,
  challenge_uid TEXT NOT NULL UNIQUE,
  method TEXT NOT NULL,
  target_masked TEXT NOT NULL,
  target_hash TEXT NOT NULL,
  otp_hash TEXT NOT NULL,
  otp_salt TEXT NOT NULL,
  attempts_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  request_ip TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_otp_target_method ON auth_otp_challenges (target_hash, method, created_at DESC);

CREATE TABLE IF NOT EXISTS auth_oauth_states (
  id SERIAL PRIMARY KEY,
  state_token TEXT NOT NULL UNIQUE,
  provider TEXT NOT NULL,
  code_verifier TEXT NOT NULL DEFAULT '',
  origin_url TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS auth_qr_sessions (
  id SERIAL PRIMARY KEY,
  qr_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'waiting',
  approved_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  approved_method TEXT NOT NULL DEFAULT 'qr',
  request_ip TEXT NOT NULL DEFAULT '',
  user_agent_hint TEXT NOT NULL DEFAULT '',
  scanned_at TIMESTAMPTZ,
  approved_at TIMESTAMPTZ,
  claimed_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_qr_token ON auth_qr_sessions (qr_token);

CREATE TABLE IF NOT EXISTS auth_login_logs (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  email TEXT NOT NULL DEFAULT '',
  identifier_masked TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'success',
  failure_reason TEXT NOT NULL DEFAULT '',
  ip_address TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_auth_login_logs_user ON auth_login_logs (user_id, created_at DESC);
