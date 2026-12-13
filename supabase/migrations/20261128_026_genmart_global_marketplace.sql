-- PT GENVAR WORLD — MODULE M83: GENMART GLOBAL MARKETPLACE WORLD
-- Permanent additive migration (preserves all existing PT GENVAR WORLD modules & tables)

CREATE TABLE IF NOT EXISTS genmart_categories (
  id SERIAL PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  icon_key TEXT NOT NULL DEFAULT 'shopping-bag',
  subcategories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_core BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_by_email TEXT NOT NULL DEFAULT 'system@genvarworld.com',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_stores (
  id SERIAL PRIMARY KEY,
  store_slug TEXT NOT NULL UNIQUE,
  owner_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  logo_url TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT 'Jakarta',
  country TEXT NOT NULL DEFAULT 'Indonesia',
  address TEXT NOT NULL DEFAULT '',
  store_tier TEXT NOT NULL DEFAULT 'retail',
  verification_status TEXT NOT NULL DEFAULT 'pending',
  verified_by_email TEXT NOT NULL DEFAULT '',
  rating_avg DOUBLE PRECISION NOT NULL DEFAULT 0,
  follower_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_products (
  id SERIAL PRIMARY KEY,
  product_uid TEXT NOT NULL UNIQUE,
  store_id INTEGER NOT NULL REFERENCES genmart_stores(id) ON DELETE CASCADE,
  category_slug TEXT NOT NULL,
  subcategory TEXT NOT NULL DEFAULT '',
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku TEXT NOT NULL DEFAULT '',
  qr_code_uid TEXT NOT NULL UNIQUE,
  price_idr INTEGER NOT NULL,
  discount_price_idr INTEGER NOT NULL DEFAULT 0,
  wholesale_min_qty INTEGER NOT NULL DEFAULT 0,
  wholesale_price_idr INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'IDR',
  stock INTEGER NOT NULL DEFAULT 0,
  weight_grams INTEGER NOT NULL DEFAULT 500,
  variations_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  photos_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  shipping_options_json JSONB NOT NULL DEFAULT '["Reguler","Express","Same Day"]'::jsonb,
  is_international BOOLEAN NOT NULL DEFAULT false,
  is_local_umkm BOOLEAN NOT NULL DEFAULT false,
  is_premium BOOLEAN NOT NULL DEFAULT false,
  is_digital BOOLEAN NOT NULL DEFAULT false,
  is_flash_sale BOOLEAN NOT NULL DEFAULT false,
  flash_sale_ends_at TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active',
  moderation_status TEXT NOT NULL DEFAULT 'approved',
  rating_avg DOUBLE PRECISION NOT NULL DEFAULT 0,
  sold_count INTEGER NOT NULL DEFAULT 0,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_videos (
  id SERIAL PRIMARY KEY,
  video_uid TEXT NOT NULL UNIQUE,
  store_id INTEGER NOT NULL REFERENCES genmart_stores(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES genmart_products(id) ON DELETE SET NULL,
  creator_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  video_kind TEXT NOT NULL DEFAULT 'product',
  video_url TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  caption TEXT NOT NULL DEFAULT '',
  likes_count INTEGER NOT NULL DEFAULT 0,
  comments_count INTEGER NOT NULL DEFAULT 0,
  shares_count INTEGER NOT NULL DEFAULT 0,
  saves_count INTEGER NOT NULL DEFAULT 0,
  views_count INTEGER NOT NULL DEFAULT 0,
  moderation_status TEXT NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_video_interactions (
  id SERIAL PRIMARY KEY,
  video_id INTEGER NOT NULL REFERENCES genmart_videos(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL DEFAULT 'User',
  interaction_kind TEXT NOT NULL,
  comment_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_live_sessions (
  id SERIAL PRIMARY KEY,
  session_uid TEXT NOT NULL UNIQUE,
  store_id INTEGER NOT NULL REFERENCES genmart_stores(id) ON DELETE CASCADE,
  host_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  stream_provider TEXT NOT NULL DEFAULT 'unconfigured',
  stream_url TEXT NOT NULL DEFAULT '',
  thumbnail_url TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled',
  scheduled_at TEXT NOT NULL DEFAULT '',
  featured_product_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  promo_voucher_code TEXT NOT NULL DEFAULT '',
  viewer_count INTEGER NOT NULL DEFAULT 0,
  moderation_status TEXT NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_live_messages (
  id SERIAL PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES genmart_live_sessions(id) ON DELETE CASCADE,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  sender_name TEXT NOT NULL,
  message_text TEXT NOT NULL,
  is_pinned BOOLEAN NOT NULL DEFAULT false,
  is_mod_removed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_promotions (
  id SERIAL PRIMARY KEY,
  promo_code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  scope TEXT NOT NULL DEFAULT 'platform',
  promo_type TEXT NOT NULL DEFAULT 'discount',
  store_id INTEGER REFERENCES genmart_stores(id) ON DELETE CASCADE,
  discount_pct INTEGER NOT NULL DEFAULT 0,
  discount_flat_idr INTEGER NOT NULL DEFAULT 0,
  max_discount_idr INTEGER NOT NULL DEFAULT 0,
  min_spend_idr INTEGER NOT NULL DEFAULT 0,
  usage_limit INTEGER NOT NULL DEFAULT 100,
  used_count INTEGER NOT NULL DEFAULT 0,
  starts_at TEXT NOT NULL DEFAULT '',
  ends_at TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_cart_items (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES genmart_products(id) ON DELETE CASCADE,
  selected_variation TEXT NOT NULL DEFAULT 'Standard',
  qty INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_user_addresses (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Rumah',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Indonesia',
  city TEXT NOT NULL,
  full_address TEXT NOT NULL,
  postal_code TEXT NOT NULL DEFAULT '',
  is_default BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_user_engagement (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  entry_kind TEXT NOT NULL,
  target_id INTEGER NOT NULL DEFAULT 0,
  target_text TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_orders (
  id SERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  store_id INTEGER NOT NULL REFERENCES genmart_stores(id) ON DELETE CASCADE,
  address_snapshot_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  courier_code TEXT NOT NULL DEFAULT 'jne',
  courier_service TEXT NOT NULL DEFAULT 'Reguler',
  tracking_number TEXT NOT NULL DEFAULT '',
  delivery_status TEXT NOT NULL DEFAULT 'awaiting_payment',
  delivery_history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal_idr INTEGER NOT NULL DEFAULT 0,
  discount_idr INTEGER NOT NULL DEFAULT 0,
  shipping_fee_idr INTEGER NOT NULL DEFAULT 0,
  tax_idr INTEGER NOT NULL DEFAULT 0,
  total_idr INTEGER NOT NULL DEFAULT 0,
  promo_code TEXT NOT NULL DEFAULT '',
  affiliate_code TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'bank_transfer',
  payment_provider TEXT NOT NULL DEFAULT 'manual_reconciliation',
  payment_status TEXT NOT NULL DEFAULT 'pending_payment',
  order_status TEXT NOT NULL DEFAULT 'pending',
  buyer_note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES genmart_orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES genmart_products(id) ON DELETE RESTRICT,
  product_title TEXT NOT NULL,
  sku TEXT NOT NULL DEFAULT '',
  selected_variation TEXT NOT NULL DEFAULT 'Standard',
  unit_price_idr INTEGER NOT NULL,
  qty INTEGER NOT NULL,
  line_total_idr INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS genmart_payment_transactions (
  id SERIAL PRIMARY KEY,
  reference_code TEXT NOT NULL UNIQUE,
  order_id INTEGER NOT NULL REFERENCES genmart_orders(id) ON DELETE CASCADE,
  buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  amount_idr INTEGER NOT NULL,
  currency TEXT NOT NULL DEFAULT 'IDR',
  payment_method TEXT NOT NULL,
  gateway_provider TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending_gateway',
  gateway_trace_id TEXT NOT NULL DEFAULT '',
  webhook_verified_at TIMESTAMPTZ,
  verified_by_email TEXT NOT NULL DEFAULT '',
  safe_meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_affiliate_profiles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  referral_code TEXT NOT NULL UNIQUE,
  commission_rate_pct DOUBLE PRECISION NOT NULL DEFAULT 5,
  total_clicks INTEGER NOT NULL DEFAULT 0,
  total_verified_sales INTEGER NOT NULL DEFAULT 0,
  approved_commission_idr INTEGER NOT NULL DEFAULT 0,
  paid_out_idr INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_affiliate_commissions (
  id SERIAL PRIMARY KEY,
  affiliate_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  order_id INTEGER NOT NULL REFERENCES genmart_orders(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  order_total_idr INTEGER NOT NULL,
  commission_idr INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending_order_payment',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_reviews (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES genmart_products(id) ON DELETE CASCADE,
  order_id INTEGER REFERENCES genmart_orders(id) ON DELETE SET NULL,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_name TEXT NOT NULL,
  rating INTEGER NOT NULL,
  review_text TEXT NOT NULL DEFAULT '',
  moderation_status TEXT NOT NULL DEFAULT 'approved',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_rfq_wholesale (
  id SERIAL PRIMARY KEY,
  rfq_uid TEXT NOT NULL UNIQUE,
  buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  store_id INTEGER REFERENCES genmart_stores(id) ON DELETE SET NULL,
  company_name TEXT NOT NULL,
  product_title TEXT NOT NULL,
  category_slug TEXT NOT NULL,
  quantity_needed INTEGER NOT NULL,
  target_unit_price_idr INTEGER NOT NULL,
  destination_country TEXT NOT NULL DEFAULT 'Indonesia',
  notes TEXT NOT NULL DEFAULT '',
  seller_quote_idr INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_chat_messages (
  id SERIAL PRIMARY KEY,
  room_key TEXT NOT NULL,
  store_id INTEGER NOT NULL REFERENCES genmart_stores(id) ON DELETE CASCADE,
  buyer_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL DEFAULT 'buyer',
  message_text TEXT NOT NULL,
  product_id INTEGER REFERENCES genmart_products(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_disputes_and_reports (
  id SERIAL PRIMARY KEY,
  ticket_uid TEXT NOT NULL UNIQUE,
  reporter_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_kind TEXT NOT NULL,
  target_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  requested_resolution TEXT NOT NULL DEFAULT 'moderation',
  status TEXT NOT NULL DEFAULT 'open',
  resolution_note TEXT NOT NULL DEFAULT '',
  resolved_by_email TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_role_assignments (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  genmart_role TEXT NOT NULL DEFAULT 'buyer',
  assigned_by_email TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS genmart_admin_notifications_and_logs (
  id SERIAL PRIMARY KEY,
  event_kind TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'info',
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  actor_email TEXT NOT NULL DEFAULT '',
  target_ref TEXT NOT NULL DEFAULT '',
  is_read_by_owner BOOLEAN NOT NULL DEFAULT false,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_genmart_products_cat ON genmart_products(category_slug);
CREATE INDEX IF NOT EXISTS idx_genmart_products_store ON genmart_products(store_id);
CREATE INDEX IF NOT EXISTS idx_genmart_orders_buyer ON genmart_orders(buyer_user_id);
CREATE INDEX IF NOT EXISTS idx_genmart_orders_store ON genmart_orders(store_id);
CREATE INDEX IF NOT EXISTS idx_genmart_chat_room ON genmart_chat_messages(room_key);
CREATE INDEX IF NOT EXISTS idx_genmart_live_msgs_session ON genmart_live_messages(session_id);
