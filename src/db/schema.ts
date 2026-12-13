import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default('GJTV Creator').notNull(),
  photoUrl: text('photo_url').default('').notNull(),
  role: text('role').default('user').notNull(),
  creatorTier: text('creator_tier').default('none').notNull(),
  creatorProgram: text('creator_program').default('Content Creator').notNull(),
  bio: text('bio').default('').notNull(),
  followersCount: integer('followers_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const socialLinks = pgTable('social_links', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  platform: text('platform').notNull(),
  username: text('username').notNull(),
  profileUrl: text('profile_url').notNull(),
  oauthConnected: boolean('oauth_connected').default(false).notNull(),
  isOfficial: boolean('is_official').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const newsArticles = pgTable('news_articles', {
  id: serial('id').primaryKey(),
  authorId: integer('author_id').references(() => users.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  subtitle: text('subtitle').default('').notNull(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  body: text('body').notNull(),
  journalistName: text('journalist_name').notNull(),
  sourceInfo: text('source_info').notNull(),
  tags: text('tags').default('').notNull(),
  mediaImageUrl: text('media_image_url').default('').notNull(),
  mediaVideoUrl: text('media_video_url').default('').notNull(),
  status: text('status').default('published').notNull(),
  factChecked: boolean('fact_checked').default(true).notNull(),
  revisionCount: integer('revision_count').default(1).notNull(),
  scheduledFor: text('scheduled_for').default('').notNull(),
  publishedAt: timestamp('published_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const newsComments = pgTable('news_comments', {
  id: serial('id').primaryKey(),
  articleId: integer('article_id')
    .references(() => newsArticles.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').notNull(),
  content: text('content').notNull(),
  moderationStatus: text('moderation_status').default('pending').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studioProjects = pgTable('studio_projects', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').references(() => users.id, { onDelete: 'set null' }),
  module: text('module').notNull(),
  title: text('title').notNull(),
  category: text('category').default('General').notNull(),
  summary: text('summary').default('').notNull(),
  dataJson: jsonb('data_json').$type<Record<string, unknown>>().default({}).notNull(),
  thumbnailData: text('thumbnail_data').default('').notNull(),
  visibility: text('visibility').default('public').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const museumItems = pgTable('museum_items', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  year: text('year').default('2026').notNull(),
  description: text('description').default('').notNull(),
  personalNote: text('personal_note').default('').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  albumName: text('album_name').default('Primary Archive').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const privateBusinessRecords = pgTable('private_business_records', {
  id: serial('id').primaryKey(),
  ownerUid: text('owner_uid').notNull(),
  coOwnerEmail: text('co_owner_email').default('').notNull(),
  section: text('section').notNull(),
  title: text('title').notNull(),
  content: text('content').notNull(),
  amountIdr: integer('amount_idr').default(0).notNull(),
  recordDate: text('record_date').default('').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const creatorTransactions = pgTable('creator_transactions', {
  id: serial('id').primaryKey(),
  creatorId: integer('creator_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  type: text('type').notNull(),
  description: text('description').notNull(),
  amountIdr: integer('amount_idr').notNull(),
  paymentMethod: text('payment_method').notNull(),
  referenceCode: text('reference_code').notNull(),
  status: text('status').default('pending').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const activityLogs = pgTable('activity_logs', {
  id: serial('id').primaryKey(),
  actorUid: text('actor_uid').notNull(),
  actorEmail: text('actor_email').notNull(),
  action: text('action').notNull(),
  targetModule: text('target_module').notNull(),
  details: text('details').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  socialLinks: many(socialLinks),
  newsArticles: many(newsArticles),
  studioProjects: many(studioProjects),
  creatorTransactions: many(creatorTransactions),
}));

export const socialLinksRelations = relations(socialLinks, ({ one }) => ({
  user: one(users, {
    fields: [socialLinks.userId],
    references: [users.id],
  }),
}));

export const newsArticlesRelations = relations(newsArticles, ({ one, many }) => ({
  author: one(users, {
    fields: [newsArticles.authorId],
    references: [users.id],
  }),
  comments: many(newsComments),
}));

export const newsCommentsRelations = relations(newsComments, ({ one }) => ({
  article: one(newsArticles, {
    fields: [newsComments.articleId],
    references: [newsArticles.id],
  }),
}));

// ==========================================
// GENVAR CONNECT — INTERNATIONAL VIRTUAL NUMBER MARKETPLACE
// ==========================================

export const connectAccounts = pgTable('connect_accounts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  resetToken: text('reset_token').default('').notNull(),
  resetExpiresAt: timestamp('reset_expires_at'),
  phonePreference: text('phone_preference').default('').notNull(),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectCountries = pgTable('connect_countries', {
  id: serial('id').primaryKey(),
  isoCode: text('iso_code').notNull().unique(),
  nameId: text('name_id').notNull(),
  nameEn: text('name_en').notNull(),
  flagEmoji: text('flag_emoji').notNull(),
  dialCode: text('dial_code').notNull(),
  currency: text('currency').default('IDR').notNull(),
  basePriceIdr: integer('base_price_idr').default(45000).notNull(),
  rentalPricePerDayIdr: integer('rental_price_per_day_idr').default(15000).notNull(),
  isAvailable: boolean('is_available').default(true).notNull(),
  sortOrder: integer('sort_order').default(100).notNull(),
  nomerinCountryId: integer('nomerin_country_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectServices = pgTable('connect_services', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').default('Messaging').notNull(),
  description: text('description').default('').notNull(),
  compatibilityNotice: text('compatibility_notice').default('').notNull(),
  isPrimary: boolean('is_primary').default(false).notNull(),
  isEnabled: boolean('is_enabled').default(true).notNull(),
  defaultPriceMultiplier: integer('default_price_multiplier').default(100).notNull(),
  supportedDurationsDays: text('supported_durations_days').default('7,14,30,90').notNull(),
  nomerinServiceId: integer('nomerin_service_id'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectProviders = pgTable('connect_providers', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  code: text('code').notNull().unique(),
  apiBaseUrl: text('api_base_url').default('').notNull(),
  apiKeyEnvVar: text('api_key_env_var').default('CONNECT_PROVIDER_API_KEY').notNull(),
  connectionStatus: text('connection_status').default('unconnected').notNull(),
  supportsPurchase: boolean('supports_purchase').default(true).notNull(),
  supportsRental: boolean('supports_rental').default(true).notNull(),
  providerBalanceIdr: integer('provider_balance_idr').default(0).notNull(),
  providerCurrency: text('provider_currency').default('IDR').notNull(),
  lastSyncAt: timestamp('last_sync_at'),
  lastError: text('last_error').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectInventory = pgTable('connect_inventory', {
  id: serial('id').primaryKey(),
  countryId: integer('country_id')
    .references(() => connectCountries.id, { onDelete: 'cascade' })
    .notNull(),
  serviceId: integer('service_id')
    .references(() => connectServices.id, { onDelete: 'cascade' })
    .notNull(),
  providerId: integer('provider_id').references(() => connectProviders.id, {
    onDelete: 'set null',
  }),
  fullNumber: text('full_number').notNull(),
  nationalNumber: text('national_number').notNull(),
  sourceType: text('source_type').default('provider_sync').notNull(),
  transactionType: text('transaction_type').default('both').notNull(),
  priceIdr: integer('price_idr').notNull(),
  rentalDailyIdr: integer('rental_daily_idr').default(15000).notNull(),
  rentalDurationDays: integer('rental_duration_days').default(30).notNull(),
  stockStatus: text('stock_status').default('available').notNull(),
  lockedByUserId: integer('locked_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  lockedUntil: timestamp('locked_until'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectOrders = pgTable('connect_orders', {
  id: serial('id').primaryKey(),
  referenceCode: text('reference_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  inventoryId: integer('inventory_id').references(() => connectInventory.id, {
    onDelete: 'set null',
  }),
  countryName: text('country_name').notNull(),
  dialCode: text('dial_code').notNull(),
  fullNumber: text('full_number').notNull(),
  serviceName: text('service_name').notNull(),
  orderType: text('order_type').notNull(),
  durationDays: integer('duration_days').default(30).notNull(),
  amountIdr: integer('amount_idr').notNull(),
  currency: text('currency').default('IDR').notNull(),
  orderStatus: text('order_status').default('awaiting_payment').notNull(),
  providerCode: text('provider_code').default('local').notNull(),
  providerOrderId: text('provider_order_id').default('').notNull(),
  nomerinServiceId: integer('nomerin_service_id'),
  nomerinCountryId: integer('nomerin_country_id'),
  offerLabel: text('offer_label').default('').notNull(),
  activationCodeStatus: text('activation_code_status').default('waiting_payment').notNull(),
  lastActivationCode: text('last_activation_code').default('').notNull(),
  otpCodesJson: jsonb('otp_codes_json').$type<string[]>().default([]).notNull(),
  cancelAvailableAt: timestamp('cancel_available_at'),
  failureReason: text('failure_reason').default('').notNull(),
  providerRawJson: jsonb('provider_raw_json').$type<Record<string, unknown>>().default({}).notNull(),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectPayments = pgTable('connect_payments', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => connectOrders.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  invoiceNumber: text('invoice_number').notNull().unique(),
  paymentRef: text('payment_ref').notNull(),
  gatewayProvider: text('gateway_provider').default('midtrans_qris_va').notNull(),
  paymentMethod: text('payment_method').notNull(),
  amountIdr: integer('amount_idr').notNull(),
  paymentStatus: text('payment_status').default('pending').notNull(),
  webhookVerified: boolean('webhook_verified').default(false).notNull(),
  webhookPayload: jsonb('webhook_payload').$type<Record<string, unknown>>().default({}).notNull(),
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const connectNotifications = pgTable('connect_notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').default('info').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const connectSettings = pgTable('connect_settings', {
  id: serial('id').primaryKey(),
  siteName: text('site_name').default('GENVAR CONNECT').notNull(),
  tagline: text('tagline').default('Connect the World, Beyond Boundaries.').notNull(),
  logoDataUrl: text('logo_data_url').default('').notNull(),
  supportEmail: text('support_email').default('connect@genvarworld.com').notNull(),
  whatsappDisclaimer: text('whatsapp_disclaimer')
    .default(
      'Kompatibilitas WhatsApp dan WhatsApp Business bergantung pada penyedia nomor resmi serta kebijakan Meta/WhatsApp. GENVAR CONNECT tidak menjanjikan setiap nomor pasti dapat mendaftar dan melarang keras penyalahgunaan atau intersepsi OTP pihak lain.'
    )
    .notNull(),
  sandboxModeEnabled: boolean('sandbox_mode_enabled').default(false).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const nomerinWebhookEvents = pgTable('nomerin_webhook_events', {
  id: serial('id').primaryKey(),
  deliveryId: text('delivery_id').default('').notNull(),
  dedupKey: text('dedup_key').notNull().unique(),
  eventType: text('event_type').notNull(),
  nomerinOrderId: text('nomerin_order_id').default('').notNull(),
  externalId: text('external_id').default('').notNull(),
  phoneNumber: text('phone_number').default('').notNull(),
  orderStatus: text('order_status').default('').notNull(),
  otpCode: text('otp_code').default('').notNull(),
  otpCodesJson: jsonb('otp_codes_json').$type<string[]>().default([]).notNull(),
  serviceCode: text('service_code').default('').notNull(),
  serviceName: text('service_name').default('').notNull(),
  countryCode: text('country_code').default('').notNull(),
  countryName: text('country_name').default('').notNull(),
  priceIdr: integer('price_idr').default(0).notNull(),
  failureReason: text('failure_reason').default('').notNull(),
  signatureTimestamp: text('signature_timestamp').default('').notNull(),
  signatureVerified: boolean('signature_verified').default(false).notNull(),
  processingStatus: text('processing_status').default('processed').notNull(),
  matchedConnectOrderId: integer('matched_connect_order_id').references(() => connectOrders.id, {
    onDelete: 'set null',
  }),
  payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().default({}).notNull(),
  receivedAt: timestamp('received_at').defaultNow().notNull(),
});

export const connectOtpRecords = pgTable('connect_otp_records', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => connectOrders.id, { onDelete: 'set null' }),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  source: text('source').default('nomerin_webhook').notNull(),
  sender: text('sender').default('').notNull(),
  phoneNumber: text('phone_number').default('').notNull(),
  otpCode: text('otp_code').notNull(),
  messageSnippet: text('message_snippet').default('').notNull(),
  verified: boolean('verified').default(true).notNull(),
  receivedAt: timestamp('received_at').defaultNow().notNull(),
});

export const connectApiLogs = pgTable('connect_api_logs', {
  id: serial('id').primaryKey(),
  providerCode: text('provider_code').default('nomerin').notNull(),
  method: text('method').default('GET').notNull(),
  endpoint: text('endpoint').notNull(),
  httpStatus: integer('http_status').default(0).notNull(),
  durationMs: integer('duration_ms').default(0).notNull(),
  attemptCount: integer('attempt_count').default(1).notNull(),
  ok: boolean('ok').default(false).notNull(),
  errorCode: text('error_code').default('').notNull(),
  errorMessage: text('error_message').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const connectOrdersRelations = relations(connectOrders, ({ one, many }) => ({
  user: one(users, {
    fields: [connectOrders.userId],
    references: [users.id],
  }),
  inventory: one(connectInventory, {
    fields: [connectOrders.inventoryId],
    references: [connectInventory.id],
  }),
  payments: many(connectPayments),
}));

// ==========================================
// PT GENVAR WORLD — PREMIUM EDITION UPGRADE
// ==========================================

export const siteConfigs = pgTable('site_configs', {
  id: serial('id').primaryKey(),
  versionNumber: integer('version_number').default(1).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  heroTagline: text('hero_tagline')
    .default('PT GENVAR WORLD · GJTV TELEVISIÓN HD · GJ STUDIO · VAR ALAM NUSANTARA')
    .notNull(),
  heroTitle: text('hero_title')
    .default('One World. One Vision. Unlimited Creativity.')
    .notNull(),
  heroSubtitle: text('hero_subtitle')
    .default(
      'Ekosistem media penyiaran, studio produksi film, animasi 2D/3D orisinal, portal jurnalisme terverifikasi, nomor virtual internasional GENVAR CONNECT, pemetaan geospasial 3D, serta pusat kreator YouTube & TikTok PT GENVAR WORLD.'
    )
    .notNull(),
  heroSlogan: text('hero_slogan')
    .default('“YOUR WORLD, YOUR STORY, YOUR TELEVISION.”')
    .notNull(),
  heroPrimaryBtnText: text('hero_primary_btn_text').default('Buka GJTV Broadcast').notNull(),
  heroSecondaryBtnText: text('hero_secondary_btn_text').default('GENVAR Creative Studio').notNull(),
  heroImageUrl: text('hero_image_url')
    .default('/src/assets/images/gjtv_studio_hero_1794926039434.jpg')
    .notNull(),
  heroProfilePhotoUrl: text('hero_profile_photo_url').default('').notNull(),
  heroVideoBgUrl: text('hero_video_bg_url').default('').notNull(),
  heroImagePosition: text('hero_image_position').default('right').notNull(),
  heroImageSize: text('hero_image_size').default('md').notNull(),
  primaryColor: text('primary_color').default('#2563EB').notNull(),
  accentColor: text('accent_color').default('#10B981').notNull(),
  motionPreset: text('motion_preset').default('cinematic').notNull(),
  smoothScroll: boolean('smooth_scroll').default(true).notNull(),
  ambientMusicEnabled: boolean('ambient_music_enabled').default(false).notNull(),
  uiSfxEnabled: boolean('ui_sfx_enabled').default(true).notNull(),
  customSiteLogoUrl: text('custom_site_logo_url').default('').notNull(),
  customFaviconUrl: text('custom_favicon_url').default('').notNull(),
  logoSizePx: integer('logo_size_px').default(36).notNull(),
  logoPosition: text('logo_position').default('left').notNull(),
  divisionLogosJson: jsonb('division_logos_json')
    .$type<Record<string, string>>()
    .default({})
    .notNull(),
  moduleVisibilityJson: jsonb('module_visibility_json')
    .$type<Record<string, boolean>>()
    .default({})
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const mediaGalleryItems = pgTable('media_gallery_items', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').references(() => users.id, { onDelete: 'set null' }),
  folderName: text('folder_name').default('Umum').notNull(),
  category: text('category').default('Foto').notNull(),
  title: text('title').notNull(),
  mimeType: text('mime_type').default('image/png').notNull(),
  fileSizeBytes: integer('file_size_bytes').default(0).notNull(),
  dataOrUrl: text('data_or_url').notNull(),
  visibility: text('visibility').default('public').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const socialOauthAccounts = pgTable('social_oauth_accounts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  platform: text('platform').notNull(),
  accountHandle: text('account_handle').default('').notNull(),
  channelName: text('channel_name').default('').notNull(),
  externalAccountId: text('external_account_id').default('').notNull(),
  oauthStatus: text('oauth_status').default('unconnected').notNull(),
  encryptedAccessToken: text('encrypted_access_token').default('').notNull(),
  encryptedRefreshToken: text('encrypted_refresh_token').default('').notNull(),
  scopes: text('scopes').default('').notNull(),
  profileUrl: text('profile_url').default('').notNull(),
  metricsJson: jsonb('metrics_json').$type<Record<string, unknown>>().default({}).notNull(),
  tokenExpiresAt: timestamp('token_expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const contentScheduleItems = pgTable('content_schedule_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  platform: text('platform').notNull(),
  title: text('title').notNull(),
  caption: text('caption').default('').notNull(),
  hashtags: text('hashtags').default('').notNull(),
  mediaItemId: integer('media_item_id').references(() => mediaGalleryItems.id, {
    onDelete: 'set null',
  }),
  mediaUrl: text('media_url').default('').notNull(),
  aspectRatio: text('aspect_ratio').default('16:9').notNull(),
  scheduledAt: timestamp('scheduled_at').notNull(),
  timezone: text('timezone').default('Asia/Jakarta').notNull(),
  status: text('status').default('draft').notNull(),
  publishedUrl: text('published_url').default('').notNull(),
  errorMessage: text('error_message').default('').notNull(),
  jobAttempts: integer('job_attempts').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const whatsappCenterConfig = pgTable('whatsapp_center_config', {
  id: serial('id').primaryKey(),
  personalNumber: text('personal_number').default('').notNull(),
  businessNumber: text('business_number').default('').notNull(),
  businessName: text('business_name').default('PT GENVAR WORLD Official').notNull(),
  businessCategory: text('business_category').default('Media, Broadcasting & Technology').notNull(),
  greetingMessage: text('greeting_message')
    .default('Halo tim PT GENVAR WORLD, saya ingin berkonsultasi mengenai layanan GJTV & GENVAR CONNECT.')
    .notNull(),
  cloudApiPhoneNumberId: text('cloud_api_phone_number_id').default('').notNull(),
  cloudApiTokenEnvVar: text('cloud_api_token_env_var').default('WHATSAPP_CLOUD_API_TOKEN').notNull(),
  templatesJson: jsonb('templates_json')
    .$type<Array<{ id: string; name: string; category: string; body: string }>>()
    .default([])
    .notNull(),
  optInLogsJson: jsonb('opt_in_logs_json')
    .$type<Array<{ id: string; recipient: string; templateName: string; status: string; createdAt: string }>>()
    .default([])
    .notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ecommerceProducts = pgTable('ecommerce_products', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id').references(() => users.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  category: text('category').default('Digital & Merch').notNull(),
  priceIdr: integer('price_idr').default(99000).notNull(),
  stockCount: integer('stock_count').default(10).notNull(),
  description: text('description').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  showInWhatsappCatalog: boolean('show_in_whatsapp_catalog').default(true).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// GENVAR RECOVERY — DIGITAL ACCOUNT & DATA RECOVERY CENTER
// ==========================================

export const recoveryAccounts = pgTable('recovery_accounts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').default('').notNull(),
  phone: text('phone').default('').notNull(),
  preferredLanguage: text('preferred_language').default('id').notNull(),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const recoverySettings = pgTable('recovery_settings', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name').default('GENVAR RECOVERY').notNull(),
  heroHeadline: text('hero_headline').default('YOUR DIGITAL LIFE, RESTORED.').notNull(),
  heroSubtitle: text('hero_subtitle')
    .default('Your Trusted Center for Account Recovery, Data Restoration & Digital Security.')
    .notNull(),
  heroBannerUrl: text('hero_banner_url')
    .default('/src/assets/images/genvar_recovery_hero_1795027385000.jpg')
    .notNull(),
  serviceTemplateImageUrl: text('service_template_image_url')
    .default('/src/assets/images/genvar_recovery_shield_1795027385279.jpg')
    .notNull(),
  customLogoUrl: text('custom_logo_url').default('').notNull(),
  paidServicesEnabled: boolean('paid_services_enabled').default(false).notNull(),
  supportEmail: text('support_email').default('recovery@genvarworld.com').notNull(),
  refundPolicy: text('refund_policy')
    .default(
      'Biaya konsultasi resmi hanya ditagihkan jika layanan berbayar diaktifkan dan pelanggan menyetujui invoice. Jika kasus dinyatakan Tidak dapat dipulihkan sebelum proses lanjutan berjalan, pengajuan refund diproses transparan sesuai verifikasi administrator.'
    )
    .notNull(),
  securityNotice: text('security_notice')
    .default(
      'GENVAR RECOVERY hanya membantu pemulihan melalui prosedur resmi penyedia dan persetujuan pemilik sah. Jangan pernah mengirimkan kata sandi aktif, kode OTP, atau recovery code rahasia Anda.'
    )
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const recoveryServices = pgTable('recovery_services', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  officialProcedureNotes: text('official_procedure_notes').default('').notNull(),
  templateImageUrl: text('template_image_url').default('').notNull(),
  isPaid: boolean('is_paid').default(false).notNull(),
  priceIdr: integer('price_idr').default(0).notNull(),
  estimatedSla: text('estimated_sla').default('1–3 Hari Kerja').notNull(),
  isEnabled: boolean('is_enabled').default(true).notNull(),
  sortOrder: integer('sort_order').default(100).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const recoveryArticles = pgTable('recovery_articles', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  summary: text('summary').default('').notNull(),
  stepsJson: jsonb('steps_json').$type<string[]>().default([]).notNull(),
  officialLinksJson: jsonb('official_links_json')
    .$type<Array<{ label: string; url: string }>>()
    .default([])
    .notNull(),
  disclaimer: text('disclaimer').default('').notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  sortOrder: integer('sort_order').default(100).notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const recoveryTickets = pgTable('recovery_tickets', {
  id: serial('id').primaryKey(),
  ticketNumber: text('ticket_number').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  serviceId: integer('service_id').references(() => recoveryServices.id, {
    onDelete: 'set null',
  }),
  category: text('category').notNull(),
  subject: text('subject').notNull(),
  descriptionEncrypted: text('description_encrypted').default('').notNull(),
  deviceOrPlatform: text('device_or_platform').default('').notNull(),
  contactEmail: text('contact_email').default('').notNull(),
  contactPhoneEncrypted: text('contact_phone_encrypted').default('').notNull(),
  consentConfirmed: boolean('consent_confirmed').default(false).notNull(),
  evidenceMetaJson: jsonb('evidence_meta_json')
    .$type<Array<{ fileName: string; mimeType: string; sizeBytes: number; uploadedAt: string; dataUrl: string }>>()
    .default([])
    .notNull(),
  status: text('status').default('received').notNull(),
  recoveryOutcomeVerified: boolean('recovery_outcome_verified').default(false).notNull(),
  adminNotes: text('admin_notes').default('').notNull(),
  assignedAdminEmail: text('assigned_admin_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const recoveryTicketMessages = pgTable('recovery_ticket_messages', {
  id: serial('id').primaryKey(),
  ticketId: integer('ticket_id')
    .references(() => recoveryTickets.id, { onDelete: 'cascade' })
    .notNull(),
  senderUserId: integer('sender_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  senderRole: text('sender_role').default('customer').notNull(),
  senderName: text('sender_name').default('').notNull(),
  message: text('message').notNull(),
  attachmentName: text('attachment_name').default('').notNull(),
  attachmentMime: text('attachment_mime').default('').notNull(),
  attachmentDataUrl: text('attachment_data_url').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const recoveryNotifications = pgTable('recovery_notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ticketId: integer('ticket_id').references(() => recoveryTickets.id, {
    onDelete: 'set null',
  }),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').default('info').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const recoveryPayments = pgTable('recovery_payments', {
  id: serial('id').primaryKey(),
  ticketId: integer('ticket_id')
    .references(() => recoveryTickets.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  invoiceNumber: text('invoice_number').notNull().unique(),
  paymentRef: text('payment_ref').notNull(),
  gatewayProvider: text('gateway_provider').default('genvar_manual_qris_gateway').notNull(),
  paymentMethod: text('payment_method').default('QRIS / Virtual Account').notNull(),
  amountIdr: integer('amount_idr').default(0).notNull(),
  paymentStatus: text('payment_status').default('pending').notNull(),
  webhookVerified: boolean('webhook_verified').default(false).notNull(),
  refundReason: text('refund_reason').default('').notNull(),
  paidAt: timestamp('paid_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// GENVAR AI GLOBAL — MULTILINGUAL AI ASSISTANT
// ==========================================

export const aiConversations = pgTable('ai_conversations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').default('Percakapan Baru').notNull(),
  preferredLanguage: text('preferred_language').default('auto').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const aiMessages = pgTable('ai_messages', {
  id: serial('id').primaryKey(),
  conversationId: integer('conversation_id')
    .references(() => aiConversations.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(),
  language: text('language').default('auto').notNull(),
  content: text('content').notNull(),
  modelUsed: text('model_used').default('gemini-4-hydrogen').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// GENVAR PLAYSTATION HUB — PS1 TO PS5 ECOSYSTEM
// ==========================================

export const playstationCatalog = pgTable('playstation_catalog', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  consoleGen: text('console_gen').notNull(), // 'PS1' | 'PS2' | 'PS3' | 'PS4' | 'PS5'
  title: text('title').notNull(),
  genre: text('genre').notNull(),
  releaseYear: text('release_year').default('').notNull(),
  publisher: text('publisher').default('').notNull(),
  description: text('description').default('').notNull(),
  coverUrl: text('cover_url').default('').notNull(),
  playMode: text('play_mode').default('browser_playable').notNull(),
  playableEngineKey: text('playable_engine_key').default('').notNull(),
  compatibilityStatus: text('compatibility_status').default('playable_browser').notNull(),
  compatibilityNote: text('compatibility_note').default('').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const playstationPlayerProfiles = pgTable('playstation_player_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  gamerTag: text('gamer_tag').default('GENVAR_PLAYER').notNull(),
  favoriteConsole: text('favorite_console').default('PS5').notNull(),
  controllerConfigJson: jsonb('controller_config_json')
    .$type<{
      buttonScale: number;
      opacity: number;
      layoutMode: 'compact' | 'standard' | 'wide';
      vibrationEnabled: boolean;
      soundEnabled: boolean;
      volume: number;
      videoQuality: 'low' | 'auto' | 'high' | 'fps60';
    }>()
    .default({
      buttonScale: 100,
      opacity: 85,
      layoutMode: 'standard',
      vibrationEnabled: true,
      soundEnabled: true,
      volume: 75,
      videoQuality: 'auto',
    })
    .notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const playstationFavorites = pgTable('playstation_favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gameSlug: text('game_slug').notNull(),
  consoleGen: text('console_gen').notNull(),
  title: text('title').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const playstationHistory = pgTable('playstation_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gameSlug: text('game_slug').notNull(),
  consoleGen: text('console_gen').notNull(),
  title: text('title').notNull(),
  launchMode: text('launch_mode').default('browser_playable').notNull(),
  durationSeconds: integer('duration_seconds').default(0).notNull(),
  playedAt: timestamp('played_at').defaultNow().notNull(),
});

// ==========================================
// GENVAR GAMING — FULL PLATFORM & ECOSYSTEM
// ==========================================

export const gameCategories = pgTable('game_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').default('').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gamePlatforms = pgTable('game_platforms', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(), // PS1, PS2, PS3, PS4, PS5, PS6, PC, Android, Browser, Cloud
  name: text('name').notNull(),
  generationLabel: text('generation_label').default('').notNull(),
  emulatorEngine: text('emulator_engine').default('').notNull(),
  compatibilityStatus: text('compatibility_status').default('available').notNull(),
  legalGuidance: text('legal_guidance').default('').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
});

export const games = pgTable('games', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  gameIdCode: text('game_id_code').default('').notNull(),
  title: text('title').notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  coverUrl: text('cover_url').default('').notNull(),
  description: text('description').default('').notNull(),
  categorySlug: text('category_slug').notNull(),
  consoleGen: text('console_gen').default('PS1').notNull(),
  releaseYear: text('release_year').default('').notNull(),
  developer: text('developer').default('').notNull(),
  platformList: text('platform_list').default('Browser, Android, Windows').notNull(),
  allowedFileFormats: text('allowed_file_formats').default('.bin,.cue,.iso,.chd').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  emulatorType: text('emulator_type').default('browser_canvas_60fps').notNull(),
  defaultGameCode: text('default_game_code').default('').notNull(),
  playableEngineKey: text('playable_engine_key').default('').notNull(),
  compatibilityStatus: text('compatibility_status').default('playable_browser').notNull(),
  compatibilityNote: text('compatibility_note').default('').notNull(),
  supportsMultiplayer: boolean('supports_multiplayer').default(false).notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  sortOrder: integer('sort_order').default(100).notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  genreCode: text('genre_code').default('A').notNull(),
  priceIdr: integer('price_idr').default(0).notNull(),
  isFree: boolean('is_free').default(true).notNull(),
  isGenvarOriginal: boolean('is_genvar_original').default(false).notNull(),
  isCreatorGame: boolean('is_creator_game').default(false).notNull(),
  fileSizeMb: doublePrecision('file_size_mb').default(4.5).notNull(),
  language: text('language').default('Indonesia / English').notNull(),
  gameMode: text('game_mode').default('Single Player').notNull(),
  ratingAvg: doublePrecision('rating_avg').default(4.8).notNull(),
  ratingCount: integer('rating_count').default(1).notNull(),
  downloadsCount: integer('downloads_count').default(0).notNull(),
  playCount: integer('play_count').default(0).notNull(),
  status: text('status').default('PUBLISHED').notNull(),
  htmlBundle: text('html_bundle').default('').notNull(),
  isEditorsChoice: boolean('is_editors_choice').default(false).notNull(),
  isTrending: boolean('is_trending').default(false).notNull(),
  isNewRelease: boolean('is_new_release').default(false).notNull(),
  trailerUrl: text('trailer_url').default('').notNull(),
  screenshotsJson: jsonb('screenshots_json').$type<string[]>().default([]).notNull(),
  deviceRequirements: text('device_requirements')
    .default('Browser Modern (Chrome, Safari, Edge, Firefox) • RAM 2GB+')
    .notNull(),
  copyrightInfo: text('copyright_info')
    .default('© PT GENVAR WORLD — Hak Cipta Terlindungi')
    .notNull(),
  privacyPolicy: text('privacy_policy')
    .default('Progres permainan disimpan aman di akun PT GENVAR WORLD.')
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameCodes = pgTable('game_codes', {
  id: serial('id').primaryKey(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'set null' }),
  gameTitle: text('game_title').notNull(),
  platform: text('platform').notNull(),
  externalGameId: text('external_game_id').default('').notNull(),
  codeType: text('code_type').default('Cheat / Unlock').notNull(),
  codeValue: text('code_value').notNull(),
  description: text('description').default('').notNull(),
  compatibilityStatus: text('compatibility_status').default('Compatible').notNull(),
  isVerified: boolean('is_verified').default(true).notNull(),
  createdByUserId: integer('created_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameSessions = pgTable('game_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'set null' }),
  gameSlug: text('game_slug').notNull(),
  title: text('title').notNull(),
  consoleGen: text('console_gen').default('PS1').notNull(),
  launchMode: text('launch_mode').default('browser_playable').notNull(),
  score: integer('score').default(0).notNull(),
  durationSeconds: integer('duration_seconds').default(0).notNull(),
  status: text('status').default('completed').notNull(),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  endedAt: timestamp('ended_at'),
});

export const gameSaves = pgTable('game_saves', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  gameSlug: text('game_slug').notNull(),
  slotName: text('slot_name').default('Slot 1').notNull(),
  scoreSnapshot: integer('score_snapshot').default(0).notNull(),
  hpSnapshot: integer('hp_snapshot').default(100).notNull(),
  saveStateJson: jsonb('save_state_json').$type<Record<string, unknown>>().default({}).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gamingUsers = pgTable('gaming_users', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  gamerTag: text('gamer_tag').notNull(),
  avatarUrl: text('avatar_url').default('').notNull(),
  favoriteConsole: text('favorite_console').default('PS5').notNull(),
  role: text('role').default('player').notNull(),
  rankPoints: integer('rank_points').default(1000).notNull(),
  winsCount: integer('wins_count').default(0).notNull(),
  matchesCount: integer('matches_count').default(0).notNull(),
  isBanned: boolean('is_banned').default(false).notNull(),
  controllerConfigJson: jsonb('controller_config_json')
    .$type<{
      buttonScale: number;
      opacity: number;
      layoutMode: 'compact' | 'standard' | 'wide';
      vibrationEnabled: boolean;
      soundEnabled: boolean;
      volume: number;
      videoQuality: 'low' | 'auto' | 'high' | 'fps60';
    }>()
    .default({
      buttonScale: 100,
      opacity: 85,
      layoutMode: 'standard',
      vibrationEnabled: true,
      soundEnabled: true,
      volume: 75,
      videoQuality: 'auto',
    })
    .notNull(),
  lastOnlineAt: timestamp('last_online_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gamingFriends = pgTable('gaming_friends', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  friendUserId: integer('friend_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  friendGamerTag: text('friend_gamer_tag').default('').notNull(),
  status: text('status').default('accepted').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gamingRooms = pgTable('gaming_rooms', {
  id: serial('id').primaryKey(),
  roomCode: text('room_code').notNull().unique(),
  title: text('title').notNull(),
  hostUserId: integer('host_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  hostGamerTag: text('host_gamer_tag').default('').notNull(),
  gameSlug: text('game_slug').default('').notNull(),
  gameTitle: text('game_title').default('').notNull(),
  consoleGen: text('console_gen').default('PS5').notNull(),
  isPrivate: boolean('is_private').default(false).notNull(),
  maxPlayers: integer('max_players').default(4).notNull(),
  status: text('status').default('waiting').notNull(),
  playersJson: jsonb('players_json')
    .$type<Array<{ userId: number; gamerTag: string; score: number; ready: boolean }>>()
    .default([])
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gamingTournaments = pgTable('gaming_tournaments', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  gameTitle: text('game_title').notNull(),
  consoleGen: text('console_gen').default('PS5').notNull(),
  maxSlots: integer('max_slots').default(16).notNull(),
  prizeInfo: text('prize_info').default('GENVAR World Trophy & Rank Points').notNull(),
  scheduleAt: timestamp('schedule_at').defaultNow().notNull(),
  status: text('status').default('open').notNull(),
  participantsJson: jsonb('participants_json')
    .$type<Array<{ userId: number; gamerTag: string; joinedAt: string }>>()
    .default([])
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gamingStreams = pgTable('gaming_streams', {
  id: serial('id').primaryKey(),
  streamKey: text('stream_key').notNull().unique(),
  streamerUserId: integer('streamer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  streamerName: text('streamer_name').notNull(),
  title: text('title').notNull(),
  categorySlug: text('category_slug').default('action').notNull(),
  gameTitle: text('game_title').default('').notNull(),
  thumbnailUrl: text('thumbnail_url').default('').notNull(),
  streamMode: text('stream_mode').default('webrtc_browser').notNull(),
  streamUrl: text('stream_url').default('').notNull(),
  isLive: boolean('is_live').default(true).notNull(),
  allowRecording: boolean('allow_recording').default(true).notNull(),
  viewerCount: integer('viewer_count').default(1).notNull(),
  scheduledFor: timestamp('scheduled_for'),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  endedAt: timestamp('ended_at'),
});

export const gamingChat = pgTable('gaming_chat', {
  id: serial('id').primaryKey(),
  channelType: text('channel_type').notNull(), // 'room' | 'stream' | 'global'
  channelId: text('channel_id').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  senderTag: text('sender_tag').notNull(),
  message: text('message').notNull(),
  isDeleted: boolean('is_deleted').default(false).notNull(),
  moderatedBy: text('moderated_by').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gamingStatistics = pgTable('gaming_statistics', {
  id: serial('id').primaryKey(),
  metricDate: text('metric_date').notNull().unique(),
  totalLaunches: integer('total_launches').default(0).notNull(),
  totalMatches: integer('total_matches').default(0).notNull(),
  totalStreams: integer('total_streams').default(0).notNull(),
  peakOnlinePlayers: integer('peak_online_players').default(1).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==========================================
// VAR ALAM NUSANTARA — AGRITECH & VIDEO MEDIA CENTER
// ==========================================

export const vanSiteSettings = pgTable('van_site_settings', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name').default('VAR ALAM NUSANTARA').notNull(),
  parentCompany: text('parent_company').default('By PT GENVAR WORLD').notNull(),
  tagline: text('tagline')
    .default('Pusat Pertanian, Perkebunan & Media Kreator Internasional')
    .notNull(),
  primaryGreen: text('primary_green').default('#059669').notNull(),
  secondaryWhite: text('secondary_white').default('#FFFFFF').notNull(),
  accentGold: text('accent_gold').default('#D97706').notNull(),
  techBlue: text('tech_blue').default('#0284C7').notNull(),
  logoUrl: text('logo_url').default('/src/assets/images/van_brand_crest_1795422331148.jpg').notNull(),
  heroBannerUrl: text('hero_banner_url')
    .default('/src/assets/images/van_agritech_hero_1795422332324.jpg')
    .notNull(),
  profileImageUrl: text('profile_image_url')
    .default('/src/assets/images/van_brand_crest_1795422331148.jpg')
    .notNull(),
  videoBannerUrl: text('video_banner_url')
    .default('/src/assets/images/van_video_creator_studio_1795422332340.jpg')
    .notNull(),
  customIconsJson: jsonb('custom_icons_json')
    .$type<Record<string, string>>()
    .default({})
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const vanUserAccounts = pgTable('van_user_accounts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').default('').notNull(),
  fullName: text('full_name').default('Anggota Nusantara').notNull(),
  phoneEncrypted: text('phone_encrypted').default('').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  preferredLanguage: text('preferred_language').default('id').notNull(),
  accountRole: text('account_role').default('user').notNull(), // 'user' | 'creator' | 'seller' | 'admin' | 'owner'
  avatarUrl: text('avatar_url').default('').notNull(),
  channelName: text('channel_name').default('').notNull(),
  channelBio: text('channel_bio').default('').notNull(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  phoneVerified: boolean('phone_verified').default(false).notNull(),
  verificationOtpHash: text('verification_otp_hash').default('').notNull(),
  verificationExpiresAt: timestamp('verification_expires_at'),
  resetTokenHash: text('reset_token_hash').default('').notNull(),
  resetExpiresAt: timestamp('reset_expires_at'),
  followerCount: integer('follower_count').default(0).notNull(),
  monetizationStatus: text('monetization_status').default('not_applied').notNull(), // 'not_applied' | 'pending' | 'approved'
  payoutBalanceIdr: integer('payout_balance_idr').default(0).notNull(),
  isSuspended: boolean('is_suspended').default(false).notNull(),
  lastLoginAt: timestamp('last_login_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const vanCrops = pgTable('van_crops', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  latinName: text('latin_name').default('').notNull(),
  category: text('category').notNull(), // 'sayuran' | 'buah' | 'perkebunan' | 'pangan' | 'herbal' | 'hias'
  varieties: text('varieties').default('').notNull(),
  plantingMethod: text('planting_method').default('').notNull(),
  landPrep: text('land_prep').default('').notNull(),
  soilType: text('soil_type').default('').notNull(),
  waterNeeds: text('water_needs').default('').notNull(),
  fertilizer: text('fertilizer').default('').notNull(),
  spacing: text('spacing').default('').notNull(),
  careGuide: text('care_guide').default('').notNull(),
  pestControl: text('pest_control').default('').notNull(),
  harvestTime: text('harvest_time').default('').notNull(),
  yieldEstimate: text('yield_estimate').default('').notNull(),
  capitalEstimate: text('capital_estimate').default('').notNull(),
  profitPotential: text('profit_potential').default('').notNull(),
  regionsSupported: text('regions_supported').default('Indonesia, Asia Tenggara, Tropis & Global').notNull(),
  imageUrl: text('image_url').default('/src/assets/images/van_crops_showcase_1795422332170.jpg').notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const vanEducationGuides = pgTable('van_education_guides', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  topic: text('topic').notNull(),
  title: text('title').notNull(),
  summary: text('summary').default('').notNull(),
  stepsJson: jsonb('steps_json').$type<string[]>().default([]).notNull(),
  tutorialVideoUrl: text('tutorial_video_url').default('').notNull(),
  difficulty: text('difficulty').default('Pemula').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanFarmDevices = pgTable('van_farm_devices', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  locationLabel: text('location_label').default('Lahan Utama').notNull(),
  deviceType: text('device_type').notNull(), // 'cctv' | 'sensor' | 'actuator'
  protocol: text('protocol').default('http_webhook').notNull(), // 'webrtc_whep' | 'hls' | 'mjpeg' | 'http_webhook' | 'mqtt_bridge' | 'browser_local'
  endpointUrl: text('endpoint_url').default('').notNull(),
  apiTokenEncrypted: text('api_token_encrypted').default('').notNull(),
  isOnline: boolean('is_online').default(false).notNull(),
  isOn: boolean('is_on').default(false).notNull(),
  lastCheckedAt: timestamp('last_checked_at'),
  lastLatencyMs: integer('last_latency_ms').default(0).notNull(),
  lastError: text('last_error').default('').notNull(),
  scheduleJson: jsonb('schedule_json')
    .$type<{ enabled: boolean; onTime: string; offTime: string; autoMoistureThreshold: number }>()
    .default({ enabled: false, onTime: '06:00', offTime: '07:00', autoMoistureThreshold: 35 })
    .notNull(),
  telemetryJson: jsonb('telemetry_json')
    .$type<{ soilMoisture?: number; tempC?: number; humidity?: number; soilPh?: number; waterTankPct?: number; updatedAt?: string }>()
    .default({})
    .notNull(),
  alertsJson: jsonb('alerts_json')
    .$type<Array<{ id: string; type: string; message: string; createdAt: string }>>()
    .default([])
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const vanMarketplaceProducts = pgTable('van_marketplace_products', {
  id: serial('id').primaryKey(),
  sellerUserId: integer('seller_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  sellerName: text('seller_name').default('Mitra Tani Nusantara').notNull(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  priceIdr: integer('price_idr').default(25000).notNull(),
  unitLabel: text('unit_label').default('kg').notNull(),
  stockCount: integer('stock_count').default(50).notNull(),
  country: text('country').default('Indonesia').notNull(),
  region: text('region').default('Jawa Barat').notNull(),
  imageUrl: text('image_url').default('/src/assets/images/van_crops_showcase_1795422332170.jpg').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanMarketplaceOrders = pgTable('van_marketplace_orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  buyerUserId: integer('buyer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  buyerName: text('buyer_name').notNull(),
  buyerPhoneEncrypted: text('buyer_phone_encrypted').default('').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  country: text('country').default('Indonesia').notNull(),
  itemsJson: jsonb('items_json')
    .$type<Array<{ productId: number; title: string; qty: number; priceIdr: number }>>()
    .default([])
    .notNull(),
  totalIdr: integer('total_idr').default(0).notNull(),
  paymentMethod: text('payment_method').default('QRIS / Transfer Bank').notNull(),
  status: text('status').default('pending').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanAiConsultations = pgTable('van_ai_consultations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  language: text('language').default('id').notNull(),
  question: text('question').notNull(),
  hasImage: boolean('has_image').default(false).notNull(),
  diagnosisSummary: text('diagnosis_summary').default('').notNull(),
  adviceText: text('advice_text').notNull(),
  modelUsed: text('model_used').default('gemini-4-hydrogen').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanMediaVideos = pgTable('van_media_videos', {
  id: serial('id').primaryKey(),
  creatorUserId: integer('creator_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  creatorName: text('creator_name').default('Kreator Nusantara').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  category: text('category').default('Pertanian').notNull(),
  hashtags: text('hashtags').default('#VarAlamNusantara #Pertanian').notNull(),
  thumbnailUrl: text('thumbnail_url')
    .default('/src/assets/images/van_video_creator_studio_1795422332340.jpg')
    .notNull(),
  videoUrl: text('video_url').default('').notNull(),
  isShort: boolean('is_short').default(false).notNull(),
  audioTrackName: text('audio_track_name').default('Original Field Audio').notNull(),
  editMetaJson: jsonb('edit_meta_json')
    .$type<{ trimStart?: number; trimEnd?: number; filter?: string; overlayText?: string; volume?: number; speed?: number }>()
    .default({})
    .notNull(),
  privacy: text('privacy').default('public').notNull(), // 'public' | 'private' | 'draft'
  isLive: boolean('is_live').default(false).notNull(),
  durationSec: integer('duration_sec').default(60).notNull(),
  viewsCount: integer('views_count').default(0).notNull(),
  likesCount: integer('likes_count').default(0).notNull(),
  commentsCount: integer('comments_count').default(0).notNull(),
  isFlagged: boolean('is_flagged').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const vanMediaPhotos = pgTable('van_media_photos', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ownerName: text('owner_name').default('Anggota Nusantara').notNull(),
  album: text('album').default('publik').notNull(), // 'pribadi' | 'publik' | 'profil' | 'kegiatan' | 'pertanian' | 'perjalanan'
  title: text('title').notNull(),
  caption: text('caption').default('').notNull(),
  imageUrl: text('image_url').notNull(),
  privacy: text('privacy').default('public').notNull(),
  likesCount: integer('likes_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanPlaylists = pgTable('van_playlists', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  videoIdsJson: jsonb('video_ids_json').$type<number[]>().default([]).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanVideoComments = pgTable('van_video_comments', {
  id: serial('id').primaryKey(),
  videoId: integer('video_id')
    .references(() => vanMediaVideos.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').notNull(),
  parentId: integer('parent_id'),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanVideoLikes = pgTable('van_video_likes', {
  id: serial('id').primaryKey(),
  videoId: integer('video_id')
    .references(() => vanMediaVideos.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanCreatorFollows = pgTable('van_creator_follows', {
  id: serial('id').primaryKey(),
  followerUserId: integer('follower_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  creatorUserId: integer('creator_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanWatchHistory = pgTable('van_watch_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  videoId: integer('video_id')
    .references(() => vanMediaVideos.id, { onDelete: 'cascade' })
    .notNull(),
  watchedAt: timestamp('watched_at').defaultNow().notNull(),
});

export const vanNotifications = pgTable('van_notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  type: text('type').default('info').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanCreatorPayouts = pgTable('van_creator_payouts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  amountIdr: integer('amount_idr').notNull(),
  bankOrWallet: text('bank_or_wallet').notNull(),
  accountRefEncrypted: text('account_ref_encrypted').notNull(),
  status: text('status').default('pending').notNull(), // 'pending' | 'approved' | 'paid' | 'rejected'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const vanContentReports = pgTable('van_content_reports', {
  id: serial('id').primaryKey(),
  reporterUserId: integer('reporter_user_id')
    .references(() => users.id, { onDelete: 'set null' }),
  targetType: text('target_type').notNull(), // 'video' | 'photo' | 'product' | 'comment' | 'user'
  targetId: integer('target_id').notNull(),
  reason: text('reason').notNull(),
  details: text('details').default('').notNull(),
  status: text('status').default('open').notNull(), // 'open' | 'reviewed' | 'removed' | 'dismissed'
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// GENVAR MUSIC WORLD — INTERNATIONAL MUSIC & STUDIO ECOSYSTEM
// ==========================================

export const musicSiteSettings = pgTable('music_site_settings', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name').default('GENVAR MUSIC WORLD').notNull(),
  slogan: text('slogan').default('Satu Dunia, Sejuta Musik, Satu Panggung Hiburan.').notNull(),
  parentCompany: text('parent_company').default('PT GENVAR WORLD').notNull(),
  primaryColor: text('primary_color').default('#D97706').notNull(),
  accentColor: text('accent_color').default('#0284C7').notNull(),
  heroBannerUrl: text('hero_banner_url')
    .default('/src/assets/images/music_world_hero_1795423641072.jpg')
    .notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  defaultAudioQuality: text('default_audio_quality').default('high').notNull(),
  customIconsJson: jsonb('custom_icons_json')
    .$type<Record<string, string>>()
    .default({})
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const musicCategories = pgTable('music_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  groupType: text('group_type').default('genre').notNull(), // 'genre' | 'regional'
  description: text('description').default('').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const musicCountries = pgTable('music_countries', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  languageLabel: text('language_label').default('').notNull(),
  traditionalStyle: text('traditional_style').default('').notNull(),
  modernScene: text('modern_scene').default('').notNull(),
  featuredGenres: text('featured_genres').default('').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const musicArtists = pgTable('music_artists', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  artistType: text('artist_type').default('singer').notNull(), // 'singer' | 'band' | 'dj' | 'creator' | 'orchestra'
  countryCode: text('country_code').default('ID').notNull(),
  genreSlug: text('genre_slug').default('pop-indonesia').notNull(),
  bio: text('bio').default('').notNull(),
  avatarUrl: text('avatar_url')
    .default('/src/assets/images/music_world_hero_1795423641072.jpg')
    .notNull(),
  followerCount: integer('follower_count').default(0).notNull(),
  isVerified: boolean('is_verified').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicAlbums = pgTable('music_albums', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  artistId: integer('artist_id').references(() => musicArtists.id, { onDelete: 'set null' }),
  artistName: text('artist_name').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  genreSlug: text('genre_slug').default('pop-indonesia').notNull(),
  releaseYear: text('release_year').default('2026').notNull(),
  coverUrl: text('cover_url')
    .default('/src/assets/images/music_world_hero_1795423641072.jpg')
    .notNull(),
  licenseType: text('license_type').default('Lisensi Resmi Studio PT GENVAR WORLD').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicTracks = pgTable('music_tracks', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  artistName: text('artist_name').notNull(),
  albumTitle: text('album_title').default('Single Resmi').notNull(),
  categorySlug: text('category_slug').default('pop-indonesia').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  regionLabel: text('region_label').default('Nasional').notNull(),
  bpm: integer('bpm').default(118).notNull(),
  musicalKey: text('musical_key').default('C Major').notNull(),
  durationSec: integer('duration_sec').default(90).notNull(),
  coverUrl: text('cover_url')
    .default('/src/assets/images/music_world_hero_1795423641072.jpg')
    .notNull(),
  audioUrl: text('audio_url').default('').notNull(),
  synthPreset: text('synth_preset').default('pop_groove').notNull(),
  lyricsJson: jsonb('lyrics_json')
    .$type<Array<{ timeSec: number; line: string }>>()
    .default([])
    .notNull(),
  licenseStatus: text('license_status').default('official_studio').notNull(), // 'official_studio' | 'creative_commons' | 'user_licensed'
  licenseOwner: text('license_owner').default('PT GENVAR WORLD Studio').notNull(),
  allowOffline: boolean('allow_offline').default(true).notNull(),
  isFeaturedToday: boolean('is_featured_today').default(false).notNull(),
  isEditorPick: boolean('is_editor_pick').default(false).notNull(),
  isTrending: boolean('is_trending').default(false).notNull(),
  isKaraokeReady: boolean('is_karaoke_ready').default(true).notNull(),
  playsCount: integer('plays_count').default(0).notNull(),
  likesCount: integer('likes_count').default(0).notNull(),
  uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicPlaylists = pgTable('music_playlists', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'cascade' }),
  ownerName: text('owner_name').default('Kurator GENVAR MUSIC').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  isPublic: boolean('is_public').default(true).notNull(),
  isOfficial: boolean('is_official').default(false).notNull(),
  trackIdsJson: jsonb('track_ids_json').$type<number[]>().default([]).notNull(),
  coverUrl: text('cover_url')
    .default('/src/assets/images/music_world_hero_1795423641072.jpg')
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicFavorites = pgTable('music_favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  trackId: integer('track_id')
    .references(() => musicTracks.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicTrackLikes = pgTable('music_track_likes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  trackId: integer('track_id')
    .references(() => musicTracks.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicPlayHistory = pgTable('music_play_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  trackId: integer('track_id')
    .references(() => musicTracks.id, { onDelete: 'cascade' })
    .notNull(),
  playedAt: timestamp('played_at').defaultNow().notNull(),
});

export const musicArtistFollows = pgTable('music_artist_follows', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  artistId: integer('artist_id')
    .references(() => musicArtists.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicRecordings = pgTable('music_recordings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').default('Pengguna GENVAR').notNull(),
  title: text('title').notNull(),
  sourceType: text('source_type').default('microphone').notNull(), // 'karaoke' | 'instrument' | 'dj_mix' | 'microphone' | 'video_karaoke'
  trackId: integer('track_id').references(() => musicTracks.id, { onDelete: 'set null' }),
  mimeType: text('mime_type').default('audio/webm').notNull(),
  durationSec: integer('duration_sec').default(0).notNull(),
  mediaDataUrl: text('media_data_url').notNull(),
  isPublic: boolean('is_public').default(false).notNull(),
  likesCount: integer('likes_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicKaraokeRooms = pgTable('music_karaoke_rooms', {
  id: serial('id').primaryKey(),
  roomCode: text('room_code').notNull().unique(),
  title: text('title').notNull(),
  trackId: integer('track_id').references(() => musicTracks.id, { onDelete: 'set null' }),
  hostUserId: integer('host_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  hostName: text('host_name').default('Host Karaoke').notNull(),
  isCompetition: boolean('is_competition').default(false).notNull(),
  participantsJson: jsonb('participants_json')
    .$type<Array<{ userId: number; name: string; score: number }>>()
    .default([])
    .notNull(),
  isLive: boolean('is_live').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicInstruments = pgTable('music_instruments', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  family: text('family').default('keyboard').notNull(),
  originLabel: text('origin_label').default('Internasional').notNull(),
  description: text('description').default('').notNull(),
  isEnabled: boolean('is_enabled').default(true).notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
});

export const musicComments = pgTable('music_comments', {
  id: serial('id').primaryKey(),
  targetType: text('target_type').default('track').notNull(), // 'track' | 'recording'
  targetId: integer('target_id').notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').notNull(),
  content: text('content').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicReports = pgTable('music_reports', {
  id: serial('id').primaryKey(),
  reporterUserId: integer('reporter_user_id').references(() => users.id, { onDelete: 'set null' }),
  targetType: text('target_type').notNull(),
  targetId: integer('target_id').notNull(),
  reason: text('reason').notNull(),
  details: text('details').default('').notNull(),
  status: text('status').default('open').notNull(),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const musicUserPreferences = pgTable('music_user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  themeMode: text('theme_mode').default('dark').notNull(),
  accentColor: text('accent_color').default('#D97706').notNull(),
  bgStyle: text('bg_style').default('concert').notNull(),
  audioQuality: text('audio_quality').default('high').notNull(),
  language: text('language').default('id').notNull(),
  eqPresetJson: jsonb('eq_preset_json')
    .$type<{ bass: number; lowMid: number; mid: number; highMid: number; treble: number }>()
    .default({ bass: 2, lowMid: 0, mid: 0, highMid: 1, treble: 2 })
    .notNull(),
  notificationsEnabled: boolean('notifications_enabled').default(true).notNull(),
  isProfilePublic: boolean('is_profile_public').default(true).notNull(),
  micGain: integer('mic_gain').default(100).notNull(),
  cameraAllowed: boolean('camera_allowed').default(false).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ========================
// GENVAR MUSLIM CENTER (PT GENVAR WORLD)
// ========================
export const muslimSiteSettings = pgTable('muslim_site_settings', {
  id: serial('id').primaryKey(),
  brandName: text('brand_name').default('GENVAR MUSLIM CENTER').notNull(),
  subtitle: text('subtitle')
    .default('Pusat Ibadah, Al-Qur\'an, Dakwah & Sejarah Peradaban Islam PT GENVAR WORLD')
    .notNull(),
  parentCompany: text('parent_company').default('PT GENVAR WORLD').notNull(),
  primaryColor: text('primary_color').default('#059669').notNull(),
  accentColor: text('accent_color').default('#D97706').notNull(),
  heroBannerUrl: text('hero_banner_url')
    .default('/src/assets/images/muslim_hero_mosque_1795425286441.jpg')
    .notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  customIconsJson: jsonb('custom_icons_json')
    .$type<Record<string, string>>()
    .default({})
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const muslimCategories = pgTable('muslim_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  sectionGroup: text('section_group').default('ceramah').notNull(),
  description: text('description').default('').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const muslimPrayersGuide = pgTable('muslim_prayers_guide', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  categoryType: text('category_type').default('wajib').notNull(),
  rakaatInfo: text('rakaat_info').default('2 Rakaat').notNull(),
  summary: text('summary').default('').notNull(),
  stepsJson: jsonb('steps_json')
    .$type<Array<{ stepNo: number; movement: string; arabic: string; latin: string; translation: string }>>()
    .default([])
    .notNull(),
  beginnerGuide: text('beginner_guide').default('').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
});

export const muslimNgajiLessons = pgTable('muslim_ngaji_lessons', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  levelGroup: text('level_group').default('iqra').notNull(),
  title: text('title').notNull(),
  arabicSample: text('arabic_sample').default('').notNull(),
  latinSample: text('latin_sample').default('').notNull(),
  pronunciationTip: text('pronunciation_tip').default('').notNull(),
  explanation: text('explanation').default('').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
});

export const muslimAudioMedia = pgTable('muslim_audio_media', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  mediaKind: text('media_kind').default('ceramah').notNull(), // 'adzan' | 'tilawah' | 'ceramah' | 'shalawat'
  categorySlug: text('category_slug').default('ceramah-harian').notNull(),
  title: text('title').notNull(),
  speakerOrQari: text('speaker_or_qari').default('Tim Kajian PT GENVAR WORLD').notNull(),
  sourceAttribution: text('source_attribution').default('').notNull(),
  description: text('description').default('').notNull(),
  transcript: text('transcript').default('').notNull(),
  audioUrl: text('audio_url').default('').notNull(),
  videoUrl: text('video_url').default('').notNull(),
  durationLabel: text('duration_label').default('05:00').notNull(),
  isVerifiedSource: boolean('is_verified_source').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const muslimDuas = pgTable('muslim_duas', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  categoryName: text('category_name').default('Doa Harian').notNull(),
  title: text('title').notNull(),
  arabicText: text('arabic_text').notNull(),
  latinText: text('latin_text').notNull(),
  translationId: text('translation_id').notNull(),
  sourceRef: text('source_ref').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
});

export const muslimHadiths = pgTable('muslim_hadiths', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  collectionName: text('collection_name').default('Sahih Bukhari').notNull(),
  topicCategory: text('topic_category').default('Akhlak').notNull(),
  hadithNumber: text('hadith_number').default('').notNull(),
  gradeStatus: text('grade_status').default('Sahih').notNull(),
  arabicText: text('arabic_text').default('').notNull(),
  translationId: text('translation_id').notNull(),
  narratorInfo: text('narrator_info').default('').notNull(),
  notes: text('notes').default('').notNull(),
});

export const muslimHistory = pgTable('muslim_history', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  eraGroup: text('era_group').default('para_nabi').notNull(), // 'para_nabi' | 'sirah_nabi' | 'peradaban_islam'
  chronologyOrder: integer('chronology_order').default(1).notNull(),
  title: text('title').notNull(),
  periodLabel: text('period_label').default('').notNull(),
  keyFigures: text('key_figures').default('').notNull(),
  locationLabel: text('location_label').default('').notNull(),
  summary: text('summary').notNull(),
  historicalReference: text('historical_reference').notNull(),
  authenticityNote: text('authenticity_note').default('Riwayat Mu\'tamad / Rujukan Sejarah Islam').notNull(),
});

export const muslimAsmaulHusna = pgTable('muslim_asmaul_husna', {
  id: serial('id').primaryKey(),
  number: integer('number').notNull().unique(),
  arabic: text('arabic').notNull(),
  latin: text('latin').notNull(),
  meaningId: text('meaning_id').notNull(),
  explanation: text('explanation').default('').notNull(),
});

export const muslimKidsQuizzes = pgTable('muslim_kids_quizzes', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  categoryName: text('category_name').default('Kisah Nabi').notNull(),
  question: text('question').notNull(),
  optionsJson: jsonb('options_json').$type<string[]>().default([]).notNull(),
  correctIndex: integer('correct_index').default(0).notNull(),
  explanation: text('explanation').default('').notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
});

export const muslimUserPreferences = pgTable('muslim_user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  cityLabel: text('city_label').default('Jakarta, Indonesia').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  latitude: doublePrecision('latitude').default(-6.2088).notNull(),
  longitude: doublePrecision('longitude').default(106.8456).notNull(),
  calculationMethod: integer('calculation_method').default(20).notNull(),
  timeZone: text('time_zone').default('Asia/Jakarta').notNull(),
  tuneOffsets: text('tune_offsets').default('0,0,0,0,0,0,0,0,0').notNull(),
  adzanEnabled: boolean('adzan_enabled').default(true).notNull(),
  selectedMuadzin: text('selected_muadzin').default('mekah').notNull(),
  silentMode: boolean('silent_mode').default(false).notNull(),
  adzanVolume: integer('adzan_volume').default(80).notNull(),
  fontSizePx: integer('font_size_px').default(26).notNull(),
  nightReadMode: boolean('night_read_mode').default(true).notNull(),
  lastReadSurah: integer('last_read_surah').default(1).notNull(),
  lastReadAyah: integer('last_read_ayah').default(1).notNull(),
  favoritesJson: jsonb('favorites_json').$type<string[]>().default([]).notNull(),
  historyJson: jsonb('history_json')
    .$type<Array<{ kind: string; id: string; title: string; visitedAt: string }>>()
    .default([])
    .notNull(),
  notificationsEnabled: boolean('notifications_enabled').default(true).notNull(),
  languageCode: text('language_code').default('id').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const muslimTasbihHistory = pgTable('muslim_tasbih_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  dhikrLabel: text('dhikr_label').notNull(),
  arabicText: text('arabic_text').default('').notNull(),
  targetCount: integer('target_count').default(33).notNull(),
  completedCount: integer('completed_count').default(0).notNull(),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const muslimReports = pgTable('muslim_reports', {
  id: serial('id').primaryKey(),
  reporterUserId: integer('reporter_user_id').references(() => users.id, { onDelete: 'set null' }),
  targetType: text('target_type').notNull(),
  targetId: integer('target_id').notNull(),
  reason: text('reason').notNull(),
  details: text('details').default('').notNull(),
  status: text('status').default('open').notNull(),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// GENVAR BEAUTY STUDIO (PT GENVAR WORLD)
// ========================
export const beautySettings = pgTable('beauty_settings', {
  id: serial('id').primaryKey(),
  moduleKey: text('module_key').default('genvar_beauty').notNull().unique(),
  isPermanentCore: boolean('is_permanent_core').default(true).notNull(),
  brandName: text('brand_name').default('GENVAR BEAUTY STUDIO').notNull(),
  tagline: text('tagline').default('THE COMPLETE WORLD OF BEAUTY').notNull(),
  slogan: text('slogan').default('BEAUTY IS ART, CONFIDENCE IS POWER.').notNull(),
  parentCompany: text('parent_company').default('PT GENVAR WORLD — GJTV TELEVISIÓN HD').notNull(),
  royalBlueColor: text('royal_blue_color').default('#1D4ED8').notNull(),
  electricBlueColor: text('electric_blue_color').default('#2563EB').notNull(),
  softPinkColor: text('soft_pink_color').default('#F472B6').notNull(),
  elegantPurpleColor: text('elegant_purple_color').default('#7C3AED').notNull(),
  silverColor: text('silver_color').default('#E2E8F0').notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  mascotName: text('mascot_name').default('AURA BELLA').notNull(),
  mascotEnabled: boolean('mascot_enabled').default(true).notNull(),
  promoBannerText: text('promo_banner_text')
    .default('PT GENVAR WORLD OFFICIAL BEAUTY STORE · Curated Skincare, Makeup, Hair & Salon Pro Equipment')
    .notNull(),
  heroImageUrl: text('hero_image_url')
    .default('/assets/aistudio/629e00c7-b6a3-472f-bbfd-cea8254eddf7_e7a21108.jpeg')
    .notNull(),
  secondaryHeroImageUrl: text('secondary_hero_image_url')
    .default('/assets/aistudio/8826a59a-f4fe-4762-bc3a-28a125eb8209_bb47706f.jpeg')
    .notNull(),
  heroSlidesJson: jsonb('hero_slides_json')
    .$type<
      Array<{
        id: string;
        eyebrow: string;
        title: string;
        subtitle: string;
        ctaLabel: string;
        targetTab: string;
        imageUrl: string;
        accentColor: string;
      }>
    >()
    .default([])
    .notNull(),
  motionEnabled: boolean('motion_enabled').default(true).notNull(),
  motionSpeed: text('motion_speed').default('normal').notNull(),
  motionPreset: text('motion_preset').default('editorial').notNull(),
  tilt3dEnabled: boolean('tilt_3d_enabled').default(true).notNull(),
  backgroundStyle: text('background_style').default('porcelain_royal').notNull(),
  customIconsJson: jsonb('custom_icons_json').$type<Record<string, string>>().default({}).notNull(),
  savedDesignsJson: jsonb('saved_designs_json')
    .$type<
      Array<{
        id: string;
        title: string;
        templateType: 'poster' | 'catalog' | 'banner' | 'logo';
        headline: string;
        subheadline: string;
        primaryColor: string;
        accentColor: string;
        bgColor: string;
        photoUrl: string;
        iconKey: string;
        fontStyle: 'serif' | 'display' | 'sans';
        animationStyle: 'editorial' | 'aurora' | '3d-float' | 'minimal';
        updatedAt: string;
      }>
    >()
    .default([])
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const beautyCategories = pgTable('beauty_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  sectionGroup: text('section_group').default('skincare').notNull(),
  description: text('description').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  iconName: text('icon_name').default('sparkles').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const beautyProducts = pgTable('beauty_products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  categorySlug: text('category_slug').notNull(),
  sectionGroup: text('section_group').default('skincare').notNull(),
  name: text('name').notNull(),
  brand: text('brand').default('GENVAR ATELIER').notNull(),
  description: text('description').default('').notNull(),
  priceIdr: integer('price_idr').default(149000).notNull(),
  originalPriceIdr: integer('original_price_idr').default(189000).notNull(),
  stock: integer('stock').default(25).notNull(),
  rating: doublePrecision('rating').default(4.9).notNull(),
  reviewCount: integer('review_count').default(120).notNull(),
  badgeText: text('badge_text').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  usageGuide: text('usage_guide').default('').notNull(),
  keyIngredients: text('key_ingredients').default('').notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const beautyEquipment = pgTable('beauty_equipment', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  categoryName: text('category_name').default('Facial & Skin Device').notNull(),
  name: text('name').notNull(),
  brand: text('brand').default('GENVAR PRO TOOLS').notNull(),
  description: text('description').default('').notNull(),
  priceIdr: integer('price_idr').default(450000).notNull(),
  stock: integer('stock').default(15).notNull(),
  powerSpec: text('power_spec').default('USB-C / 220V Certified').notNull(),
  usageGuide: text('usage_guide').default('').notNull(),
  safetyNote: text('safety_note').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  isProfessionalGrade: boolean('is_professional_grade').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const beautyServices = pgTable('beauty_services', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  serviceCategory: text('service_category').notNull(),
  title: text('title').notNull(),
  specialistName: text('specialist_name').notNull(),
  specialistRole: text('specialist_role').default('Senior Stylist & Therapist').notNull(),
  durationMinutes: integer('duration_minutes').default(60).notNull(),
  priceIdr: integer('price_idr').default(250000).notNull(),
  availableSlotsJson: jsonb('available_slots_json').$type<string[]>().default([]).notNull(),
  description: text('description').default('').notNull(),
  procedureSteps: text('procedure_steps').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  rating: doublePrecision('rating').default(4.9).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const beautyOrders = pgTable('beauty_orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  customerPhone: text('customer_phone').notNull(),
  shippingAddress: text('shipping_address').default('').notNull(),
  orderType: text('order_type').default('shop').notNull(),
  itemsJson: jsonb('items_json')
    .$type<
      Array<{
        itemType: 'product' | 'equipment' | 'service';
        itemId: number;
        name: string;
        unitPriceIdr: number;
        quantity: number;
        bookingDate?: string;
        bookingSlot?: string;
      }>
    >()
    .default([])
    .notNull(),
  totalAmountIdr: integer('total_amount_idr').default(0).notNull(),
  paymentMethod: text('payment_method').default('cod').notNull(),
  paymentStatus: text('payment_status').default('cod_pending').notNull(),
  fulfillmentStatus: text('fulfillment_status').default('confirmed').notNull(),
  gatewayProvider: text('gateway_provider').default('manual_cod').notNull(),
  notes: text('notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const beautyGallery = pgTable('beauty_gallery', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  categorySlug: text('category_slug').default('foto-kecantikan').notNull(),
  mediaKind: text('media_kind').default('photo').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  mediaUrl: text('media_url').notNull(),
  thumbnailUrl: text('thumbnail_url').default('').notNull(),
  uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  uploadedByName: text('uploaded_by_name').default('GENVAR Editorial').notNull(),
  isApproved: boolean('is_approved').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const beautyTutorials = pgTable('beauty_tutorials', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  trackSlug: text('track_slug').default('skincare').notNull(),
  title: text('title').notNull(),
  level: text('level').default('Pemula - Mahir').notNull(),
  durationLabel: text('duration_label').default('12 Menit').notNull(),
  instructorName: text('instructor_name').default('Tim Edukasi GENVAR BEAUTY').notNull(),
  summary: text('summary').default('').notNull(),
  stepsJson: jsonb('steps_json').$type<string[]>().default([]).notNull(),
  videoUrl: text('video_url').default('').notNull(),
  thumbnailUrl: text('thumbnail_url').default('').notNull(),
  articleBody: text('article_body').default('').notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const beautyFavorites = pgTable('beauty_favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  itemType: text('item_type').notNull(),
  itemId: integer('item_id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const beautyUsers = pgTable('beauty_users', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  displayName: text('display_name').default('').notNull(),
  email: text('email').default('').notNull(),
  skinType: text('skin_type').default('Normal / Kombinasi').notNull(),
  hairType: text('hair_type').default('Normal').notNull(),
  beautyGoals: text('beauty_goals').default('Brightening & Barrier Care').notNull(),
  roleTier: text('role_tier').default('member').notNull(),
  totalOrders: integer('total_orders').default(0).notNull(),
  designerProjectsJson: jsonb('designer_projects_json')
    .$type<
      Array<{
        id: string;
        title: string;
        templateType: 'poster' | 'catalog' | 'banner' | 'logo';
        headline: string;
        subheadline: string;
        primaryColor: string;
        accentColor: string;
        bgColor: string;
        photoUrl: string;
        iconKey: string;
        fontStyle: 'serif' | 'display' | 'sans';
        animationStyle: 'editorial' | 'aurora' | '3d-float' | 'minimal';
        updatedAt: string;
      }>
    >()
    .default([])
    .notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ========================
// GENVAR WEDDING (PT GENVAR WORLD — 16 Tables)
// ========================
export const weddingSettings = pgTable('wedding_settings', {
  id: serial('id').primaryKey(),
  moduleKey: text('module_key').default('genvar_wedding').notNull().unique(),
  brandName: text('brand_name').default('GENVAR WEDDING').notNull(),
  slogan: text('slogan').default('YOUR LOVE, YOUR STORY, YOUR FOREVER.').notNull(),
  parentCompany: text('parent_company').default('PT GENVAR WORLD — GJTV TELEVISIÓN HD').notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  heroBannerUrl: text('hero_banner_url').default('/assets/aistudio/Screenshot_20261125-092841_bfd23eb7.png').notNull(),
  royalBlueColor: text('royal_blue_color').default('#1D4ED8').notNull(),
  champagneGoldColor: text('champagne_gold_color').default('#D4AF37').notNull(),
  emeraldColor: text('emerald_color').default('#059669').notNull(),
  softPinkColor: text('soft_pink_color').default('#F472B6').notNull(),
  motionEnabled: boolean('motion_enabled').default(true).notNull(),
  floatingPetalsEnabled: boolean('floating_petals_enabled').default(true).notNull(),
  customLanguagesJson: jsonb('custom_languages_json')
    .$type<Array<{ code: string; name: string; rtl?: boolean; strings: Record<string, string> }>>()
    .default([])
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const weddingTemplates = pgTable('wedding_templates', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').default('Luxury').notNull(),
  cultureOrigin: text('culture_origin').default('International').notNull(),
  tagline: text('tagline').default('').notNull(),
  description: text('description').default('').notNull(),
  previewImageUrl: text('preview_image_url').default('').notNull(),
  paletteJson: jsonb('palette_json')
    .$type<{
      primary: string;
      secondary: string;
      gold: string;
      bg: string;
      surface: string;
      text: string;
      accent: string;
    }>()
    .default({
      primary: '#1D4ED8',
      secondary: '#FFFFFF',
      gold: '#D4AF37',
      bg: '#FAF8F5',
      surface: '#FFFFFF',
      text: '#0F172A',
      accent: '#059669',
    })
    .notNull(),
  fontFamily: text('font_family').default('Playfair Display').notNull(),
  ornamentStyle: text('ornament_style').default('floral_gold').notNull(),
  animationPreset: text('animation_preset').default('floating_petals').notNull(),
  isPremium: boolean('is_premium').default(false).notNull(),
  priceIdr: integer('price_idr').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
});

export const weddingProfiles = pgTable('wedding_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  groomName: text('groom_name').notNull(),
  groomParents: text('groom_parents').default('').notNull(),
  groomInstagram: text('groom_instagram').default('').notNull(),
  brideName: text('bride_name').notNull(),
  brideParents: text('bride_parents').default('').notNull(),
  brideInstagram: text('bride_instagram').default('').notNull(),
  coupleTagline: text('couple_tagline').default('With love & gratitude').notNull(),
  loveStoryJson: jsonb('love_story_json')
    .$type<Array<{ year: string; title: string; story: string }>>()
    .default([])
    .notNull(),
  groomPhotoUrl: text('groom_photo_url').default('').notNull(),
  bridePhotoUrl: text('bride_photo_url').default('').notNull(),
  couplePhotoUrl: text('couple_photo_url').default('').notNull(),
  preweddingVideoUrl: text('prewedding_video_url').default('').notNull(),
  preferredLanguage: text('preferred_language').default('id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const weddingInvitations = pgTable('wedding_invitations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  profileId: integer('profile_id').references(() => weddingProfiles.id, { onDelete: 'set null' }),
  templateSlug: text('template_slug').default('elegant-gold-wedding').notNull(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  openingGreeting: text('opening_greeting')
    .default('Dengan memohon rahmat dan ridho Tuhan Yang Maha Esa, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri hari bahagia kami.')
    .notNull(),
  akadDate: text('akad_date').default('2027-06-20').notNull(),
  akadTime: text('akad_time').default('08:00 - 10:00 WIB').notNull(),
  akadVenue: text('akad_venue').default('Grand Ballroom PT GENVAR WORLD').notNull(),
  akadAddress: text('akad_address').default('Jakarta Pusat, Indonesia').notNull(),
  resepsiDate: text('resepsi_date').default('2027-06-20').notNull(),
  resepsiTime: text('resepsi_time').default('11:00 - 14:00 WIB').notNull(),
  resepsiVenue: text('resepsi_venue').default('Grand Ballroom PT GENVAR WORLD').notNull(),
  resepsiAddress: text('resepsi_address').default('Jakarta Pusat, Indonesia').notNull(),
  latitude: doublePrecision('latitude').default(-6.2088).notNull(),
  longitude: doublePrecision('longitude').default(106.8456).notNull(),
  dressCodeJson: jsonb('dress_code_json').$type<string[]>().default(['#FFFFFF', '#D4AF37', '#1D4ED8', '#059669']).notNull(),
  rundownJson: jsonb('rundown_json')
    .$type<Array<{ time: string; title: string; iconKey: string; notes: string }>>()
    .default([])
    .notNull(),
  musicTrackKey: text('music_track_key').default('romantic_piano_waltz').notNull(),
  customMusicUrl: text('custom_music_url').default('').notNull(),
  customColorsJson: jsonb('custom_colors_json').$type<Record<string, string>>().default({}).notNull(),
  decor3dConfigJson: jsonb('decor_3d_config_json')
    .$type<{
      presetName: string;
      themeColor: string;
      goldAccent: string;
      flowerColor: string;
      lightWarmth: number;
      lightIntensity: number;
      stageScale: number;
      flowerDensity: number;
      backdropStyle: 'royal_arch' | 'gebyok_jawa' | 'garden_pergola' | 'modern_crystal';
      cameraPreset: 'overview' | 'pelaminan' | 'aisle' | 'aerial';
    }>()
    .default({
      presetName: 'Royal Champagne Arch',
      themeColor: '#1D4ED8',
      goldAccent: '#D4AF37',
      flowerColor: '#F9A8D4',
      lightWarmth: 0.7,
      lightIntensity: 1.2,
      stageScale: 1,
      flowerDensity: 12,
      backdropStyle: 'royal_arch',
      cameraPreset: 'overview',
    })
    .notNull(),
  giftAccountsJson: jsonb('gift_accounts_json')
    .$type<Array<{ bankName: string; accountName: string; accountNumber: string }>>()
    .default([])
    .notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  isSampleDemo: boolean('is_sample_demo').default(false).notNull(),
  viewsCount: integer('views_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const weddingEvents = pgTable('wedding_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  invitationId: integer('invitation_id').references(() => weddingInvitations.id, { onDelete: 'set null' }),
  eventType: text('event_type').default('Akad Nikah').notNull(),
  title: text('title').notNull(),
  eventDate: text('event_date').default('').notNull(),
  eventTime: text('event_time').default('').notNull(),
  venueName: text('venue_name').default('').notNull(),
  budgetLimitIdr: integer('budget_limit_idr').default(0).notNull(),
  budgetSpentIdr: integer('budget_spent_idr').default(0).notNull(),
  checklistJson: jsonb('checklist_json').$type<Array<{ id: string; label: string; done: boolean }>>().default([]).notNull(),
  tasksJson: jsonb('tasks_json')
    .$type<Array<{ id: string; task: string; assignee: string; due: string; done: boolean }>>()
    .default([])
    .notNull(),
  needsJson: jsonb('needs_json')
    .$type<Array<{ item: string; qty: string; estCostIdr: number }>>()
    .default([])
    .notNull(),
  vendorAssignmentsJson: jsonb('vendor_assignments_json')
    .$type<Array<{ vendorName: string; category: string; phone: string }>>()
    .default([])
    .notNull(),
  reminderDaysBefore: integer('reminder_days_before').default(7).notNull(),
  status: text('status').default('planned').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingGuests = pgTable('wedding_guests', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  invitationId: integer('invitation_id')
    .references(() => weddingInvitations.id, { onDelete: 'cascade' })
    .notNull(),
  guestName: text('guest_name').notNull(),
  familyGroup: text('family_group').default('Keluarga & Sahabat').notNull(),
  phoneNumber: text('phone_number').default('').notNull(),
  email: text('email').default('').notNull(),
  vipTier: text('vip_tier').default('Regular').notNull(),
  inviteToken: text('invite_token').notNull().unique(),
  rsvpStatus: text('rsvp_status').default('pending').notNull(),
  attendeesCount: integer('attendees_count').default(1).notNull(),
  checkedIn: boolean('checked_in').default(false).notNull(),
  checkedInAt: timestamp('checked_in_at'),
  whatsappSent: boolean('whatsapp_sent').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingRsvp = pgTable('wedding_rsvp', {
  id: serial('id').primaryKey(),
  invitationId: integer('invitation_id')
    .references(() => weddingInvitations.id, { onDelete: 'cascade' })
    .notNull(),
  guestId: integer('guest_id').references(() => weddingGuests.id, { onDelete: 'set null' }),
  guestName: text('guest_name').notNull(),
  attendanceStatus: text('attendance_status').default('hadir').notNull(),
  guestsCount: integer('guests_count').default(1).notNull(),
  eventChoice: text('event_choice').default('Akad & Resepsi').notNull(),
  notes: text('notes').default('').notNull(),
  checkinToken: text('checkin_token').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingVendors = pgTable('wedding_vendors', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  slug: text('slug').notNull().unique(),
  categorySlug: text('category_slug').notNull(),
  businessName: text('business_name').notNull(),
  city: text('city').default('Jakarta').notNull(),
  tagline: text('tagline').default('').notNull(),
  description: text('description').default('').notNull(),
  priceStartIdr: integer('price_start_idr').default(2500000).notNull(),
  rating: doublePrecision('rating').default(4.9).notNull(),
  reviewCount: integer('review_count').default(0).notNull(),
  portfolioJson: jsonb('portfolio_json').$type<string[]>().default([]).notNull(),
  contactPhone: text('contact_phone').default('').notNull(),
  contactEmail: text('contact_email').default('').notNull(),
  coverImageUrl: text('cover_image_url').default('').notNull(),
  isVerifiedPartner: boolean('is_verified_partner').default(true).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingServices = pgTable('wedding_services', {
  id: serial('id').primaryKey(),
  vendorId: integer('vendor_id')
    .references(() => weddingVendors.id, { onDelete: 'cascade' })
    .notNull(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  categorySlug: text('category_slug').notNull(),
  description: text('description').default('').notNull(),
  priceIdr: integer('price_idr').default(5000000).notNull(),
  durationLabel: text('duration_label').default('Full Day Event').notNull(),
  inclusionsJson: jsonb('inclusions_json').$type<string[]>().default([]).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
});

export const weddingBookings = pgTable('wedding_bookings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  vendorId: integer('vendor_id')
    .references(() => weddingVendors.id, { onDelete: 'cascade' })
    .notNull(),
  serviceId: integer('service_id').references(() => weddingServices.id, { onDelete: 'set null' }),
  invitationId: integer('invitation_id').references(() => weddingInvitations.id, { onDelete: 'set null' }),
  bookingCode: text('booking_code').notNull().unique(),
  eventDate: text('event_date').notNull(),
  venueCity: text('venue_city').default('Jakarta').notNull(),
  notes: text('notes').default('').notNull(),
  totalPriceIdr: integer('total_price_idr').default(0).notNull(),
  bookingStatus: text('booking_status').default('pending_vendor').notNull(),
  paymentStatus: text('payment_status').default('unpaid').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingPayments = pgTable('wedding_payments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  invitationId: integer('invitation_id').references(() => weddingInvitations.id, { onDelete: 'set null' }),
  bookingId: integer('booking_id').references(() => weddingBookings.id, { onDelete: 'set null' }),
  paymentKind: text('payment_kind').default('amplop_digital').notNull(),
  senderOrPayerName: text('sender_or_payer_name').notNull(),
  amountIdr: integer('amount_idr').default(0).notNull(),
  paymentMethod: text('payment_method').default('bank_transfer_manual').notNull(),
  gatewayProvider: text('gateway_provider').default('manual_confirmation').notNull(),
  referenceCode: text('reference_code').notNull().unique(),
  proofNoteOrUrl: text('proof_note_or_url').default('').notNull(),
  paymentStatus: text('payment_status').default('awaiting_confirmation').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingGalleries = pgTable('wedding_galleries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  invitationId: integer('invitation_id').references(() => weddingInvitations.id, { onDelete: 'cascade' }),
  mediaKind: text('media_kind').default('photo').notNull(),
  title: text('title').notNull(),
  caption: text('caption').default('').notNull(),
  mediaUrl: text('media_url').notNull(),
  thumbnailUrl: text('thumbnail_url').default('').notNull(),
  filterPresetJson: jsonb('filter_preset_json')
    .$type<{ brightness?: number; contrast?: number; saturate?: number; sepia?: number; frame?: string }>()
    .default({})
    .notNull(),
  musicKey: text('music_key').default('romantic_piano_waltz').notNull(),
  isPublic: boolean('is_public').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingMessages = pgTable('wedding_messages', {
  id: serial('id').primaryKey(),
  invitationId: integer('invitation_id')
    .references(() => weddingInvitations.id, { onDelete: 'cascade' })
    .notNull(),
  senderName: text('sender_name').notNull(),
  relationship: text('relationship').default('Sahabat & Keluarga').notNull(),
  message: text('message').notNull(),
  isApproved: boolean('is_approved').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingReviews = pgTable('wedding_reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  vendorId: integer('vendor_id')
    .references(() => weddingVendors.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerName: text('reviewer_name').notNull(),
  rating: integer('rating').default(5).notNull(),
  comment: text('comment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const weddingSubscriptions = pgTable('wedding_subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  planSlug: text('plan_slug').notNull(),
  planName: text('plan_name').notNull(),
  planType: text('plan_type').default('couple_package').notNull(),
  priceIdr: integer('price_idr').default(0).notNull(),
  featuresJson: jsonb('features_json').$type<string[]>().default([]).notNull(),
  status: text('status').default('active').notNull(),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at'),
});

export const weddingLiveStreams = pgTable('wedding_live_streams', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  invitationId: integer('invitation_id').references(() => weddingInvitations.id, { onDelete: 'set null' }),
  streamKey: text('stream_key').notNull().unique(),
  title: text('title').notNull(),
  streamUrl: text('stream_url').default('').notNull(),
  privacyMode: text('privacy_mode').default('private_family').notNull(),
  accessCode: text('access_code').default('').notNull(),
  isLive: boolean('is_live').default(false).notNull(),
  replayUrl: text('replay_url').default('').notNull(),
  chatHistoryJson: jsonb('chat_history_json')
    .$type<Array<{ id: string; sender: string; text: string; createdAt: string }>>()
    .default([])
    .notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ========================
// GENVAR FUTURE & SUCCESS CENTER (PT GENVAR WORLD — 14 Tables)
// ========================
export const futureSettings = pgTable('future_settings', {
  id: serial('id').primaryKey(),
  moduleKey: text('module_key').default('genvar_future').notNull().unique(),
  brandName: text('brand_name').default('GENVAR FUTURE & SUCCESS CENTER').notNull(),
  slogan: text('slogan').default('ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.').notNull(),
  parentCompany: text('parent_company').default('PT GENVAR WORLD — GJTV TELEVISIÓN HD').notNull(),
  primaryColor: text('primary_color').default('#1D4ED8').notNull(),
  electricBlueColor: text('electric_blue_color').default('#2563EB').notNull(),
  emeraldColor: text('emerald_color').default('#059669').notNull(),
  themePreset: text('theme_preset').default('royal_navy_future').notNull(),
  customCategoriesJson: jsonb('custom_categories_json')
    .$type<Array<{ id: string; group: 'planner' | 'knowledge' | 'collection' | 'calendar'; name: string; color: string }>>()
    .default([])
    .notNull(),
  customMenusJson: jsonb('custom_menus_json')
    .$type<Array<{ id: string; label: string; targetModule: string; iconName: string; isActive: boolean }>>()
    .default([])
    .notNull(),
  customChartsJson: jsonb('custom_charts_json')
    .$type<Array<{ id: string; title: string; metricSource: string; chartMode: '3d' | '2d'; color: string; isActive: boolean }>>()
    .default([])
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futureCustomModules = pgTable('future_custom_modules', {
  id: serial('id').primaryKey(),
  moduleSlug: text('module_slug').notNull().unique(),
  title: text('title').notNull(),
  subtitle: text('subtitle').default('').notNull(),
  iconName: text('icon_name').default('sparkles').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  primaryColor: text('primary_color').default('#1D4ED8').notNull(),
  themeStyle: text('theme_style').default('glass_navy').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  roleAccess: text('role_access').default('all').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  isPublished: boolean('is_published').default(false).notNull(),
  pagesJson: jsonb('pages_json')
    .$type<
      Array<{
        id: string;
        title: string;
        description: string;
        features: Array<{
          id: string;
          title: string;
          kind: 'text' | 'checklist' | 'metric_card' | 'link_box' | 'embed_note';
          body: string;
          accentColor: string;
          actionUrl?: string;
        }>;
      }>
    >()
    .default([])
    .notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futureDreams = pgTable('future_dreams', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  category: text('category').default('Future').notNull(),
  photoUrl: text('photo_url').default('').notNull(),
  targetMilestone: text('target_milestone').default('').notNull(),
  deadlineDate: text('deadline_date').default('').notNull(),
  progressPercent: integer('progress_percent').default(0).notNull(),
  status: text('status').default('active').notNull(),
  journeyNotes: text('journey_notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futurePlans = pgTable('future_plans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').default('Life').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  targetDate: text('target_date').default('').notNull(),
  priority: text('priority').default('medium').notNull(),
  status: text('status').default('planned').notNull(),
  milestonesJson: jsonb('milestones_json')
    .$type<Array<{ id: string; label: string; done: boolean }>>()
    .default([])
    .notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futureBusinessItems = pgTable('future_business_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  entryKind: text('entry_kind').default('business_plan').notNull(),
  title: text('title').notNull(),
  industry: text('industry').default('Umum').notNull(),
  capitalIdr: integer('capital_idr').default(0).notNull(),
  revenueIdr: integer('revenue_idr').default(0).notNull(),
  expenseIdr: integer('expense_idr').default(0).notNull(),
  salesTargetIdr: integer('sales_target_idr').default(0).notNull(),
  marketingStrategy: text('marketing_strategy').default('').notNull(),
  customerNotes: text('customer_notes').default('').notNull(),
  productsJson: jsonb('products_json')
    .$type<Array<{ name: string; priceIdr: number; costIdr: number; unit: string }>>()
    .default([])
    .notNull(),
  growthNotes: text('growth_notes').default('').notNull(),
  isTemplate: boolean('is_template').default(false).notNull(),
  recordMonth: text('record_month').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futureFinancialRecords = pgTable('future_financial_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recordType: text('record_type').default('income').notNull(),
  category: text('category').default('Operasional').notNull(),
  title: text('title').notNull(),
  amountIdr: integer('amount_idr').default(0).notNull(),
  recordDate: text('record_date').default('').notNull(),
  dueDate: text('due_date').default('').notNull(),
  notes: text('notes').default('').notNull(),
  isSettled: boolean('is_settled').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futureKnowledgeItems = pgTable('future_knowledge_items', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  summary: text('summary').default('').notNull(),
  body: text('body').notNull(),
  mediaType: text('media_type').default('article').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  authorName: text('author_name').default('Redaksi PT GENVAR WORLD').notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const futureCalendarEvents = pgTable('future_calendar_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  eventCategory: text('event_category').default('activity').notNull(),
  eventDate: text('event_date').notNull(),
  eventTime: text('event_time').default('09:00').notNull(),
  timezone: text('timezone').default('Asia/Jakarta').notNull(),
  reminderMinutesBefore: integer('reminder_minutes_before').default(30).notNull(),
  notes: text('notes').default('').notNull(),
  isDone: boolean('is_done').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const futureProductivityEntries = pgTable('future_productivity_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  entryType: text('entry_type').default('todo').notNull(),
  title: text('title').notNull(),
  content: text('content').default('').notNull(),
  priority: text('priority').default('medium').notNull(),
  dueDate: text('due_date').default('').notNull(),
  isCompleted: boolean('is_completed').default(false).notNull(),
  completedAt: timestamp('completed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const futureSkillsProgress = pgTable('future_skills_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  trackSlug: text('track_slug').notNull(),
  completedLessonsJson: jsonb('completed_lessons_json').$type<string[]>().default([]).notNull(),
  quizScore: integer('quiz_score').default(0).notNull(),
  passed: boolean('passed').default(false).notNull(),
  certificateCode: text('certificate_code').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futureCollectionBoxes = pgTable('future_collection_boxes', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  category: text('category').default('Ide').notNull(),
  description: text('description').default('').notNull(),
  color: text('color').default('#1D4ED8').notNull(),
  isFavorite: boolean('is_favorite').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futureCollectionItems = pgTable('future_collection_items', {
  id: serial('id').primaryKey(),
  boxId: integer('box_id')
    .references(() => futureCollectionBoxes.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  category: text('category').default('Ide').notNull(),
  content: text('content').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  documentUrl: text('document_url').default('').notNull(),
  documentName: text('document_name').default('').notNull(),
  isFavorite: boolean('is_favorite').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const futureCalculators = pgTable('future_calculators', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').default('Custom').notNull(),
  description: text('description').default('').notNull(),
  inputsJson: jsonb('inputs_json')
    .$type<Array<{ key: string; label: string; defaultVal: number; unit: string }>>()
    .default([])
    .notNull(),
  formulaExpr: text('formula_expr').notNull(),
  resultUnit: text('result_unit').default('IDR').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const futureDocuments = pgTable('future_documents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  docType: text('doc_type').default('Rencana sukses').notNull(),
  title: text('title').notNull(),
  content: text('content').default('').notNull(),
  aiDraft: text('ai_draft').default('').notNull(),
  shareToken: text('share_token').default('').notNull(),
  isPublicShared: boolean('is_public_shared').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ========================
// PT GENVAR WORLD — MEGA DIGITAL ECOSYSTEM TABLES
// ========================
export const megaModuleConfigs = pgTable('mega_module_configs', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  tagline: text('tagline').default('').notNull(),
  description: text('description').default('').notNull(),
  categoryGroup: text('category_group').default('Layanan & Digital').notNull(),
  iconKey: text('icon_key').default('sparkles').notNull(),
  customIconUrl: text('custom_icon_url').default('').notNull(),
  bannerUrl: text('banner_url').default('').notNull(),
  primaryColor: text('primary_color').default('#1D4ED8').notNull(),
  accentColor: text('accent_color').default('#059669').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  isEnabled: boolean('is_enabled').default(true).notNull(),
  isCorePermanent: boolean('is_core_permanent').default(true).notNull(),
  parentSlug: text('parent_slug').default('').notNull(),
  allowedRolesJson: jsonb('allowed_roles_json')
    .$type<string[]>()
    .default(['super_admin', 'admin_genvar_world', 'admin_gjtv', 'admin_modul', 'moderator', 'editor', 'mitra', 'user'])
    .notNull(),
  subcategoriesJson: jsonb('subcategories_json').$type<string[]>().default([]).notNull(),
  extraPagesJson: jsonb('extra_pages_json')
    .$type<Array<{ slug: string; title: string; template: 'catalog' | 'gallery' | 'article_hub' | 'booking_desk' | 'community_board'; summary: string }>>()
    .default([])
    .notNull(),
  settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().default({}).notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const megaModuleRecords = pgTable('mega_module_records', {
  id: serial('id').primaryKey(),
  moduleSlug: text('module_slug').notNull(),
  recordKind: text('record_kind').default('catalog').notNull(),
  category: text('category').default('Umum').notNull(),
  subcategory: text('subcategory').default('').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').default('').notNull(),
  description: text('description').default('').notNull(),
  amountValue: doublePrecision('amount_value').default(0).notNull(),
  currency: text('currency').default('IDR').notNull(),
  locationLabel: text('location_label').default('').notNull(),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  mediaUrl: text('media_url').default('').notNull(),
  videoUrl: text('video_url').default('').notNull(),
  externalUrl: text('external_url').default('').notNull(),
  status: text('status').default('active').notNull(),
  isPrivate: boolean('is_private').default(false).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  ownerName: text('owner_name').default('PT GENVAR WORLD').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const megaNotifications = pgTable('mega_notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  category: text('category').default('announcement').notNull(),
  moduleSlug: text('module_slug').default('').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  actionUrl: text('action_url').default('').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const megaCloudFiles = pgTable('mega_cloud_files', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  folderName: text('folder_name').default('My Drive').notNull(),
  fileName: text('file_name').notNull(),
  fileKind: text('file_kind').default('document').notNull(),
  mimeType: text('mime_type').default('application/octet-stream').notNull(),
  sizeBytes: integer('size_bytes').default(0).notNull(),
  dataOrUrl: text('data_or_url').notNull(),
  isPrivate: boolean('is_private').default(true).notNull(),
  tags: text('tags').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const megaSpaceScenes = pgTable('mega_space_scenes', {
  id: serial('id').primaryKey(),
  sceneKind: text('scene_kind').default('avatar').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  roomSlug: text('room_slug').default('plaza_utama').notNull(),
  label: text('label').notNull(),
  posX: doublePrecision('pos_x').default(0).notNull(),
  posY: doublePrecision('pos_y').default(0).notNull(),
  posZ: doublePrecision('pos_z').default(0).notNull(),
  colorHex: text('color_hex').default('#2563EB').notNull(),
  message: text('message').default('').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const megaGlobalAppearance = pgTable('mega_global_appearance', {
  id: serial('id').primaryKey(),
  configKey: text('config_key').default('default').notNull().unique(),
  brandName: text('brand_name').default('PT GENVAR WORLD').notNull(),
  slogan: text('slogan').default('ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.').notNull(),
  parentCompany: text('parent_company').default('PT GENVAR WORLD — GJTV TELEVISIÓN HD').notNull(),
  companyEmail: text('company_email').default('genvarpr@gmail.com').notNull(),
  companyWebsite: text('company_website').default('https://genvarworld.com').notNull(),
  companyAddress: text('company_address').default('Jakarta, Indonesia — Global Digital Headquarters').notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  backgroundUrl: text('background_url').default('').notNull(),
  heroBannerUrl: text('hero_banner_url').default('/src/assets/images/gjtv_studio_hero_1794926039434.jpg').notNull(),
  themeMode: text('theme_mode').default('dark_navy').notNull(),
  royalBlueColor: text('royal_blue_color').default('#1D4ED8').notNull(),
  electricBlueColor: text('electric_blue_color').default('#2563EB').notNull(),
  emeraldGreenColor: text('emerald_green_color').default('#059669').notNull(),
  silverColor: text('silver_color').default('#E2E8F0').notNull(),
  fontFamily: text('font_family').default('Plus Jakarta Sans').notNull(),
  layoutMode: text('layout_mode').default('sidebar_classic').notNull(),
  customMenuJson: jsonb('custom_menu_json')
    .$type<Array<{ slug: string; label: string; visible: boolean }>>()
    .default([])
    .notNull(),
  customPagesJson: jsonb('custom_pages_json')
    .$type<Array<{ slug: string; title: string; content: string; published: boolean }>>()
    .default([])
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const megaWidgetPreferences = pgTable('mega_widget_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  widgetsJson: jsonb('widgets_json')
    .$type<
      Array<{
        id: string;
        title: string;
        kind: 'stats_3d' | 'module_counts' | 'clock_calendar' | 'activities' | 'quick_calc' | 'notifications';
        size: 'sm' | 'md' | 'lg';
        order: number;
        visible: boolean;
      }>
    >()
    .default([])
    .notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ========================
// PT GENVAR WORLD — PERMANENT MASTER EXPANSION TABLES
// ========================
export const expansionGenbumiSnapshots = pgTable('expansion_genbumi_snapshots', {
  id: serial('id').primaryKey(),
  snapshotKind: text('snapshot_kind').default('earthquake').notNull(), // 'earthquake' | 'weather' | 'space' | 'pin'
  sourceName: text('source_name').default('BMKG').notNull(),
  dataKind: text('data_kind').default('live').notNull(),
  title: text('title').notNull(),
  locationLabel: text('location_label').default('').notNull(),
  latitude: doublePrecision('latitude').default(0).notNull(),
  longitude: doublePrecision('longitude').default(0).notNull(),
  payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().default({}).notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  capturedAt: timestamp('captured_at').defaultNow().notNull(),
});

export const expansionGenlokerEntries = pgTable('expansion_genloker_entries', {
  id: serial('id').primaryKey(),
  entryKind: text('entry_kind').default('job').notNull(), // 'job' | 'government' | 'visa_guide' | 'cv_profile' | 'application'
  countryCode: text('country_code').default('ID').notNull(),
  countryName: text('country_name').default('Indonesia').notNull(),
  sector: text('sector').default('Swasta').notNull(),
  title: text('title').notNull(),
  organization: text('organization').default('').notNull(),
  educationLevel: text('education_level').default('Semua Lulusan').notNull(),
  experienceLevel: text('experience_level').default('Tanpa Pengalaman').notNull(),
  minAgeNote: text('min_age_note').default('Sesuai ketentuan hukum ketenagakerjaan').notNull(),
  salaryMonthly: doublePrecision('salary_monthly').default(0).notNull(),
  salaryCurrency: text('salary_currency').default('IDR').notNull(),
  summary: text('summary').default('').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  status: text('status').default('active').notNull(),
  isPrivate: boolean('is_private').default(false).notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const expansionBuildingProjects = pgTable('expansion_building_projects', {
  id: serial('id').primaryKey(),
  projectKind: text('project_kind').default('architecture').notNull(),
  category: text('category').default('Arsitektur Modern').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').default('').notNull(),
  description: text('description').default('').notNull(),
  areaSqm: doublePrecision('area_sqm').default(0).notNull(),
  estimatedCostIdr: doublePrecision('estimated_cost_idr').default(0).notNull(),
  currency: text('currency').default('IDR').notNull(),
  modelKey: text('model_key').default('skyscraper').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  isPrivate: boolean('is_private').default(false).notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const expansionVerifiedChecks = pgTable('expansion_verified_checks', {
  id: serial('id').primaryKey(),
  platformSlug: text('platform_slug').notNull(),
  platformName: text('platform_name').notNull(),
  accountHandle: text('account_handle').default('').notNull(),
  profileUrl: text('profile_url').default('').notNull(),
  accountType: text('account_type').default('personal').notNull(),
  verificationStatus: text('verification_status').default('Menunggu pemeriksaan').notNull(),
  evidenceNote: text('evidence_note').default('').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  checkedAt: timestamp('checked_at').defaultNow().notNull(),
});

export const expansionTrustScans = pgTable('expansion_trust_scans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  targetName: text('target_name').default('').notNull(),
  username: text('username').default('').notNull(),
  profileUrl: text('profile_url').default('').notNull(),
  websiteUrl: text('website_url').default('').notNull(),
  phoneInput: text('phone_input').default('').notNull(),
  riskLevel: text('risk_level').default('Perlu pemeriksaan lebih lanjut').notNull(),
  riskScore: integer('risk_score').default(0).notNull(),
  reasonsJson: jsonb('reasons_json').$type<string[]>().default([]).notNull(),
  indicatorsJson: jsonb('indicators_json').$type<string[]>().default([]).notNull(),
  protectionStepsJson: jsonb('protection_steps_json').$type<string[]>().default([]).notNull(),
  sourceLabel: text('source_label').default('Analisis Indikator Domain & Pola Lokal').notNull(),
  limitationNote: text('limitation_note').default('').notNull(),
  scannedAt: timestamp('scanned_at').defaultNow().notNull(),
});

export const expansionAccountHealthLogs = pgTable('expansion_account_health_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  logKind: text('log_kind').default('security_check').notNull(),
  platform: text('platform').default('YouTube').notNull(),
  title: text('title').notNull(),
  followersCount: integer('followers_count').default(0).notNull(),
  engagementRatePct: doublePrecision('engagement_rate_pct').default(0).notNull(),
  revenueAmountIdr: doublePrecision('revenue_amount_idr').default(0).notNull(),
  notes: text('notes').default('').notNull(),
  scheduledDate: text('scheduled_date').default('').notNull(),
  checklistJson: jsonb('checklist_json').$type<Record<string, boolean>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const expansionDeveloperAssets = pgTable('expansion_developer_assets', {
  id: serial('id').primaryKey(),
  assetKind: text('asset_kind').default('source_code').notNull(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').default('Core').notNull(),
  envVarName: text('env_var_name').default('').notNull(),
  connectionStatus: text('connection_status').default('BELUM TERHUBUNG').notNull(),
  codeOrConfig: text('code_or_config').default('').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const expansionAppDirectory = pgTable('expansion_app_directory', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').default('Produktivitas').notNull(),
  description: text('description').default('').notNull(),
  iconKey: text('icon_key').default('globe').notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  integrationStatus: text('integration_status').default('BELUM TERHUBUNG').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// MODUL 5 — GENVAR WORLD DRAMA & MOVIE CENTER
// ==========================================

export const entertainmentCategories = pgTable('entertainment_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  mediaKind: text('media_kind').default('drama').notNull(), // 'drama' | 'movie' | 'live'
  countryCode: text('country_code').default('').notNull(),
  description: text('description').default('').notNull(),
  subcategoriesJson: jsonb('subcategories_json').$type<string[]>().default([]).notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const entertainmentGenres = pgTable('entertainment_genres', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').default('').notNull(),
  accentHex: text('accent_hex').default('#2563EB').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const entertainmentDramas = pgTable('entertainment_dramas', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  subtitle: text('subtitle').default('').notNull(),
  synopsis: text('synopsis').default('').notNull(),
  categorySlug: text('category_slug').notNull(),
  subcategory: text('subcategory').default('').notNull(),
  country: text('country').default('Indonesia').notNull(),
  releaseYear: integer('release_year').default(2026).notNull(),
  genresJson: jsonb('genres_json').$type<string[]>().default([]).notNull(),
  castJson: jsonb('cast_json').$type<string[]>().default([]).notNull(),
  director: text('director').default('').notNull(),
  posterUrl: text('poster_url').default('').notNull(),
  bannerUrl: text('banner_url').default('').notNull(),
  trailerUrl: text('trailer_url').default('').notNull(),
  accessTier: text('access_tier').default('free').notNull(), // 'free' | 'premium' | 'vip'
  ratingAvg: doublePrecision('rating_avg').default(0).notNull(),
  ratingCount: integer('rating_count').default(0).notNull(),
  viewsCount: integer('views_count').default(0).notNull(),
  totalEpisodes: integer('total_episodes').default(0).notNull(),
  isDemo: boolean('is_demo').default(true).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  isOriginal: boolean('is_original').default(false).notNull(),
  isTrending: boolean('is_trending').default(false).notNull(),
  allowOfflineDownload: boolean('allow_offline_download').default(false).notNull(),
  licenseOwner: text('license_owner').default('PT GENVAR WORLD Studio').notNull(),
  status: text('status').default('published').notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const entertainmentMovies = pgTable('entertainment_movies', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  subtitle: text('subtitle').default('').notNull(),
  synopsis: text('synopsis').default('').notNull(),
  categorySlug: text('category_slug').notNull(),
  country: text('country').default('Indonesia').notNull(),
  releaseYear: integer('release_year').default(2026).notNull(),
  durationMin: integer('duration_min').default(95).notNull(),
  genresJson: jsonb('genres_json').$type<string[]>().default([]).notNull(),
  castJson: jsonb('cast_json').$type<string[]>().default([]).notNull(),
  director: text('director').default('').notNull(),
  posterUrl: text('poster_url').default('').notNull(),
  bannerUrl: text('banner_url').default('').notNull(),
  trailerUrl: text('trailer_url').default('').notNull(),
  videoUrl: text('video_url').default('').notNull(),
  hlsUrl: text('hls_url').default('').notNull(),
  dashUrl: text('dash_url').default('').notNull(),
  qualityUrlsJson: jsonb('quality_urls_json').$type<Record<string, string>>().default({}).notNull(),
  audioLanguagesJson: jsonb('audio_languages_json').$type<string[]>().default(['Indonesia']).notNull(),
  accessTier: text('access_tier').default('free').notNull(),
  ratingAvg: doublePrecision('rating_avg').default(0).notNull(),
  ratingCount: integer('rating_count').default(0).notNull(),
  viewsCount: integer('views_count').default(0).notNull(),
  isDemo: boolean('is_demo').default(true).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  isOriginal: boolean('is_original').default(false).notNull(),
  isTrending: boolean('is_trending').default(false).notNull(),
  allowOfflineDownload: boolean('allow_offline_download').default(false).notNull(),
  licenseOwner: text('license_owner').default('PT GENVAR WORLD Studio').notNull(),
  status: text('status').default('published').notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const entertainmentSeasons = pgTable('entertainment_seasons', {
  id: serial('id').primaryKey(),
  dramaId: integer('drama_id')
    .references(() => entertainmentDramas.id, { onDelete: 'cascade' })
    .notNull(),
  seasonNumber: integer('season_number').default(1).notNull(),
  title: text('title').default('Season 1').notNull(),
  synopsis: text('synopsis').default('').notNull(),
  releaseYear: integer('release_year').default(2026).notNull(),
  posterUrl: text('poster_url').default('').notNull(),
  episodeCount: integer('episode_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const entertainmentEpisodes = pgTable('entertainment_episodes', {
  id: serial('id').primaryKey(),
  dramaId: integer('drama_id')
    .references(() => entertainmentDramas.id, { onDelete: 'cascade' })
    .notNull(),
  seasonId: integer('season_id')
    .references(() => entertainmentSeasons.id, { onDelete: 'cascade' })
    .notNull(),
  episodeNumber: integer('episode_number').default(1).notNull(),
  title: text('title').notNull(),
  synopsis: text('synopsis').default('').notNull(),
  durationMin: integer('duration_min').default(45).notNull(),
  durationSec: integer('duration_sec').default(2700).notNull(),
  introEndSec: integer('intro_end_sec').default(8).notNull(),
  thumbnailUrl: text('thumbnail_url').default('').notNull(),
  videoUrl: text('video_url').default('').notNull(),
  hlsUrl: text('hls_url').default('').notNull(),
  dashUrl: text('dash_url').default('').notNull(),
  qualityUrlsJson: jsonb('quality_urls_json').$type<Record<string, string>>().default({}).notNull(),
  audioLanguagesJson: jsonb('audio_languages_json').$type<string[]>().default(['Indonesia']).notNull(),
  allowOfflineDownload: boolean('allow_offline_download').default(false).notNull(),
  isDemo: boolean('is_demo').default(true).notNull(),
  status: text('status').default('published').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const entertainmentSubtitles = pgTable('entertainment_subtitles', {
  id: serial('id').primaryKey(),
  targetType: text('target_type').default('episode').notNull(), // 'movie' | 'episode'
  movieId: integer('movie_id').references(() => entertainmentMovies.id, { onDelete: 'cascade' }),
  episodeId: integer('episode_id').references(() => entertainmentEpisodes.id, { onDelete: 'cascade' }),
  languageCode: text('language_code').default('id').notNull(),
  languageLabel: text('language_label').default('Bahasa Indonesia').notNull(),
  format: text('format').default('vtt').notNull(),
  vttContent: text('vtt_content').default('').notNull(),
  subtitleUrl: text('subtitle_url').default('').notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const entertainmentWatchHistory = pgTable('entertainment_watch_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  contentType: text('content_type').default('drama').notNull(), // 'drama' | 'movie' | 'live'
  dramaId: integer('drama_id').references(() => entertainmentDramas.id, { onDelete: 'cascade' }),
  episodeId: integer('episode_id').references(() => entertainmentEpisodes.id, { onDelete: 'cascade' }),
  movieId: integer('movie_id').references(() => entertainmentMovies.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  posterUrl: text('poster_url').default('').notNull(),
  seasonNumber: integer('season_number').default(1).notNull(),
  episodeNumber: integer('episode_number').default(1).notNull(),
  lastPositionSec: integer('last_position_sec').default(0).notNull(),
  durationSec: integer('duration_sec').default(0).notNull(),
  completed: boolean('completed').default(false).notNull(),
  watchedAt: timestamp('watched_at').defaultNow().notNull(),
});

export const entertainmentFavorites = pgTable('entertainment_favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  listType: text('list_type').default('favorite').notNull(), // 'favorite' | 'watchlist'
  contentType: text('content_type').default('drama').notNull(), // 'drama' | 'movie'
  dramaId: integer('drama_id').references(() => entertainmentDramas.id, { onDelete: 'cascade' }),
  movieId: integer('movie_id').references(() => entertainmentMovies.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  posterUrl: text('poster_url').default('').notNull(),
  genresJson: jsonb('genres_json').$type<string[]>().default([]).notNull(),
  releaseYear: integer('release_year').default(2026).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const entertainmentReviews = pgTable('entertainment_reviews', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').default('Member PT GENVAR WORLD').notNull(),
  contentType: text('content_type').default('drama').notNull(), // 'drama' | 'movie'
  dramaId: integer('drama_id').references(() => entertainmentDramas.id, { onDelete: 'cascade' }),
  movieId: integer('movie_id').references(() => entertainmentMovies.id, { onDelete: 'cascade' }),
  rating: integer('rating').default(5).notNull(),
  comment: text('comment').default('').notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const entertainmentLiveChannels = pgTable('entertainment_live_channels', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').default('Live TV').notNull(),
  description: text('description').default('').notNull(),
  posterUrl: text('poster_url').default('').notNull(),
  streamUrl: text('stream_url').default('').notNull(),
  hlsUrl: text('hls_url').default('').notNull(),
  scheduleTime: text('schedule_time').default('Setiap Hari · 24 Jam').notNull(),
  isLive: boolean('is_live').default(false).notNull(),
  isLicensed: boolean('is_licensed').default(true).notNull(),
  licenseOwner: text('license_owner').default('PT GENVAR WORLD — GJTV TELEVISIÓN HD').notNull(),
  accessTier: text('access_tier').default('free').notNull(),
  viewerCount: integer('viewer_count').default(0).notNull(),
  status: text('status').default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==============================================================================
// GENVAR TEHNOLOGI — CONNECTIVITY (INTERNET, PULSA, DATA, WIFI & LISTRIK)
// ==============================================================================

export const connectivityProviders = pgTable('connectivity_providers', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  providerType: text('provider_type').default('ppob_pulsa_data').notNull(),
  endpointUrl: text('endpoint_url').default('').notNull(),
  envVarName: text('env_var_name').default('').notNull(),
  encryptedSecret: text('encrypted_secret').default('').notNull(),
  hasConfiguredSecret: boolean('has_configured_secret').default(false).notNull(),
  connectionStatus: text('connection_status').default('BELUM TERHUBUNG').notNull(),
  autoRetryEnabled: boolean('auto_retry_enabled').default(true).notNull(),
  maxRetries: integer('max_retries').default(3).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  notes: text('notes').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const connectivityProducts = pgTable('connectivity_products', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').default('internet').notNull(),
  operatorName: text('operator_name').default('Telkomsel').notNull(),
  regionScope: text('region_scope').default('nasional').notNull(),
  regionDetail: text('region_detail').default('Seluruh Indonesia').notNull(),
  billingCycle: text('billing_cycle').default('bulanan').notNull(),
  speedMbps: integer('speed_mbps').default(50).notNull(),
  quotaLabel: text('quota_label').default('').notNull(),
  fupPolicy: text('fup_policy').default('').notNull(),
  validityDays: integer('validity_days').default(30).notNull(),
  baseCostIdr: integer('base_cost_idr').default(0).notNull(),
  profitMarginIdr: integer('profit_margin_idr').default(0).notNull(),
  sellingPriceIdr: integer('selling_price_idr').default(0).notNull(),
  isUnlimitedContract: boolean('is_unlimited_contract').default(false).notNull(),
  contractTier: text('contract_tier').default('').notNull(),
  specsJson: jsonb('specs_json').$type<string[]>().default([]).notNull(),
  spaceTargetsJson: jsonb('space_targets_json').$type<string[]>().default([]).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectivitySubscriptions = pgTable('connectivity_subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => connectivityProducts.id, {
    onDelete: 'set null',
  }),
  orderId: integer('order_id'),
  customerLabel: text('customer_label').default('').notNull(),
  targetNumberOrMeter: text('target_number_or_meter').default('').notNull(),
  planTitle: text('plan_title').notNull(),
  packageType: text('package_type').default('wifi_install').notNull(),
  speedMbps: integer('speed_mbps').default(50).notNull(),
  quotaTotalGb: integer('quota_total_gb').default(0).notNull(),
  quotaRemainingGb: integer('quota_remaining_gb').default(0).notNull(),
  fupStatus: text('fup_status').default('Normal (Belum Mencapai Batas FUP)').notNull(),
  status: text('status').default('pending_payment').notNull(),
  autoRenew: boolean('auto_renew').default(true).notNull(),
  monthlyFeeIdr: integer('monthly_fee_idr').default(0).notNull(),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectivityWifiRouters = pgTable('connectivity_wifi_routers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  subscriptionId: integer('subscription_id').references(
    () => connectivitySubscriptions.id,
    { onDelete: 'set null' }
  ),
  profileName: text('profile_name').default('WiFi Utama').notNull(),
  spaceType: text('space_type').default('Rumah').notNull(),
  ssidName: text('ssid_name').notNull(),
  wifiPasswordEnc: text('wifi_password_enc').default('').notNull(),
  securityProtocol: text('security_protocol').default('WPA2/WPA3').notNull(),
  bandMode: text('band_mode').default('Dual-Band 2.4GHz + 5GHz').notNull(),
  channelNumber: integer('channel_number').default(36).notNull(),
  signalStrengthPct: integer('signal_strength_pct').default(92).notNull(),
  signalDbm: integer('signal_dbm').default(-44).notNull(),
  maxMbps: integer('max_mbps').default(100).notNull(),
  maxDevices: integer('max_devices').default(24).notNull(),
  isConnected: boolean('is_connected').default(true).notNull(),
  routerModel: text('router_model').default('GENVAR Fiber WiFi 6 AX3000').notNull(),
  wanIpLabel: text('wan_ip_label').default('Menunggu Aktivasi ISP').notNull(),
  connectedDevicesJson: jsonb('connected_devices_json')
    .$type<Array<{ name: string; mac: string; ip: string; signalPct: number; connectedAt: string }>>()
    .default([])
    .notNull(),
  installationAddress: text('installation_address').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectivityOrders = pgTable('connectivity_orders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  orderCode: text('order_code').notNull().unique(),
  idempotencyKey: text('idempotency_key').notNull().unique(),
  category: text('category').default('pulsa').notNull(),
  productId: integer('product_id').references(() => connectivityProducts.id, {
    onDelete: 'set null',
  }),
  productTitle: text('product_title').notNull(),
  targetNumber: text('target_number').default('').notNull(),
  operatorName: text('operator_name').default('').notNull(),
  quantity: integer('quantity').default(1).notNull(),
  unitPriceIdr: integer('unit_price_idr').default(0).notNull(),
  baseCostIdr: integer('base_cost_idr').default(0).notNull(),
  profitIdr: integer('profit_idr').default(0).notNull(),
  totalAmountIdr: integer('total_amount_idr').default(0).notNull(),
  paymentMethod: text('payment_method').default('QRIS').notNull(),
  paymentStatus: text('payment_status').default('pending').notNull(),
  providerStatus: text('provider_status').default('unconnected').notNull(),
  providerRef: text('provider_ref').default('').notNull(),
  tokenCode: text('token_code').default('').notNull(),
  retryCount: integer('retry_count').default(0).notNull(),
  maxRetries: integer('max_retries').default(3).notNull(),
  gatewayProvider: text('gateway_provider').default('Manual / Belum Terhubung').notNull(),
  notes: text('notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const connectivityComplaints = pgTable('connectivity_complaints', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ticketCode: text('ticket_code').notNull().unique(),
  category: text('category').default('wifi_gangguan').notNull(),
  targetRef: text('target_ref').default('').notNull(),
  subject: text('subject').notNull(),
  description: text('description').default('').notNull(),
  priority: text('priority').default('normal').notNull(),
  status: text('status').default('open').notNull(),
  adminNote: text('admin_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==============================================================================
// GJ STUDIO — ULTIMATE CREATIVE & PRINT PRO (015)
// ==============================================================================

export const gjStudioTemplates = pgTable('gj_studio_templates', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').default('Corporate').notNull(),
  studioMode: text('studio_mode').default('logo').notNull(),
  subFormat: text('sub_format').default('Logo Perusahaan').notNull(),
  widthPx: integer('width_px').default(1200).notNull(),
  heightPx: integer('height_px').default(800).notNull(),
  paperFormat: text('paper_format').default('A4').notNull(),
  designJson: jsonb('design_json').$type<Record<string, unknown>>().default({}).notNull(),
  thumbnailSvg: text('thumbnail_svg').default('').notNull(),
  isSystemFree: boolean('is_system_free').default(true).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  isPublic: boolean('is_public').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gjStudioProjects = pgTable('gj_studio_projects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  projectCode: text('project_code').notNull().unique(),
  title: text('title').notNull(),
  studioMode: text('studio_mode').default('logo').notNull(),
  category: text('category').default('Logo Perusahaan').notNull(),
  subFormat: text('sub_format').default('').notNull(),
  widthPx: integer('width_px').default(1200).notNull(),
  heightPx: integer('height_px').default(800).notNull(),
  paperFormat: text('paper_format').default('A4').notNull(),
  colorSpace: text('color_space').default('RGB').notNull(),
  dpi: integer('dpi').default(300).notNull(),
  designJson: jsonb('design_json').$type<Record<string, unknown>>().default({}).notNull(),
  previewDataUrl: text('preview_data_url').default('').notNull(),
  isDraft: boolean('is_draft').default(true).notNull(),
  versionNumber: integer('version_number').default(1).notNull(),
  autosavedAt: timestamp('autosaved_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gjStudioRenderJobs = pgTable('gj_studio_render_jobs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  projectId: integer('project_id').references(() => gjStudioProjects.id, {
    onDelete: 'set null',
  }),
  jobCode: text('job_code').notNull().unique(),
  jobType: text('job_type').default('pdf_render').notNull(),
  inputSpec: text('input_spec').default('').notNull(),
  outputFormat: text('output_format').default('PDF').notNull(),
  outputWidth: integer('output_width').default(0).notNull(),
  outputHeight: integer('output_height').default(0).notNull(),
  fileSizeBytes: integer('file_size_bytes').default(0).notNull(),
  status: text('status').default('completed').notNull(),
  notes: text('notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==============================================================================
// PT GENVAR WORLD — MODULES 51 TO 70 PERMANENT EXPANSION (016)
// ==============================================================================

export const suiteModuleItems = pgTable('suite_module_items', {
  id: serial('id').primaryKey(),
  moduleSlug: text('module_slug').notNull(),
  category: text('category').default('Umum').notNull(),
  itemKind: text('item_kind').default('entry').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').default('').notNull(),
  summary: text('summary').default('').notNull(),
  body: text('body').default('').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  region: text('region').default('Indonesia').notNull(),
  periodLabel: text('period_label').default('').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  documentUrl: text('document_url').default('').notNull(),
  documentName: text('document_name').default('').notNull(),
  sourceName: text('source_name').default('PT GENVAR WORLD').notNull(),
  sourceUrl: text('source_url').default('').notNull(),
  verificationStatus: text('verification_status').default('verified_reference').notNull(),
  isPinned: boolean('is_pinned').default(false).notNull(),
  isPrivate: boolean('is_private').default(false).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  ownerEmail: text('owner_email').default('').notNull(),
  ownerName: text('owner_name').default('PT GENVAR WORLD').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const suiteUserFavorites = pgTable('suite_user_favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  moduleSlug: text('module_slug').notNull(),
  itemId: integer('item_id')
    .references(() => suiteModuleItems.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const suiteBrowserState = pgTable('suite_browser_state', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  stateKind: text('state_kind').default('history').notNull(),
  title: text('title').default('').notNull(),
  url: text('url').default('').notNull(),
  query: text('query').default('').notNull(),
  searchType: text('search_type').default('web').notNull(),
  isPrivateMode: boolean('is_private_mode').default(false).notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const suiteActivityLogs = pgTable('suite_activity_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  userEmail: text('user_email').default('guest').notNull(),
  moduleSlug: text('module_slug').notNull(),
  action: text('action').notNull(),
  targetTitle: text('target_title').default('').notNull(),
  details: text('details').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const suiteModuleSettings = pgTable('suite_module_settings', {
  id: serial('id').primaryKey(),
  moduleSlug: text('module_slug').notNull().unique(),
  displayName: text('display_name').default('').notNull(),
  tagline: text('tagline').default('').notNull(),
  accentColor: text('accent_color').default('#2563EB').notNull(),
  defaultView: text('default_view').default('grid').notNull(),
  showDisclaimer: boolean('show_disclaimer').default(true).notNull(),
  allowUserContributions: boolean('allow_user_contributions').default(true).notNull(),
  customHeaderUrl: text('custom_header_url').default('').notNull(),
  notes: text('notes').default('').notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==============================================================================
// GENVAR WORLD MASTER DESIGN STUDIO + GENVAR ENGINEERING WORLD & FUTURE TECH (017)
// ==============================================================================

export const masterStudioConfigs = pgTable('master_studio_configs', {
  id: serial('id').primaryKey(),
  versionNumber: integer('version_number').default(1).notNull(),
  isDraft: boolean('is_draft').default(true).notNull(),
  isPublished: boolean('is_published').default(false).notNull(),
  studioName: text('studio_name').default('GENVAR WORLD MASTER DESIGN STUDIO').notNull(),
  logoConfigJson: jsonb('logo_config_json').$type<Record<string, unknown>>().default({}).notNull(),
  backgroundConfigJson: jsonb('background_config_json').$type<Record<string, unknown>>().default({}).notNull(),
  colorThemeJson: jsonb('color_theme_json').$type<Record<string, unknown>>().default({}).notNull(),
  welcomeConfigJson: jsonb('welcome_config_json').$type<Record<string, unknown>>().default({}).notNull(),
  pageSectionsJson: jsonb('page_sections_json').$type<Record<string, unknown>>().default({}).notNull(),
  typographyJson: jsonb('typography_json').$type<Record<string, unknown>>().default({}).notNull(),
  buttonIconJson: jsonb('button_icon_json').$type<Record<string, unknown>>().default({}).notNull(),
  effects3dJson: jsonb('effects_3d_json').$type<Record<string, unknown>>().default({}).notNull(),
  videoEditorJson: jsonb('video_editor_json').$type<Record<string, unknown>>().default({}).notNull(),
  studioSettingsJson: jsonb('studio_settings_json').$type<Record<string, unknown>>().default({}).notNull(),
  notes: text('notes').default('').notNull(),
  authorUserId: integer('author_user_id').references(() => users.id, { onDelete: 'set null' }),
  authorEmail: text('author_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterStudioMedia = pgTable('master_studio_media', {
  id: serial('id').primaryKey(),
  folder: text('folder').default('Foto').notNull(),
  mediaKind: text('media_kind').default('image').notNull(),
  title: text('title').notNull(),
  fileName: text('file_name').default('').notNull(),
  mimeType: text('mime_type').default('image/png').notNull(),
  sizeBytes: integer('size_bytes').default(0).notNull(),
  mediaUrl: text('media_url').notNull(),
  tags: text('tags').default('').notNull(),
  isInUse: boolean('is_in_use').default(false).notNull(),
  usedInSlotsJson: jsonb('used_in_slots_json').$type<string[]>().default([]).notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  ownerEmail: text('owner_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const masterStudioSlideshows = pgTable('master_studio_slideshows', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  targetSlot: text('target_slot').default('homepage').notNull(),
  slidesJson: jsonb('slides_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  audioUrl: text('audio_url').default('').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  isTemplate: boolean('is_template').default(false).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarEngineeringProjects = pgTable('genvar_engineering_projects', {
  id: serial('id').primaryKey(),
  projectCode: text('project_code').notNull().unique(),
  centerSlug: text('center_slug').default('engineering_world').notNull(),
  category: text('category').default('Engineering').notNull(),
  title: text('title').notNull(),
  summary: text('summary').default('').notNull(),
  lifecycleStage: text('lifecycle_stage').default('IDEA').notNull(),
  isSimulationOnly: boolean('is_simulation_only').default(true).notNull(),
  safetyReviewed: boolean('safety_reviewed').default(false).notNull(),
  designSpecsJson: jsonb('design_specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  bomMaterialsJson: jsonb('bom_materials_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  energyAnalysisJson: jsonb('energy_analysis_json').$type<Record<string, unknown>>().default({}).notNull(),
  costEstimateIdr: doublePrecision('cost_estimate_idr').default(0).notNull(),
  prototypeNotes: text('prototype_notes').default('').notNull(),
  testingNotes: text('testing_notes').default('').notNull(),
  professionalReviewNotes: text('professional_review_notes').default('').notNull(),
  stageHistoryJson: jsonb('stage_history_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  ownerEmail: text('owner_email').default('').notNull(),
  ownerName: text('owner_name').default('PT GENVAR WORLD').notNull(),
  visibility: text('visibility').default('public').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarVehicleDesigns = pgTable('genvar_vehicle_designs', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  vehicleGroup: text('vehicle_group').notNull(),
  subType: text('sub_type').default('EV').notNull(),
  name: text('name').notNull(),
  powertrain: text('powertrain').default('Electric Motor').notNull(),
  batteryKwh: doublePrecision('battery_kwh').default(60).notNull(),
  motorKw: doublePrecision('motor_kw').default(150).notNull(),
  rangeKm: doublePrecision('range_km').default(420).notNull(),
  topSpeedKmh: doublePrecision('top_speed_kmh').default(180).notNull(),
  payloadKg: doublePrecision('payload_kg').default(500).notNull(),
  massKg: doublePrecision('mass_kg').default(1650).notNull(),
  dragCoeff: doublePrecision('drag_coeff').default(0.26).notNull(),
  zeroEmissionCapable: boolean('zero_emission_capable').default(true).notNull(),
  statusLabel: text('status_label').default('Digital Concept / Simulation').notNull(),
  specsJson: jsonb('specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  modelPreset: text('model_preset').default('car').notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarMachineCatalog = pgTable('genvar_machine_catalog', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  name: text('name').notNull(),
  functionSummary: text('function_summary').default('').notNull(),
  primaryMaterials: text('primary_materials').default('').notNull(),
  powerKw: doublePrecision('power_kw').default(5.5).notNull(),
  estCostIdr: doublePrecision('est_cost_idr').default(45000000).notNull(),
  maintenanceInterval: text('maintenance_interval').default('Setiap 500 jam operasi').notNull(),
  safetyStandard: text('safety_standard').default('ISO 12100 / Guarded Interlock').notNull(),
  componentsJson: jsonb('components_json').$type<string[]>().default([]).notNull(),
  modelPreset: text('model_preset').default('factory_machine').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarElectronicsDesigns = pgTable('genvar_electronics_designs', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  name: text('name').notNull(),
  architecture: text('architecture').default('').notNull(),
  voltageV: doublePrecision('voltage_v').default(5).notNull(),
  powerWatt: doublePrecision('power_watt').default(15).notNull(),
  pcbLayers: integer('pcb_layers').default(4).notNull(),
  componentsJson: jsonb('components_json').$type<string[]>().default([]).notNull(),
  specsJson: jsonb('specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarRoboticsProjects = pgTable('genvar_robotics_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  name: text('name').notNull(),
  dofCount: integer('dof_count').default(6).notNull(),
  actuatorType: text('actuator_type').default('Brushless Servo').notNull(),
  sensorsJson: jsonb('sensors_json').$type<string[]>().default([]).notNull(),
  controllerStack: text('controller_stack').default('ROS2 / Embedded RTOS').notNull(),
  payloadKg: doublePrecision('payload_kg').default(8).notNull(),
  batteryWh: doublePrecision('battery_wh').default(480).notNull(),
  statusLabel: text('status_label').default('Digital Kinematic Simulation').notNull(),
  programmingNotes: text('programming_notes').default('').notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarMaterialCatalog = pgTable('genvar_material_catalog', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  materialGroup: text('material_group').notNull(),
  name: text('name').notNull(),
  densityGCm3: doublePrecision('density_g_cm3').default(2.7).notNull(),
  tensileMpa: doublePrecision('tensile_mpa').default(310).notNull(),
  maxTempC: doublePrecision('max_temp_c').default(250).notNull(),
  thermalConductivity: doublePrecision('thermal_conductivity').default(160).notNull(),
  estCostIdrKg: doublePrecision('est_cost_idr_kg').default(85000).notNull(),
  sustainabilityNote: text('sustainability_note').default('').notNull(),
  applications: text('applications').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarSimulations = pgTable('genvar_simulations', {
  id: serial('id').primaryKey(),
  simCode: text('sim_code').notNull().unique(),
  simType: text('sim_type').notNull(),
  title: text('title').notNull(),
  inputsJson: jsonb('inputs_json').$type<Record<string, unknown>>().default({}).notNull(),
  outputsJson: jsonb('outputs_json').$type<Record<string, unknown>>().default({}).notNull(),
  assumptions: text('assumptions').default('Educational digital simulation model under idealized boundary assumptions.').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  userEmail: text('user_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarInventions = pgTable('genvar_inventions', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  title: text('title').notNull(),
  inventorName: text('inventor_name').default('PT GENVAR WORLD Lab').notNull(),
  conceptSummary: text('concept_summary').default('').notNull(),
  workingPrinciple: text('working_principle').default('').notNull(),
  lifecycleStage: text('lifecycle_stage').default('IDEA').notNull(),
  experimentLogsJson: jsonb('experiment_logs_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  attachmentsJson: jsonb('attachments_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  likesCount: integer('likes_count').default(0).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarEngineeringCourses = pgTable('genvar_engineering_courses', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  fieldName: text('field_name').notNull(),
  title: text('title').notNull(),
  level: text('level').default('Intermediate').notNull(),
  durationMin: integer('duration_min').default(45).notNull(),
  summary: text('summary').default('').notNull(),
  modulesJson: jsonb('modules_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  quizJson: jsonb('quiz_json').$type<Array<{ q: string; options: string[]; answerIndex: number }>>().default([]).notNull(),
  passingScore: integer('passing_score').default(70).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarCourseCertificates = pgTable('genvar_course_certificates', {
  id: serial('id').primaryKey(),
  certificateCode: text('certificate_code').notNull().unique(),
  courseId: integer('course_id').references(() => genvarEngineeringCourses.id, { onDelete: 'cascade' }).notNull(),
  courseTitle: text('course_title').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  recipientName: text('recipient_name').notNull(),
  quizScore: integer('quiz_score').notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
});

export const genvarProjectCollaborators = pgTable('genvar_project_collaborators', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id').references(() => genvarEngineeringProjects.id, { onDelete: 'cascade' }).notNull(),
  collaboratorEmail: text('collaborator_email').notNull(),
  collaboratorName: text('collaborator_name').default('').notNull(),
  roleTitle: text('role_title').default('Engineer Contributor').notNull(),
  status: text('status').default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarEngineeringMarketplace = pgTable('genvar_engineering_marketplace', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').notNull(),
  name: text('name').notNull(),
  manufacturer: text('manufacturer').default('Verified OEM Partner').notNull(),
  specsSummary: text('specs_summary').default('').notNull(),
  priceIdr: doublePrecision('price_idr').default(0).notNull(),
  stockStatus: text('stock_status').default('Available via Catalog Inquiry').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarSpacecraftProjects = pgTable('genvar_spacecraft_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  craftType: text('craft_type').default('Civilian Launch Vehicle').notNull(),
  name: text('name').notNull(),
  missionProfile: text('mission_profile').default('Earth Observation / Orbital Research').notNull(),
  propulsionType: text('propulsion_type').default('LOX / Methane Civilian Stage').notNull(),
  payloadLeoKg: doublePrecision('payload_leo_kg').default(1500).notNull(),
  deltaVMs: doublePrecision('delta_v_ms').default(9300).notNull(),
  lifecycleStage: text('lifecycle_stage').default('DESIGN').notNull(),
  safetyCompliance: text('safety_compliance').default('Civilian / Peaceful Space Exploration Only').notNull(),
  specsJson: jsonb('specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarSatelliteProjects = pgTable('genvar_satellite_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  orbitRegime: text('orbit_regime').default('LEO 550 km').notNull(),
  name: text('name').notNull(),
  purpose: text('purpose').default('Climate, Disaster Monitoring & Communications').notNull(),
  massKg: doublePrecision('mass_kg').default(120).notNull(),
  solarPowerW: doublePrecision('solar_power_w').default(320).notNull(),
  orbitalVelocityKms: doublePrecision('orbital_velocity_kms').default(7.59).notNull(),
  specsJson: jsonb('specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarEnergyProjects = pgTable('genvar_energy_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  energySource: text('energy_source').default('Solar PV + BESS').notNull(),
  name: text('name').notNull(),
  capacityKw: doublePrecision('capacity_kw').default(250).notNull(),
  storageKwh: doublePrecision('storage_kwh').default(500).notNull(),
  efficiencyPct: doublePrecision('efficiency_pct').default(21.5).notNull(),
  estCo2SavedTonsYr: doublePrecision('est_co2_saved_tons_yr').default(180).notNull(),
  lifecycleStage: text('lifecycle_stage').default('SIMULATION').notNull(),
  safetyNotes: text('safety_notes').default('Grid interconnection requires licensed electrical engineer & PLN SLO review.').notNull(),
  specsJson: jsonb('specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarSmartCityProjects = pgTable('genvar_smart_city_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  domainFocus: text('domain_focus').default('Smart Mobility & Grid').notNull(),
  name: text('name').notNull(),
  districtAreaKm2: doublePrecision('district_area_km2').default(12).notNull(),
  targetPopulation: integer('target_population').default(85000).notNull(),
  estPowerMw: doublePrecision('est_power_mw').default(42).notNull(),
  estWaterM3Day: doublePrecision('est_water_m3_day').default(14500).notNull(),
  lifecycleStage: text('lifecycle_stage').default('SIMULATION').notNull(),
  specsJson: jsonb('specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarMedicalTechnologyProjects = pgTable('genvar_medical_technology_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  deviceCategory: text('device_category').default('Patient Monitoring Concept').notNull(),
  name: text('name').notNull(),
  intendedUse: text('intended_use').default('Educational biomedical instrumentation concept (Non-Diagnostic)').notNull(),
  powerSpec: text('power_spec').default('5V DC Isolated Medical Grade').notNull(),
  regulatoryNote: text('regulatory_note').default('Concept only — NOT medically certified; requires clinical trials & Kemenkes/FDA approval.').notNull(),
  lifecycleStage: text('lifecycle_stage').default('DESIGN').notNull(),
  specsJson: jsonb('specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarAgriMachineryProjects = pgTable('genvar_agri_machinery_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  machineType: text('machine_type').default('Smart Tractor / Harvester').notNull(),
  name: text('name').notNull(),
  fieldCapacityHaHr: doublePrecision('field_capacity_ha_hr').default(1.8).notNull(),
  powertrain: text('powertrain').default('Hybrid Diesel-Electric / Solar Sensor').notNull(),
  workingWidthM: doublePrecision('working_width_m').default(2.4).notNull(),
  lifecycleStage: text('lifecycle_stage').default('SIMULATION').notNull(),
  specsJson: jsonb('specs_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarFutureTechnologyProjects = pgTable('genvar_future_technology_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  centerKey: text('center_key').notNull(),
  title: text('title').notNull(),
  summary: text('summary').default('').notNull(),
  lifecycleStage: text('lifecycle_stage').default('IDEA').notNull(),
  statusBadge: text('status_badge').default('Concept / Digital Simulation').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarEngineeringAssets = pgTable('genvar_engineering_assets', {
  id: serial('id').primaryKey(),
  assetCode: text('asset_code').notNull().unique(),
  centerSlug: text('center_slug').default('3d_design_studio').notNull(),
  title: text('title').notNull(),
  modelPreset: text('model_preset').default('car').notNull(),
  partsJson: jsonb('parts_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  materialConfigJson: jsonb('material_config_json').$type<Record<string, unknown>>().default({}).notNull(),
  thumbnailData: text('thumbnail_data').default('').notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  ownerEmail: text('owner_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarEngineeringDocuments = pgTable('genvar_engineering_documents', {
  id: serial('id').primaryKey(),
  docCode: text('doc_code').notNull().unique(),
  centerSlug: text('center_slug').default('engineering_world').notNull(),
  title: text('title').notNull(),
  docType: text('doc_type').default('Engineering Spec').notNull(),
  contentMd: text('content_md').default('').notNull(),
  safetyDisclaimer: text('safety_disclaimer').default('Conceptual / educational documentation. Professional PE review required prior to physical manufacturing.').notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarEngineeringCollaborations = pgTable('genvar_engineering_collaborations', {
  id: serial('id').primaryKey(),
  topicTitle: text('topic_title').notNull(),
  centerSlug: text('center_slug').default('engineering_world').notNull(),
  collabType: text('collab_type').default('Open Research Call').notNull(),
  description: text('description').default('').notNull(),
  neededSkills: text('needed_skills').default('').notNull(),
  organizerName: text('organizer_name').default('').notNull(),
  organizerEmail: text('organizer_email').default('').notNull(),
  status: text('status').default('open').notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==============================================================================
// GENVAR APP WORLD — GLOBAL APPLICATION CENTER (MIGRATION 018)
// ==============================================================================

export const genvarAppCategories = pgTable('genvar_app_categories', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  slug: text('slug').notNull().unique(),
  nameId: text('name_id').notNull(),
  nameEn: text('name_en').notNull(),
  description: text('description').default('').notNull(),
  navGroup: text('nav_group').default('general').notNull(),
  iconName: text('icon_name').default('Layers').notNull(),
  sortOrder: integer('sort_order').default(1).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarAppDevelopers = pgTable('genvar_app_developers', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  country: text('country').default('Global').notNull(),
  websiteUrl: text('website_url').default('').notNull(),
  supportEmail: text('support_email').default('').notNull(),
  isVerified: boolean('is_verified').default(true).notNull(),
  verificationNote: text('verification_note').default('Official third-party developer identity listed for directory reference.').notNull(),
  totalAppsCount: integer('total_apps_count').default(0).notNull(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarApps = pgTable('genvar_apps', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  tagline: text('tagline').default('').notNull(),
  description: text('description').default('').notNull(),
  categorySlug: text('category_slug').notNull(),
  categoryLabel: text('category_label').default('').notNull(),
  developerId: integer('developer_id').references(() => genvarAppDevelopers.id, { onDelete: 'set null' }),
  developerName: text('developer_name').notNull(),
  developerVerified: boolean('developer_verified').default(true).notNull(),
  iconUrl: text('icon_url').default('').notNull(),
  iconBgColor: text('icon_bg_color').default('#1E3A8A').notNull(),
  iconInitials: text('icon_initials').default('APP').notNull(),
  screenshotsJson: jsonb('screenshots_json').$type<string[]>().default([]).notNull(),
  platformsJson: jsonb('platforms_json').$type<string[]>().default(['Android', 'iPhone', 'Web']).notNull(),
  osCompatibilityJson: jsonb('os_compatibility_json').$type<Record<string, string>>().default({}).notNull(),
  versionLabel: text('version_label').default('1.0.0').notNull(),
  sizeLabel: text('size_label').default('Varies with device').notNull(),
  ageRating: text('age_rating').default('4+ / Everyone').notNull(),
  pricingType: text('pricing_type').default('free').notNull(),
  priceUsd: doublePrecision('price_usd').default(0).notNull(),
  priceLabel: text('price_label').default('Gratis').notNull(),
  countriesJson: jsonb('countries_json').$type<string[]>().default(['ID', 'US', 'SG', 'JP', 'GB', 'GLOBAL']).notNull(),
  languagesJson: jsonb('languages_json').$type<string[]>().default(['Indonesia', 'English']).notNull(),
  regionalNotes: text('regional_notes').default('Tersedia secara global mengikuti kebijakan toko aplikasi resmi masing-masing negara.').notNull(),
  officialWebsiteUrl: text('official_website_url').default('').notNull(),
  googlePlayUrl: text('google_play_url').default('').notNull(),
  appStoreUrl: text('app_store_url').default('').notNull(),
  desktopDownloadUrl: text('desktop_download_url').default('').notNull(),
  webAppUrl: text('web_app_url').default('').notNull(),
  officialApkUrl: text('official_apk_url').default('').notNull(),
  apkSafetyNote: text('apk_safety_note').default('').notNull(),
  sourceStatus: text('source_status').default('official_verified').notNull(),
  ownershipDisclaimer: text('ownership_disclaimer').default('Hak cipta, merek dagang, dan ikon resmi sepenuhnya milik pengembang terkait. PT GENVAR WORLD bertindak sebagai direktori terkurasi dengan tautan sumber resmi.').notNull(),
  permissionsJson: jsonb('permissions_json').$type<string[]>().default([]).notNull(),
  featuresJson: jsonb('features_json').$type<string[]>().default([]).notNull(),
  ratingAvg: doublePrecision('rating_avg').default(4.6).notNull(),
  ratingCount: integer('rating_count').default(1).notNull(),
  viewCount: integer('view_count').default(0).notNull(),
  isPopular: boolean('is_popular').default(false).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  isGenvarPick: boolean('is_genvar_pick').default(false).notNull(),
  isGenvarOfficial: boolean('is_genvar_official').default(false).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  lastUpdatedDate: text('last_updated_date').default('2026-11-20').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarAppFavorites = pgTable('genvar_app_favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  appId: integer('app_id').references(() => genvarApps.id, { onDelete: 'cascade' }).notNull(),
  folderName: text('folder_name').default('Favorit Utama').notNull(),
  listStatus: text('list_status').default('favorite').notNull(),
  personalNote: text('personal_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarAppReviews = pgTable('genvar_app_reviews', {
  id: serial('id').primaryKey(),
  appId: integer('app_id').references(() => genvarApps.id, { onDelete: 'cascade' }).notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  authorName: text('author_name').default('Pengguna GENVAR').notNull(),
  rating: integer('rating').default(5).notNull(),
  title: text('title').default('').notNull(),
  comment: text('comment').default('').notNull(),
  platformUsed: text('platform_used').default('Android').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarAppSubmissions = pgTable('genvar_app_submissions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  submitterEmail: text('submitter_email').default('').notNull(),
  appName: text('app_name').notNull(),
  developerName: text('developer_name').notNull(),
  categorySlug: text('category_slug').notNull(),
  tagline: text('tagline').default('').notNull(),
  description: text('description').default('').notNull(),
  iconUrl: text('icon_url').default('').notNull(),
  screenshotsJson: jsonb('screenshots_json').$type<string[]>().default([]).notNull(),
  platformsJson: jsonb('platforms_json').$type<string[]>().default(['Android']).notNull(),
  versionLabel: text('version_label').default('1.0.0').notNull(),
  sizeLabel: text('size_label').default('25 MB').notNull(),
  pricingType: text('pricing_type').default('free').notNull(),
  priceUsd: doublePrecision('price_usd').default(0).notNull(),
  officialWebsiteUrl: text('official_website_url').default('').notNull(),
  googlePlayUrl: text('google_play_url').default('').notNull(),
  appStoreUrl: text('app_store_url').default('').notNull(),
  desktopDownloadUrl: text('desktop_download_url').default('').notNull(),
  webAppUrl: text('web_app_url').default('').notNull(),
  permissionsJson: jsonb('permissions_json').$type<string[]>().default([]).notNull(),
  featuresJson: jsonb('features_json').$type<string[]>().default([]).notNull(),
  languagesJson: jsonb('languages_json').$type<string[]>().default(['Indonesia', 'English']).notNull(),
  countriesJson: jsonb('countries_json').$type<string[]>().default(['ID', 'GLOBAL']).notNull(),
  reviewStatus: text('review_status').default('pending_review').notNull(),
  adminNotes: text('admin_notes').default('').notNull(),
  approvedAppId: integer('approved_app_id').references(() => genvarApps.id, { onDelete: 'set null' }),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarAppUpdates = pgTable('genvar_app_updates', {
  id: serial('id').primaryKey(),
  appId: integer('app_id').references(() => genvarApps.id, { onDelete: 'cascade' }).notNull(),
  versionLabel: text('version_label').notNull(),
  releaseDate: text('release_date').notNull(),
  changelog: text('changelog').default('').notNull(),
  securityPatchNote: text('security_patch_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarAppReports = pgTable('genvar_app_reports', {
  id: serial('id').primaryKey(),
  appId: integer('app_id').references(() => genvarApps.id, { onDelete: 'set null' }),
  appName: text('app_name').notNull(),
  reporterUserId: integer('reporter_user_id').references(() => users.id, { onDelete: 'set null' }),
  reporterEmail: text('reporter_email').default('guest@genvar.world').notNull(),
  reasonCategory: text('reason_category').default('suspicious_link').notNull(),
  details: text('details').default('').notNull(),
  status: text('status').default('open').notNull(),
  resolutionNote: text('resolution_note').default('').notNull(),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarAppUserPreferences = pgTable('genvar_app_user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  preferredCountry: text('preferred_country').default('ID').notNull(),
  preferredLanguage: text('preferred_language').default('id').notNull(),
  preferredCurrency: text('preferred_currency').default('IDR').notNull(),
  preferredOs: text('preferred_os').default('all').notNull(),
  recentAppIdsJson: jsonb('recent_app_ids_json').$type<number[]>().default([]).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==============================================================================
// GENVAR URL WORLD — GLOBAL INTERNET & SMART LINK CENTER (MIGRATION 019)
// ==============================================================================

export const genvarLinkFolders = pgTable('genvar_link_folders', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description').default('').notNull(),
  colorHex: text('color_hex').default('#2563EB').notNull(),
  isSystem: boolean('is_system').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarLinks = pgTable('genvar_links', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  folderId: integer('folder_id').references(() => genvarLinkFolders.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  url: text('url').notNull(),
  domain: text('domain').default('').notNull(),
  category: text('category').default('Website').notNull(),
  country: text('country').default('GLOBAL').notNull(),
  language: text('language').default('Indonesia').notNull(),
  description: text('description').default('').notNull(),
  shortCode: text('short_code').unique(),
  faviconInitials: text('favicon_initials').default('URL').notNull(),
  faviconColor: text('favicon_color').default('#2563EB').notNull(),
  safetyStatus: text('safety_status').default('safe').notNull(),
  safetyNotes: text('safety_notes').default('').notNull(),
  isReachable: boolean('is_reachable').default(true).notNull(),
  lastCheckedAt: timestamp('last_checked_at'),
  isRecommended: boolean('is_recommended').default(false).notNull(),
  isFavorite: boolean('is_favorite').default(false).notNull(),
  isPublic: boolean('is_public').default(true).notNull(),
  ecosystemModuleId: text('ecosystem_module_id').default('').notNull(),
  visitCount: integer('visit_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarBookmarks = pgTable('genvar_bookmarks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title').notNull(),
  url: text('url').notNull(),
  category: text('category').default('Website').notNull(),
  folderName: text('folder_name').default('Bookmark Utama').notNull(),
  isHomepageShortcut: boolean('is_homepage_shortcut').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarBrowserHistory = pgTable('genvar_browser_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title').notNull(),
  url: text('url').notNull(),
  searchQuery: text('search_query').default('').notNull(),
  searchEngine: text('search_engine').default('Google').notNull(),
  visitType: text('visit_type').default('visit').notNull(),
  visitedAt: timestamp('visited_at').defaultNow().notNull(),
});

export const genvarDownloadHistory = pgTable('genvar_download_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  fileName: text('file_name').notNull(),
  fileUrl: text('file_url').notNull(),
  sourceDomain: text('source_domain').default('').notNull(),
  fileType: text('file_type').default('PDF').notNull(),
  fileSizeLabel: text('file_size_label').default('1.2 MB').notNull(),
  progressPct: integer('progress_pct').default(100).notNull(),
  status: text('status').default('completed').notNull(),
  safetyWarning: text('safety_warning').default('Sumber legal & terverifikasi.').notNull(),
  isUserCreated: boolean('is_user_created').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarPriceComparisons = pgTable('genvar_price_comparisons', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  sourceUrl: text('source_url').default('').notNull(),
  productName: text('product_name').notNull(),
  productImageUrl: text('product_image_url').default('').notNull(),
  variation: text('variation').default('').notNull(),
  detectedMarketplace: text('detected_marketplace').default('').notNull(),
  offersJson: jsonb('offers_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  verificationStatus: text('verification_status').default('api_unconnected').notNull(),
  currency: text('currency').default('IDR').notNull(),
  notes: text('notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarProductSearches = pgTable('genvar_product_searches', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  searchMode: text('search_mode').default('url').notNull(),
  queryText: text('query_text').default('').notNull(),
  sourceUrl: text('source_url').default('').notNull(),
  detectedProduct: text('detected_product').default('').notNull(),
  detectedCategory: text('detected_category').default('').notNull(),
  keywordsJson: jsonb('keywords_json').$type<string[]>().default([]).notNull(),
  aiSummary: text('ai_summary').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genvarUserPreferences = pgTable('genvar_user_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  countryCode: text('country_code').default('ID').notNull(),
  languageCode: text('language_code').default('id').notNull(),
  currencyCode: text('currency_code').default('IDR').notNull(),
  timezone: text('timezone').default('Asia/Jakarta').notNull(),
  defaultSearchEngine: text('default_search_engine').default('Google').notNull(),
  themeMode: text('theme_mode').default('dark').notNull(),
  desktopMode: boolean('desktop_mode').default(false).notNull(),
  privacyNoHistory: boolean('privacy_no_history').default(false).notNull(),
  homepageTitle: text('homepage_title').default('GENVAR DISCOVER').notNull(),
  homepageUrl: text('homepage_url').default('https://genvar.world').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarCreatorPages = pgTable('genvar_creator_pages', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  avatarUrl: text('avatar_url').default('').notNull(),
  themeColor: text('theme_color').default('#2563EB').notNull(),
  linksJson: jsonb('links_json').$type<Array<{ title: string; url: string; iconLabel?: string }>>().default([]).notNull(),
  isPublic: boolean('is_public').default(true).notNull(),
  viewCount: integer('view_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genvarAdminSettings = pgTable('genvar_admin_settings', {
  id: serial('id').primaryKey(),
  settingKey: text('setting_key').notNull().unique(),
  searchEnginesJson: jsonb('search_engines_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  marketplaceConnectorsJson: jsonb('marketplace_connectors_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  supportedCountriesJson: jsonb('supported_countries_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  supportedLanguagesJson: jsonb('supported_languages_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  announcements: text('announcements').default('').notNull(),
  dangerReportsJson: jsonb('danger_reports_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  updatedByEmail: text('updated_by_email').default('admin@genvar.world').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==============================================================================
// GENVAR GAME WORLD — GLOBAL GAMING UNIVERSE (MODULE 72 / MIGRATION 020)
// ==============================================================================

export const gameVersions = pgTable('game_versions', {
  id: serial('id').primaryKey(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'cascade' }).notNull(),
  versionLabel: text('version_label').default('1.0.0').notNull(),
  changelog: text('changelog').default('').notNull(),
  fileSizeMb: doublePrecision('file_size_mb').default(4.5).notNull(),
  htmlBundle: text('html_bundle').default('').notNull(),
  isLatest: boolean('is_latest').default(true).notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameProjects = pgTable('game_projects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  genre: text('genre').default('Racing').notNull(),
  engineType: text('engine_type').default('GENVAR WebGL/HTML5 Studio').notNull(),
  creationMode: text('creation_mode').default('manual').notNull(),
  aiPrompt: text('ai_prompt').default('').notNull(),
  designDocJson: jsonb('design_doc_json').$type<Record<string, unknown>>().default({}).notNull(),
  sceneConfigJson: jsonb('scene_config_json').$type<Record<string, unknown>>().default({}).notNull(),
  codeHtml: text('code_html').default('').notNull(),
  codeCss: text('code_css').default('').notNull(),
  codeJs: text('code_js').default('').notNull(),
  compiledHtml: text('compiled_html').default('').notNull(),
  audioConfigJson: jsonb('audio_config_json').$type<Record<string, unknown>>().default({}).notNull(),
  status: text('status').default('DRAFT').notNull(),
  publishedGameId: integer('published_game_id').references(() => games.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameAssets = pgTable('game_assets', {
  id: serial('id').primaryKey(),
  creatorUserId: integer('creator_user_id').references(() => users.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  assetType: text('asset_type').default('Template').notNull(),
  category: text('category').default('Game Templates').notNull(),
  description: text('description').default('').notNull(),
  previewUrl: text('preview_url').default('').notNull(),
  dataPayloadJson: jsonb('data_payload_json').$type<Record<string, unknown>>().default({}).notNull(),
  priceIdr: integer('price_idr').default(0).notNull(),
  isFree: boolean('is_free').default(true).notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  salesCount: integer('sales_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameImports = pgTable('game_imports', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  title: text('title').notNull(),
  importType: text('import_type').default('zip_html5').notNull(),
  originalFilename: text('original_filename').notNull(),
  fileSizeBytes: integer('file_size_bytes').default(0).notNull(),
  manifestJson: jsonb('manifest_json').$type<Record<string, unknown>>().default({}).notNull(),
  filesSummaryJson: jsonb('files_summary_json').$type<Array<{ path: string; size: number; type: string }>>().default([]).notNull(),
  securityScanStatus: text('security_scan_status').default('passed').notNull(),
  securityScanNotes: text('security_scan_notes').default('').notNull(),
  sandboxHtml: text('sandbox_html').default('').notNull(),
  copyrightConfirmed: boolean('copyright_confirmed').default(false).notNull(),
  status: text('status').default('READY').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameBuilds = pgTable('game_builds', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  projectId: integer('project_id').references(() => gameProjects.id, { onDelete: 'set null' }),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'set null' }),
  appName: text('app_name').notNull(),
  packageName: text('package_name').notNull(),
  versionName: text('version_name').default('1.0.0').notNull(),
  versionCode: integer('version_code').default(1).notNull(),
  buildTarget: text('build_target').default('APK').notNull(),
  permissionsJson: jsonb('permissions_json').$type<string[]>().default([]).notNull(),
  signingMode: text('signing_mode').default('debug_or_keystore_pending').notNull(),
  buildStatus: text('build_status').default('BUNDLE_READY_ANDROID_CLI_REQUIRED').notNull(),
  buildLogs: text('build_logs').default('').notNull(),
  downloadBundleUrl: text('download_bundle_url').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gamePublications = pgTable('game_publications', {
  id: serial('id').primaryKey(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'cascade' }).notNull().unique(),
  projectId: integer('project_id').references(() => gameProjects.id, { onDelete: 'set null' }),
  publisherUserId: integer('publisher_user_id').references(() => users.id, { onDelete: 'set null' }),
  permanentSlug: text('permanent_slug').notNull().unique(),
  status: text('status').default('UNDER REVIEW').notNull(),
  copyrightDeclared: boolean('copyright_declared').default(true).notNull(),
  privacyPolicyText: text('privacy_policy_text').default('').notNull(),
  reviewNotes: text('review_notes').default('').notNull(),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameReviews = pgTable('game_reviews', {
  id: serial('id').primaryKey(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'cascade' }).notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  gamerTag: text('gamer_tag').default('Player').notNull(),
  rating: integer('rating').default(5).notNull(),
  comment: text('comment').default('').notNull(),
  helpfulCount: integer('helpful_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameFavorites = pgTable('game_favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'cascade' }).notNull(),
  isWishlist: boolean('is_wishlist').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameLibrary = pgTable('game_library', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'cascade' }).notNull(),
  ownershipType: text('ownership_type').default('free_claim').notNull(),
  isDownloaded: boolean('is_downloaded').default(false).notNull(),
  installedVersion: text('installed_version').default('1.0.0').notNull(),
  lastPlayedAt: timestamp('last_played_at').defaultNow().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameProgress = pgTable('game_progress', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'cascade' }).notNull(),
  levelNumber: integer('level_number').default(1).notNull(),
  score: integer('score').default(0).notNull(),
  progressPct: integer('progress_pct').default(0).notNull(),
  stateJson: jsonb('state_json').$type<Record<string, unknown>>().default({}).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameAchievements = pgTable('game_achievements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'set null' }),
  badgeCode: text('badge_code').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  points: integer('points').default(50).notNull(),
  unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
});

export const gameOrders = pgTable('game_orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  itemsJson: jsonb('items_json').$type<Array<{ itemType: string; itemId: number; title: string; priceIdr: number }>>().default([]).notNull(),
  subtotalIdr: integer('subtotal_idr').default(0).notNull(),
  voucherCode: text('voucher_code').default('').notNull(),
  discountIdr: integer('discount_idr').default(0).notNull(),
  totalIdr: integer('total_idr').default(0).notNull(),
  currency: text('currency').default('IDR').notNull(),
  paymentMethod: text('payment_method').default('PT GENVAR Pay / Virtual Invoice').notNull(),
  status: text('status').default('paid_verified').notNull(),
  refundStatus: text('refund_status').default('none').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameTransactions = pgTable('game_transactions', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => gameOrders.id, { onDelete: 'set null' }),
  buyerUserId: integer('buyer_user_id').references(() => users.id, { onDelete: 'set null' }),
  creatorUserId: integer('creator_user_id').references(() => users.id, { onDelete: 'set null' }),
  itemType: text('item_type').default('game').notNull(),
  itemTitle: text('item_title').notNull(),
  grossIdr: integer('gross_idr').default(0).notNull(),
  platformFeeIdr: integer('platform_fee_idr').default(0).notNull(),
  creatorNetIdr: integer('creator_net_idr').default(0).notNull(),
  status: text('status').default('settled').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameCreatorProfiles = pgTable('game_creator_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  studioName: text('studio_name').notNull(),
  bio: text('bio').default('').notNull(),
  websiteUrl: text('website_url').default('').notNull(),
  country: text('country').default('Indonesia').notNull(),
  isVerified: boolean('is_verified').default(false).notNull(),
  supportEmail: text('support_email').default('').notNull(),
  payoutBankInfo: text('payout_bank_info').default('').notNull(),
  totalFollowers: integer('total_followers').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameCreatorRevenues = pgTable('game_creator_revenues', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull().unique(),
  grossSalesIdr: integer('gross_sales_idr').default(0).notNull(),
  platformCommissionIdr: integer('platform_commission_idr').default(0).notNull(),
  availableBalanceIdr: integer('available_balance_idr').default(0).notNull(),
  withdrawnTotalIdr: integer('withdrawn_total_idr').default(0).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gamePayouts = pgTable('game_payouts', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  amountIdr: integer('amount_idr').notNull(),
  destinationInfo: text('destination_info').notNull(),
  status: text('status').default('PENDING_REVIEW').notNull(),
  adminNote: text('admin_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameReports = pgTable('game_reports', {
  id: serial('id').primaryKey(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'cascade' }).notNull(),
  reporterUserId: integer('reporter_user_id').references(() => users.id, { onDelete: 'set null' }),
  reporterEmail: text('reporter_email').default('').notNull(),
  reason: text('reason').notNull(),
  details: text('details').default('').notNull(),
  status: text('status').default('OPEN').notNull(),
  resolutionNote: text('resolution_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gameModeration = pgTable('game_moderation', {
  id: serial('id').primaryKey(),
  adminEmail: text('admin_email').notNull(),
  actionType: text('action_type').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  notes: text('notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gameAnalytics = pgTable('game_analytics', {
  id: serial('id').primaryKey(),
  gameId: integer('game_id').references(() => games.id, { onDelete: 'cascade' }).notNull().unique(),
  playsCount: integer('plays_count').default(0).notNull(),
  uniquePlayersCount: integer('unique_players_count').default(0).notNull(),
  downloadsCount: integer('downloads_count').default(0).notNull(),
  purchasesCount: integer('purchases_count').default(0).notNull(),
  avgSessionSeconds: integer('avg_session_seconds').default(0).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ========================
// GJTV SPORTS NETWORK — INTERNATIONAL SPORTS BROADCASTING
// ========================
export const sportsNetworkSettings = pgTable('sports_network_settings', {
  id: serial('id').primaryKey(),
  moduleKey: text('module_key').default('gjtv_sports').notNull().unique(),
  brandName: text('brand_name').default('GJTV SPORTS NETWORK').notNull(),
  subtitle: text('subtitle').default('INTERNATIONAL SPORTS BROADCASTING').notNull(),
  tagline: text('tagline').default('THE WORLD OF SPORTS. LIVE. EXCLUSIVE. EVERYWHERE.').notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  heroBannerUrl: text('hero_banner_url')
    .default('/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg')
    .notNull(),
  smartTvEnabled: boolean('smart_tv_enabled').default(true).notNull(),
  chromecastEnabled: boolean('chromecast_enabled').default(true).notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sportsChannels = pgTable('sports_channels', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  sportCategory: text('sport_category').notNull(),
  channelNumber: text('channel_number').notNull(),
  description: text('description').default('').notNull(),
  streamUrl: text('stream_url').default('').notNull(),
  streamType: text('stream_type').default('unconnected').notNull(),
  licenseNote: text('license_note').default('').notNull(),
  qualityOptionsJson: jsonb('quality_options_json').$type<string[]>().default(['HD', 'Full HD']).notNull(),
  isLive: boolean('is_live').default(false).notNull(),
  isEnabled: boolean('is_enabled').default(true).notNull(),
  currentProgram: text('current_program').default('').notNull(),
  nextProgram: text('next_program').default('').notNull(),
  thumbnailUrl: text('thumbnail_url')
    .default('/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg')
    .notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sportsCompetitions = pgTable('sports_competitions', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  region: text('region').default('International').notNull(),
  season: text('season').default('2026/2027').notNull(),
  focusType: text('focus_type').default('league').notNull(),
  summary: text('summary').default('').notNull(),
  standingsJson: jsonb('standings_json')
    .$type<Array<{ pos: number; team: string; p: number; w: number; d: number; l: number; gd: string; pts: number }>>()
    .default([])
    .notNull(),
  dataSourceLabel: text('data_source_label')
    .default('Jadwal & Klasemen Resmi Terkurasi (Database GJTV Sports)')
    .notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sportsClubs = pgTable('sports_clubs', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  shortName: text('short_name').notNull(),
  country: text('country').default('Indonesia').notNull(),
  competitionSlug: text('competition_slug').notNull(),
  foundedYear: text('founded_year').default('1933').notNull(),
  stadiumName: text('stadium_name').default('').notNull(),
  coachName: text('coach_name').default('').notNull(),
  primaryColor: text('primary_color').default('#1D4ED8').notNull(),
  secondaryColor: text('secondary_color').default('#10B981').notNull(),
  squadSummaryJson: jsonb('squad_summary_json').$type<string[]>().default([]).notNull(),
  clubHistory: text('club_history').default('').notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sportsMatches = pgTable('sports_matches', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  competitionSlug: text('competition_slug').notNull(),
  sportCategory: text('sport_category').default('Football').notNull(),
  homeTeam: text('home_team').notNull(),
  awayTeam: text('away_team').notNull(),
  homeScore: integer('home_score'),
  awayScore: integer('away_score'),
  matchStatus: text('match_status').default('SCHEDULED').notNull(),
  kickoffAt: text('kickoff_at').notNull(),
  venue: text('venue').default('').notNull(),
  statsJson: jsonb('stats_json')
    .$type<{ possessionHome?: number; possessionAway?: number; shotsHome?: number; shotsAway?: number; cornersHome?: number; cornersAway?: number }>()
    .default({})
    .notNull(),
  lineupsJson: jsonb('lineups_json')
    .$type<{ homeXI?: string[]; awayXI?: string[] }>()
    .default({})
    .notNull(),
  dataSourceLabel: text('data_source_label')
    .default('Jadwal & Klasemen Resmi Terkurasi (Database GJTV Sports)')
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const sportsNews = pgTable('sports_news', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  category: text('category').default('Latest').notNull(),
  competitionSlug: text('competition_slug').default('liga-indonesia').notNull(),
  title: text('title').notNull(),
  summary: text('summary').default('').notNull(),
  body: text('body').notNull(),
  authorName: text('author_name').default('Redaksi GJTV Sports').notNull(),
  sourceName: text('source_name').notNull(),
  sourceUrl: text('source_url').default('').notNull(),
  imageUrl: text('image_url')
    .default('/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg')
    .notNull(),
  publishedAt: text('published_at').notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sportsVideos = pgTable('sports_videos', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  videoType: text('video_type').default('Highlight').notNull(),
  sportCategory: text('sport_category').default('Football').notNull(),
  competitionSlug: text('competition_slug').default('liga-indonesia').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  videoUrl: text('video_url').default('').notNull(),
  thumbnailUrl: text('thumbnail_url')
    .default('/src/assets/images/gjtv_sports_stadium_hero_1795777315773.jpg')
    .notNull(),
  durationLabel: text('duration_label').default('04:30').notNull(),
  qualityLabel: text('quality_label').default('Full HD').notNull(),
  isLicensed: boolean('is_licensed').default(false).notNull(),
  licenseNote: text('license_note').default('').notNull(),
  allowDownload: boolean('allow_download').default(false).notNull(),
  viewsCount: integer('views_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const sportsUserLibrary = pgTable('sports_user_library', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  itemType: text('item_type').notNull(),
  itemId: integer('item_id').notNull(),
  isFavorite: boolean('is_favorite').default(true).notNull(),
  lastWatchedAt: timestamp('last_watched_at').defaultNow().notNull(),
});

// ========================
// GOVA — GLOBAL MOBILITY & DIGITAL SUPERAPP (PT GENVAR WORLD)
// ========================
export const govaSettings = pgTable('gova_settings', {
  id: serial('id').primaryKey(),
  moduleKey: text('module_key').default('gova').notNull().unique(),
  brandName: text('brand_name').default('GOVA').notNull(),
  poweredBy: text('powered_by').default('PT GENVAR WORLD').notNull(),
  tagline: text('tagline').default('ONE APP. ALL MOVEMENT. ONE WORLD.').notNull(),
  defaultCountryCode: text('default_country_code').default('ID').notNull(),
  defaultCurrency: text('default_currency').default('IDR').notNull(),
  defaultLanguage: text('default_language').default('id').notNull(),
  defaultTimezone: text('default_timezone').default('Asia/Jakarta').notNull(),
  baseFareRideIdr: integer('base_fare_ride_idr').default(10000).notNull(),
  perKmRideIdr: integer('per_km_ride_idr').default(3500).notNull(),
  baseFareSendIdr: integer('base_fare_send_idr').default(12000).notNull(),
  perKmSendIdr: integer('per_km_send_idr').default(3000).notNull(),
  operationalRegionsJson: jsonb('operational_regions_json')
    .$type<string[]>()
    .default(['Jabodetabek', 'Bandung', 'Surabaya', 'Bali', 'Medan', 'Makassar', 'Singapore', 'Kuala Lumpur'])
    .notNull(),
  paymentGatewayLabel: text('payment_gateway_label')
    .default('Gateway Pembayaran Resmi (Konfigurasi Server)')
    .notNull(),
  mapsProviderLabel: text('maps_provider_label')
    .default('Google Maps Platform (Resmi)')
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const govaGlobalRegions = pgTable('gova_global_regions', {
  id: serial('id').primaryKey(),
  countryCode: text('country_code').notNull().unique(),
  countryName: text('country_name').notNull(),
  currencyCode: text('currency_code').notNull(),
  currencySymbol: text('currency_symbol').notNull(),
  exchangeRateFromIdr: doublePrecision('exchange_rate_from_idr').default(1).notNull(),
  languageCode: text('language_code').notNull(),
  languageName: text('language_name').notNull(),
  timezone: text('timezone').notNull(),
  regionGroup: text('region_group').default('Asia-Pacific').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
});

export const govaIdentities = pgTable('gova_identities', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  govaRole: text('gova_role').default('customer').notNull(),
  fullName: text('full_name').notNull(),
  phone: text('phone').default('').notNull(),
  phoneVerified: boolean('phone_verified').default(false).notNull(),
  email: text('email').notNull(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  avatarUrl: text('avatar_url').default('').notNull(),
  idType: text('id_type').default('KTP').notNull(),
  idNumberEncrypted: text('id_number_encrypted').default('').notNull(),
  idNumberMasked: text('id_number_masked').default('').notNull(),
  homeAddressEncrypted: text('home_address_encrypted').default('').notNull(),
  documentRefEncrypted: text('document_ref_encrypted').default('').notNull(),
  verificationStatus: text('verification_status').default('unverified').notNull(),
  privacyHideContact: boolean('privacy_hide_contact').default(true).notNull(),
  emergencyContactName: text('emergency_contact_name').default('').notNull(),
  emergencyContactPhone: text('emergency_contact_phone').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const govaDrivers = pgTable('gova_drivers', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  driverCode: text('driver_code').notNull().unique(),
  vehicleCategory: text('vehicle_category').default('ojek').notNull(),
  vehicleBrand: text('vehicle_brand').default('').notNull(),
  vehicleModel: text('vehicle_model').default('').notNull(),
  plateNumber: text('plate_number').default('').notNull(),
  licenseNumberEncrypted: text('license_number_encrypted').default('').notNull(),
  licenseExpiry: text('license_expiry').default('').notNull(),
  vehiclePhotoUrl: text('vehicle_photo_url')
    .default('/src/assets/images/gova_driver_fleet_1795781668990.jpg')
    .notNull(),
  verificationStatus: text('verification_status').default('pending').notNull(),
  isOnline: boolean('is_online').default(false).notNull(),
  currentLat: doublePrecision('current_lat'),
  currentLng: doublePrecision('current_lng'),
  lastLocationAt: timestamp('last_location_at'),
  ratingAvg: doublePrecision('rating_avg').default(5).notNull(),
  totalTrips: integer('total_trips').default(0).notNull(),
  earningsIdr: integer('earnings_idr').default(0).notNull(),
  bonusIdr: integer('bonus_idr').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const govaPartners = pgTable('gova_partners', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
  slug: text('slug').notNull().unique(),
  businessName: text('business_name').notNull(),
  partnerType: text('partner_type').notNull(),
  serviceVertical: text('service_vertical').default('food').notNull(),
  city: text('city').default('Jakarta').notNull(),
  address: text('address').default('').notNull(),
  licenseNumber: text('license_number').default('').notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  bannerUrl: text('banner_url')
    .default('/src/assets/images/gova_food_mart_banner_1795781668901.jpg')
    .notNull(),
  isVerified: boolean('is_verified').default(true).notNull(),
  isOpen: boolean('is_open').default(true).notNull(),
  ratingAvg: doublePrecision('rating_avg').default(4.8).notNull(),
  employeesCount: integer('employees_count').default(1).notNull(),
  vehiclesCount: integer('vehicles_count').default(0).notNull(),
  revenueIdr: integer('revenue_idr').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const govaCatalogItems = pgTable('gova_catalog_items', {
  id: serial('id').primaryKey(),
  partnerId: integer('partner_id')
    .references(() => govaPartners.id, { onDelete: 'cascade' })
    .notNull(),
  serviceVertical: text('service_vertical').notNull(),
  category: text('category').notNull(),
  name: text('name').notNull(),
  description: text('description').default('').notNull(),
  priceIdr: integer('price_idr').notNull(),
  currency: text('currency').default('IDR').notNull(),
  stockQty: integer('stock_qty').default(50).notNull(),
  imageUrl: text('image_url')
    .default('/src/assets/images/gova_food_mart_banner_1795781668901.jpg')
    .notNull(),
  requiresLicenseNote: text('requires_license_note').default('').notNull(),
  isAvailable: boolean('is_available').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const govaVehicles = pgTable('gova_vehicles', {
  id: serial('id').primaryKey(),
  partnerId: integer('partner_id').references(() => govaPartners.id, { onDelete: 'set null' }),
  driverId: integer('driver_id').references(() => govaDrivers.id, { onDelete: 'set null' }),
  rideType: text('ride_type').notNull(),
  brandModel: text('brand_model').notNull(),
  plateNumber: text('plate_number').default('').notNull(),
  year: text('year').default('2025').notNull(),
  isElectric: boolean('is_electric').default(false).notNull(),
  capacity: integer('capacity').default(4).notNull(),
  hourlyRateIdr: integer('hourly_rate_idr').default(75000).notNull(),
  status: text('status').default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const govaOrders = pgTable('gova_orders', {
  id: serial('id').primaryKey(),
  orderCode: text('order_code').notNull().unique(),
  customerUserId: integer('customer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  driverId: integer('driver_id').references(() => govaDrivers.id, { onDelete: 'set null' }),
  partnerId: integer('partner_id').references(() => govaPartners.id, { onDelete: 'set null' }),
  serviceType: text('service_type').notNull(),
  subService: text('sub_service').notNull(),
  pickupAddress: text('pickup_address').notNull(),
  pickupLat: doublePrecision('pickup_lat'),
  pickupLng: doublePrecision('pickup_lng'),
  dropoffAddress: text('dropoff_address').notNull(),
  dropoffLat: doublePrecision('dropoff_lat'),
  dropoffLng: doublePrecision('dropoff_lng'),
  distanceKm: doublePrecision('distance_km').default(0).notNull(),
  etaMinutes: integer('eta_minutes').default(0).notNull(),
  currency: text('currency').default('IDR').notNull(),
  estimatedFare: integer('estimated_fare').default(0).notNull(),
  discountAmount: integer('discount_amount').default(0).notNull(),
  finalFare: integer('final_fare').default(0).notNull(),
  promoCode: text('promo_code').default('').notNull(),
  paymentMethod: text('payment_method').default('cash').notNull(),
  paymentStatus: text('payment_status').default('unpaid').notNull(),
  orderStatus: text('order_status').default('requested').notNull(),
  itemsJson: jsonb('items_json')
    .$type<Array<{ itemId?: number; name: string; qty: number; priceIdr: number }>>()
    .default([])
    .notNull(),
  packageMetaJson: jsonb('package_meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  shareToken: text('share_token').default('').notNull(),
  ratingScore: integer('rating_score'),
  ratingNote: text('rating_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const govaLocationHistory = pgTable('gova_location_history', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => govaOrders.id, { onDelete: 'cascade' }),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').default('customer').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  heading: doublePrecision('heading'),
  speedKmh: doublePrecision('speed_kmh'),
  sourceType: text('source_type').default('browser_gps').notNull(),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const govaWalletsAndTx = pgTable('gova_wallets_and_tx', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id').references(() => govaOrders.id, { onDelete: 'set null' }),
  txCode: text('tx_code').notNull().unique(),
  txType: text('tx_type').notNull(),
  method: text('method').notNull(),
  amount: integer('amount').notNull(),
  currency: text('currency').default('IDR').notNull(),
  status: text('status').notNull(),
  gatewayProvider: text('gateway_provider').default('none').notNull(),
  gatewayRef: text('gateway_ref').default('').notNull(),
  description: text('description').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const govaPromos = pgTable('gova_promos', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  title: text('title').notNull(),
  serviceType: text('service_type').default('all').notNull(),
  discountPercent: integer('discount_percent').default(10).notNull(),
  maxDiscountIdr: integer('max_discount_idr').default(20000).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  validUntil: text('valid_until').default('2027-12-31').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const govaSafetyIncidents = pgTable('gova_safety_incidents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id').references(() => govaOrders.id, { onDelete: 'set null' }),
  incidentType: text('incident_type').notNull(),
  severity: text('severity').default('medium').notNull(),
  lat: doublePrecision('lat'),
  lng: doublePrecision('lng'),
  description: text('description').notNull(),
  status: text('status').default('open').notNull(),
  adminNotes: text('admin_notes').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const govaUserSettings = pgTable('gova_user_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  languageCode: text('language_code').default('id').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  currencyCode: text('currency_code').default('IDR').notNull(),
  timezone: text('timezone').default('Asia/Jakarta').notNull(),
  themeMode: text('theme_mode').default('dark').notNull(),
  notificationsEnabled: boolean('notifications_enabled').default(true).notNull(),
  locationConsent: boolean('location_consent').default(false).notNull(),
  privacyHideActivity: boolean('privacy_hide_activity').default(false).notNull(),
  accessibilityLargeText: boolean('accessibility_large_text').default(false).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const govaNotifications = pgTable('gova_notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id').references(() => govaOrders.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  message: text('message').notNull(),
  category: text('category').default('order').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// GENVAR FINANCE WORLD (GFW) — GLOBAL DIGITAL FINANCIAL ECOSYSTEM
// ========================
export const gfwSettings = pgTable('gfw_settings', {
  id: serial('id').primaryKey(),
  moduleKey: text('module_key').default('genvar_finance_world').notNull().unique(),
  brandName: text('brand_name').default('GENVAR FINANCE WORLD (GFW)').notNull(),
  poweredBy: text('powered_by').default('PT GENVAR WORLD').notNull(),
  tagline: text('tagline').default('ONE WORLD. ONE FINANCE. ONE FUTURE.').notNull(),
  defaultCurrency: text('default_currency').default('IDR').notNull(),
  defaultLanguage: text('default_language').default('id').notNull(),
  fxSourceLabel: text('fx_source_label').default('Frankfurter / European Central Bank (ECB)').notNull(),
  gatewayProviderLabel: text('gateway_provider_label')
    .default('Partner Pembayaran Berizin (Konfigurasi Server)')
    .notNull(),
  complianceNotice: text('compliance_notice')
    .default(
      'PT GENVAR WORLD adalah platform teknologi & ekosistem informasi/simulasi keuangan digital. PT GENVAR WORLD bukan bank berizin dan tidak menjamin imbal hasil investasi. Transaksi keuangan riil hanya diproses melalui mitra bank/gateway pembayaran resmi berizin OJK, Bank Indonesia, dan regulator yurisdiksi terkait.'
    )
    .notNull(),
  apiConfigJson: jsonb('api_config_json')
    .$type<Record<string, boolean>>()
    .default({
      fxLiveEnabled: true,
      aiAssistantEnabled: true,
      mediaStudioEnabled: true,
      paymentWebhookRequired: true,
    })
    .notNull(),
  securityPoliciesJson: jsonb('security_policies_json')
    .$type<Record<string, boolean>>()
    .default({
      neverStoreRawCard: true,
      neverStorePinOtp: true,
      requireAuthForLedger: true,
      kycRequiredForRealTransfers: true,
    })
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gfwCountries = pgTable('gfw_countries', {
  id: serial('id').primaryKey(),
  countryCode: text('country_code').notNull().unique(),
  countryName: text('country_name').notNull(),
  flagEmoji: text('flag_emoji').default('🌐').notNull(),
  regionGroup: text('region_group').default('Global').notNull(),
  currencyCode: text('currency_code').notNull(),
  currencyName: text('currency_name').notNull(),
  currencySymbol: text('currency_symbol').notNull(),
  centralBankName: text('central_bank_name').notNull(),
  centralBankUrl: text('central_bank_url').default('').notNull(),
  bankingSystem: text('banking_system').notNull(),
  paymentSystemsJson: jsonb('payment_systems_json').$type<string[]>().default([]).notNull(),
  stockExchange: text('stock_exchange').notNull(),
  marketIndex: text('market_index').notNull(),
  regulationsSummary: text('regulations_summary').notNull(),
  taxSummary: text('tax_summary').notNull(),
  economicOverview: text('economic_overview').notNull(),
  tradeHubSummary: text('trade_hub_summary').notNull(),
  officialServicesJson: jsonb('official_services_json')
    .$type<Array<{ name: string; url: string; kind: string }>>()
    .default([])
    .notNull(),
  lat: doublePrecision('lat').default(0).notNull(),
  lng: doublePrecision('lng').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gfwBanksAndPartners = pgTable('gfw_banks_and_partners', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  partnerType: text('partner_type').default('bank').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  regulatorName: text('regulator_name').default('OJK & Bank Indonesia').notNull(),
  licenseStatus: text('license_status').default('Terdaftar & Diawasi Regulator Resmi').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  servicesJson: jsonb('services_json').$type<string[]>().default([]).notNull(),
  savingsRateInfo: text('savings_rate_info').default('').notNull(),
  feeSummary: text('fee_summary').default('').notNull(),
  isOfficial: boolean('is_official').default(true).notNull(),
  submittedByUserId: integer('submitted_by_user_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  verificationStatus: text('verification_status').default('verified_directory').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gfwAccountsAndLedger = pgTable('gfw_accounts_and_ledger', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  txCode: text('tx_code').notNull().unique(),
  entryKind: text('entry_kind').notNull(),
  serviceCategory: text('service_category').default('general').notNull(),
  subChannel: text('sub_channel').default('ledger').notNull(),
  title: text('title').notNull(),
  counterpartyName: text('counterparty_name').default('').notNull(),
  counterpartyBank: text('counterparty_bank').default('').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  currency: text('currency').default('IDR').notNull(),
  amount: doublePrecision('amount').default(0).notNull(),
  amountIdrEquiv: doublePrecision('amount_idr_equiv').default(0).notNull(),
  feeAmount: doublePrecision('fee_amount').default(0).notNull(),
  status: text('status').default('recorded').notNull(),
  executionMode: text('execution_mode').default('ledger_record').notNull(),
  gatewayProvider: text('gateway_provider').default('none').notNull(),
  gatewayRef: text('gateway_ref').default('').notNull(),
  invoiceNumber: text('invoice_number').default('').notNull(),
  dueDate: text('due_date').default('').notNull(),
  notes: text('notes').default('').notNull(),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gfwBusinessRecords = pgTable('gfw_business_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recordKind: text('record_kind').notNull(),
  companyName: text('company_name').default('Perusahaan Pengguna').notNull(),
  referenceCode: text('reference_code').default('').notNull(),
  category: text('category').default('Operasional').notNull(),
  title: text('title').notNull(),
  counterparty: text('counterparty').default('').notNull(),
  amountIdr: doublePrecision('amount_idr').default(0).notNull(),
  currency: text('currency').default('IDR').notNull(),
  periodLabel: text('period_label').default('').notNull(),
  status: text('status').default('recorded').notNull(),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gfwInvestments = pgTable('gfw_investments', {
  id: serial('id').primaryKey(),
  symbol: text('symbol').notNull().unique(),
  name: text('name').notNull(),
  assetClass: text('asset_class').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  exchangeName: text('exchange_name').default('').notNull(),
  currency: text('currency').default('IDR').notNull(),
  referencePrice: doublePrecision('reference_price').default(0).notNull(),
  dailyChangePct: doublePrecision('daily_change_pct').default(0).notNull(),
  riskLevel: text('risk_level').default('Menengah').notNull(),
  regulatorNote: text('regulator_note')
    .default('Referensi edukasi — bukan rekomendasi investasi atau jaminan profit.')
    .notNull(),
  description: text('description').default('').notNull(),
  chartSeriesJson: jsonb('chart_series_json').$type<number[]>().default([]).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gfwNews = pgTable('gfw_news', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  countryCode: text('country_code').default('GLOBAL').notNull(),
  summary: text('summary').notNull(),
  body: text('body').notNull(),
  sourceName: text('source_name').notNull(),
  sourceUrl: text('source_url').default('').notNull(),
  publishedAt: text('published_at').notNull(),
  imageUrl: text('image_url')
    .default('/src/assets/images/gfw_hero_global_finance_1795784482237.jpg')
    .notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gfwEducationModules = pgTable('gfw_education_modules', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  topic: text('topic').notNull(),
  level: text('level').default('Pemula').notNull(),
  durationMinutes: integer('duration_minutes').default(15).notNull(),
  summary: text('summary').notNull(),
  lessonsJson: jsonb('lessons_json')
    .$type<Array<{ title: string; content: string }>>()
    .default([])
    .notNull(),
  quizJson: jsonb('quiz_json')
    .$type<Array<{ question: string; options: string[]; answerIndex: number }>>()
    .default([])
    .notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  isPublished: boolean('is_published').default(true).notNull(),
});

export const gfwCertificates = pgTable('gfw_certificates', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  moduleSlug: text('module_slug').notNull(),
  certificateCode: text('certificate_code').notNull().unique(),
  recipientName: text('recipient_name').notNull(),
  scorePct: integer('score_pct').notNull(),
  passed: boolean('passed').default(true).notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
});

export const gfwSecurityEvents = pgTable('gfw_security_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  eventKind: text('event_kind').notNull(),
  severity: text('severity').default('info').notNull(),
  title: text('title').notNull(),
  details: text('details').default('').notNull(),
  deviceLabel: text('device_label').default('Web Browser').notNull(),
  ipHint: text('ip_hint').default('').notNull(),
  status: text('status').default('logged').notNull(),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gfwSupportAndCreator = pgTable('gfw_support_and_creator', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  itemKind: text('item_kind').notNull(),
  category: text('category').default('general').notNull(),
  title: text('title').notNull(),
  body: text('body').default('').notNull(),
  priority: text('priority').default('normal').notNull(),
  status: text('status').default('open').notNull(),
  scheduledDate: text('scheduled_date').default('').notNull(),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  adminReply: text('admin_reply').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ========================
// PT GENVAR WORLD — ULTIMATE ECOSYSTEM COMMAND & SPECIAL MODULES
// ========================
export const ptgwStrategySettings = pgTable('ptgw_strategy_settings', {
  id: serial('id').primaryKey(),
  moduleKey: text('module_key').default('genvar_strategi_struktur').notNull().unique(),
  companyName: text('company_name').default('PT GENVAR WORLD').notNull(),
  mainControlTitle: text('main_control_title').default('STRATEGI STRUKTUR PT GENVAR WORLD').notNull(),
  tagline: text('tagline').default('ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.').notNull(),
  successMotto: text('success_motto').default('KUNCI SUKSES UNTUK SEMUA').notNull(),
  vision: text('vision')
    .default(
      'Membangun satu ekosistem digital global terpadu yang memberdayakan kreativitas, teknologi, pendidikan, bisnis, hiburan, spiritualitas, dan kesejahteraan keluarga manusia di seluruh dunia.'
    )
    .notNull(),
  mission: text('mission')
    .default(
      'Menghadirkan platform terintegrasi berbasis kejujuran data, keamanan berlapis, desain berkelas internasional, dan akses terbuka dari generasi ke generasi.'
    )
    .notNull(),
  hqBannerUrl: text('hq_banner_url')
    .default('/src/assets/images/pt_genvar_strategy_hq_banner_1795788602107.jpg')
    .notNull(),
  legacyBannerUrl: text('legacy_banner_url')
    .default('/src/assets/images/pt_genvar_legacy_parents_1795788603196.jpg')
    .notNull(),
  horrorBannerUrl: text('horror_banner_url')
    .default('/src/assets/images/genvar_horror_hero_1795788602531.jpg')
    .notNull(),
  masjidBannerUrl: text('masjid_banner_url')
    .default('/src/assets/images/genvar_masjid_kabah_hero_1795788604105.jpg')
    .notNull(),
  flagsJson: jsonb('flags_json')
    .$type<{
      allowPublicProposals: boolean;
      strictFinancialZeroFake: boolean;
      allowCameraHorrorWithConsent: boolean;
    }>()
    .default({
      allowPublicProposals: true,
      strictFinancialZeroFake: true,
      allowCameraHorrorWithConsent: true,
    })
    .notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ptgwOrgUnits = pgTable('ptgw_org_units', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  tierLevel: integer('tier_level').default(3).notNull(),
  unitType: text('unit_type').default('department').notNull(),
  code: text('code').default('').notNull(),
  title: text('title').notNull(),
  holderName: text('holder_name').default('').notNull(),
  parentSlug: text('parent_slug').default('pt-genvar-world').notNull(),
  linkedModuleId: text('linked_module_id').default('').notNull(),
  description: text('description').default('').notNull(),
  operationalNotes: text('operational_notes').default('').notNull(),
  targetSummary: text('target_summary').default('').notNull(),
  budgetIdr: doublePrecision('budget_idr').default(0).notNull(),
  status: text('status').default('active').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  isOfficial: boolean('is_official').default(true).notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ptgwRoadmapAndProjects = pgTable('ptgw_roadmap_and_projects', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  recordKind: text('record_kind').default('roadmap_stage').notNull(),
  planningHorizon: text('planning_horizon').default('strategic').notNull(),
  phaseNumber: text('phase_number').default('01').notNull(),
  title: text('title').notNull(),
  subtitle: text('subtitle').default('').notNull(),
  ownerUnit: text('owner_unit').default('STRATEGI STRUKTUR PT GENVAR WORLD').notNull(),
  targetKpi: text('target_kpi').default('').notNull(),
  targetDate: text('target_date').default('').notNull(),
  progressPct: integer('progress_pct').default(0).notNull(),
  budgetIdr: doublePrecision('budget_idr').default(0).notNull(),
  status: text('status').default('planned').notNull(),
  pinColor: text('pin_color').default('#1D4ED8').notNull(),
  notes: text('notes').default('').notNull(),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ptgwPartnershipsAndDocs = pgTable('ptgw_partnerships_and_docs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  docKind: text('doc_kind').default('partnership_proposal').notNull(),
  category: text('category').default('B2B Partner').notNull(),
  organizationName: text('organization_name').default('').notNull(),
  contactName: text('contact_name').default('').notNull(),
  contactEmail: text('contact_email').default('').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  title: text('title').notNull(),
  summary: text('summary').default('').notNull(),
  body: text('body').default('').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  valueIdr: doublePrecision('value_idr').default(0).notNull(),
  status: text('status').default('submitted').notNull(),
  isPublicLegacy: boolean('is_public_legacy').default(false).notNull(),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ptgwHorrorEntries = pgTable('ptgw_horror_entries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  entryKind: text('entry_kind').default('encyclopedia').notNull(),
  category: text('category').default('Indonesian Ghost').notNull(),
  region: text('region').default('Nusantara').notNull(),
  title: text('title').notNull(),
  summary: text('summary').default('').notNull(),
  storyBody: text('story_body').default('').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  filterPreset: text('filter_preset').default('crimson_shadow').notNull(),
  aiAnalysisText: text('ai_analysis_text').default('').notNull(),
  isPublic: boolean('is_public').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const ptgwLifeFamilyRecords = pgTable('ptgw_life_family_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recordKind: text('record_kind').default('milestone').notNull(),
  stageId: text('stage_id').default('family').notNull(),
  memberName: text('member_name').default('').notNull(),
  relationLabel: text('relation_label').default('').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  eventDate: text('event_date').default('').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  isPrivate: boolean('is_private').default(true).notNull(),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const ptgwMasjidDirectory = pgTable('ptgw_masjid_directory', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  categorySlug: text('category_slug').default('MASJID INDONESIA').notNull(),
  name: text('name').notNull(),
  city: text('city').default('').notNull(),
  country: text('country').default('Indonesia').notNull(),
  builtYear: text('built_year').default('').notNull(),
  architecturalStyle: text('architectural_style').default('').notNull(),
  summary: text('summary').default('').notNull(),
  historyBody: text('history_body').default('').notNull(),
  officialUrl: text('official_url').default('').notNull(),
  imageUrl: text('image_url').default('').notNull(),
  lat: doublePrecision('lat').default(-6.1702).notNull(),
  lng: doublePrecision('lng').default(106.8314).notNull(),
  isOfficial: boolean('is_official').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// GENVAR WILDLIFE & NATURE WORLD (GWN)
// ========================
export const gwnGeologicalPeriods = pgTable('gwn_geological_periods', {
  id: serial('id').primaryKey(),
  periodCode: text('period_code').notNull().unique(),
  eraName: text('era_name').notNull(),
  periodName: text('period_name').notNull(),
  approxStartMya: doublePrecision('approx_start_mya').default(0).notNull(),
  approxEndMya: doublePrecision('approx_end_mya').default(0).notNull(),
  yearRangeLabel: text('year_range_label').default('').notNull(),
  earthCondition: text('earth_condition').default('').notNull(),
  summary: text('summary').default('').notNull(),
  livingFaunaJson: jsonb('living_fauna_json').$type<string[]>().default([]).notNull(),
  fossilFindingsJson: jsonb('fossil_findings_json').$type<string[]>().default([]).notNull(),
  reconstructionNotes: text('reconstruction_notes').default('').notNull(),
  photoUrl: text('photo_url').default('').notNull(),
  scientificSource: text('scientific_source').default('Paleobiology Database / ICS Stratigraphic Chart').notNull(),
  sortOrder: integer('sort_order').default(10).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gwnAnimalSpecies = pgTable('gwn_animal_species', {
  id: serial('id').primaryKey(),
  speciesUid: text('species_uid').notNull().unique(),
  localName: text('local_name').notNull(),
  internationalName: text('international_name').notNull(),
  scientificName: text('scientific_name').notNull(),
  category: text('category').default('mammals').notNull(),
  existenceStatus: text('existence_status').default('extant').notNull(),
  kingdom: text('kingdom').default('Animalia').notNull(),
  phylum: text('phylum').default('Chordata').notNull(),
  taxClass: text('tax_class').default('').notNull(),
  taxOrder: text('tax_order').default('').notNull(),
  family: text('family').default('').notNull(),
  habitat: text('habitat').default('').notNull(),
  originRegion: text('origin_region').default('').notNull(),
  distribution: text('distribution').default('').notNull(),
  diet: text('diet').default('').notNull(),
  weightInfo: text('weight_info').default('').notNull(),
  sizeInfo: text('size_info').default('').notNull(),
  lifespanInfo: text('lifespan_info').default('').notNull(),
  behavior: text('behavior').default('').notNull(),
  reproduction: text('reproduction').default('').notNull(),
  evolutionHistory: text('evolution_history').default('').notNull(),
  conservationStatus: text('conservation_status').default('NE').notNull(),
  extinctionThreats: text('extinction_threats').default('').notNull(),
  geologicalPeriodCode: text('geological_period_code').default('holocene').notNull(),
  photoUrl: text('photo_url').default('').notNull(),
  videoUrl: text('video_url').default('').notNull(),
  scientificSource: text('scientific_source').default('IUCN Red List / GBIF').notNull(),
  dataOrigin: text('data_origin').default('verified_scientific').notNull(),
  verificationStatus: text('verification_status').default('verified').notNull(),
  isSensitiveLocation: boolean('is_sensitive_location').default(false).notNull(),
  isFeatured: boolean('is_featured').default(false).notNull(),
  createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gwnConservationFacilities = pgTable('gwn_conservation_facilities', {
  id: serial('id').primaryKey(),
  facilityUid: text('facility_uid').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').default('zoo').notNull(),
  country: text('country').default('Indonesia').notNull(),
  city: text('city').default('').notNull(),
  address: text('address').default('').notNull(),
  latitude: doublePrecision('latitude').default(0).notNull(),
  longitude: doublePrecision('longitude').default(0).notNull(),
  operatingHours: text('operating_hours').default('').notNull(),
  ticketInfo: text('ticket_info').default('Periksa situs resmi pengelola').notNull(),
  galleryJson: jsonb('gallery_json').$type<string[]>().default([]).notNull(),
  videoUrl: text('video_url').default('').notNull(),
  featuredSpeciesJson: jsonb('featured_species_json').$type<string[]>().default([]).notNull(),
  facilitiesListJson: jsonb('facilities_list_json').$type<string[]>().default([]).notNull(),
  visitorInfo: text('visitor_info').default('').notNull(),
  visitRules: text('visit_rules').default('').notNull(),
  officialContact: text('official_contact').default('').notNull(),
  officialWebsite: text('official_website').default('').notNull(),
  conservationProgram: text('conservation_program').default('').notNull(),
  partnerStatus: text('partner_status').default('public_directory').notNull(),
  verificationStatus: text('verification_status').default('verified').notNull(),
  createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gwnAnimalIndividuals = pgTable('gwn_animal_individuals', {
  id: serial('id').primaryKey(),
  animalUid: text('animal_uid').notNull().unique(),
  speciesId: integer('species_id')
    .references(() => gwnAnimalSpecies.id, { onDelete: 'cascade' })
    .notNull(),
  facilityId: integer('facility_id')
    .references(() => gwnConservationFacilities.id, { onDelete: 'cascade' })
    .notNull(),
  qrPayload: text('qr_payload').notNull(),
  photoUrl: text('photo_url').default('').notNull(),
  givenName: text('given_name').notNull(),
  scientificName: text('scientific_name').notNull(),
  sex: text('sex').default('unknown').notNull(),
  birthOrAgeEstimate: text('birth_or_age_estimate').default('').notNull(),
  birthPlace: text('birth_place').default('').notNull(),
  originNote: text('origin_note').default('').notNull(),
  careLocationPublic: text('care_location_public').default('').notNull(),
  conservationStatus: text('conservation_status').default('NE').notNull(),
  managingInstitution: text('managing_institution').notNull(),
  lifeHistoryPublic: text('life_history_public').default('').notNull(),
  timelinePhotosJson: jsonb('timeline_photos_json').$type<Array<{ date: string; caption: string; url: string }>>().default([]).notNull(),
  developmentVideoUrl: text('development_video_url').default('').notNull(),
  keeperAccessNote: text('keeper_access_note').default('Terbatas untuk penjaga satwa terverifikasi').notNull(),
  transferHistoryJson: jsonb('transfer_history_json').$type<Array<{ date: string; from: string; to: string; reason: string }>>().default([]).notNull(),
  isSensitiveLocation: boolean('is_sensitive_location').default(true).notNull(),
  verificationStatus: text('verification_status').default('verified_by_partner').notNull(),
  verifiedByUserId: integer('verified_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gwnAnimalHealthCareRecords = pgTable('gwn_animal_health_care_records', {
  id: serial('id').primaryKey(),
  individualId: integer('individual_id')
    .references(() => gwnAnimalIndividuals.id, { onDelete: 'cascade' })
    .notNull(),
  recordType: text('record_type').default('vet_exam').notNull(),
  recordedDate: text('recorded_date').notNull(),
  summary: text('summary').notNull(),
  medicalNotes: text('medical_notes').default('').notNull(),
  dietPlan: text('diet_plan').default('').notNull(),
  weightKg: doublePrecision('weight_kg').default(0).notNull(),
  heightCm: doublePrecision('height_cm').default(0).notNull(),
  vaccinationName: text('vaccination_name').default('').notNull(),
  recordedByRole: text('recorded_by_role').default('veterinarian').notNull(),
  recordedByUserId: integer('recorded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gwnNatureDestinations = pgTable('gwn_nature_destinations', {
  id: serial('id').primaryKey(),
  destUid: text('dest_uid').notNull().unique(),
  name: text('name').notNull(),
  category: text('category').default('mountain').notNull(),
  subcategory: text('subcategory').default('').notNull(),
  country: text('country').default('Indonesia').notNull(),
  regionLocation: text('region_location').default('').notNull(),
  latitude: doublePrecision('latitude').default(0).notNull(),
  longitude: doublePrecision('longitude').default(0).notNull(),
  elevationMeters: integer('elevation_meters').default(0).notNull(),
  heightMeters: integer('height_meters').default(0).notNull(),
  lengthKm: doublePrecision('length_km').default(0).notNull(),
  hikingRoutesJson: jsonb('hiking_routes_json').$type<string[]>().default([]).notNull(),
  difficultyLevel: text('difficulty_level').default('').notNull(),
  durationInfo: text('duration_info').default('').notNull(),
  weatherNotes: text('weather_notes').default('').notNull(),
  trailCondition: text('trail_condition').default('').notNull(),
  safetyInfo: text('safety_info').default('').notNull(),
  accessInfo: text('access_info').default('').notNull(),
  ticketInfo: text('ticket_info').default('').notNull(),
  operatingHours: text('operating_hours').default('').notNull(),
  facilitiesJson: jsonb('facilities_json').$type<string[]>().default([]).notNull(),
  photoUrl: text('photo_url').default('').notNull(),
  videoUrl: text('video_url').default('').notNull(),
  scientificSource: text('scientific_source').default('UNESCO / Kementerian LHK / Geospatial Registry').notNull(),
  partnerReservationUrl: text('partner_reservation_url').default('').notNull(),
  isSensitiveHabitat: boolean('is_sensitive_habitat').default(false).notNull(),
  verificationStatus: text('verification_status').default('verified').notNull(),
  createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gwnDocumentariesAndMedia = pgTable('gwn_documentaries_and_media', {
  id: serial('id').primaryKey(),
  docUid: text('doc_uid').notNull().unique(),
  title: text('title').notNull(),
  category: text('category').default('wildlife').notNull(),
  summary: text('summary').default('').notNull(),
  mediaType: text('media_type').default('video').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  thumbnailUrl: text('thumbnail_url').default('').notNull(),
  subtitleLangsJson: jsonb('subtitle_langs_json').$type<string[]>().default(['id', 'en']).notNull(),
  qualityLabel: text('quality_label').default('HD 1080p').notNull(),
  licenseInfo: text('license_info').default('Official Educational Archive').notNull(),
  sourceAttribution: text('source_attribution').default('').notNull(),
  durationLabel: text('duration_label').default('08:00').notNull(),
  verificationStatus: text('verification_status').default('verified').notNull(),
  createdByUserId: integer('created_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gwnScientificReferences = pgTable('gwn_scientific_references', {
  id: serial('id').primaryKey(),
  refCode: text('ref_code').notNull().unique(),
  organizationName: text('organization_name').notNull(),
  domainScope: text('domain_scope').notNull(),
  description: text('description').default('').notNull(),
  officialUrl: text('official_url').notNull(),
  apiStatus: text('api_status').default('reference_linked').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gwnUserFavoritesAndPlans = pgTable('gwn_user_favorites_and_plans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  itemKind: text('item_kind').default('species').notNull(),
  itemUid: text('item_uid').notNull(),
  itemTitle: text('item_title').notNull(),
  notes: text('notes').default('').notNull(),
  plannedDate: text('planned_date').default('').notNull(),
  rating: integer('rating').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const gwnRoleAssignments = pgTable('gwn_role_assignments', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  gwnRole: text('gwn_role').default('visitor').notNull(),
  institutionName: text('institution_name').default('').notNull(),
  assignedByEmail: text('assigned_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const gwnAuditAndBackups = pgTable('gwn_audit_and_backups', {
  id: serial('id').primaryKey(),
  actionType: text('action_type').notNull(),
  targetTable: text('target_table').notNull(),
  targetUid: text('target_uid').default('').notNull(),
  actorEmail: text('actor_email').default('').notNull(),
  summary: text('summary').default('').notNull(),
  snapshotMetaJson: jsonb('snapshot_meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ========================
// MODULE M83 — GENMART GLOBAL MARKETPLACE WORLD
// ========================
export const genmartCategories = pgTable('genmart_categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  iconKey: text('icon_key').default('shopping-bag').notNull(),
  subcategoriesJson: jsonb('subcategories_json').$type<string[]>().default([]).notNull(),
  isCore: boolean('is_core').default(true).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  sortOrder: integer('sort_order').default(1).notNull(),
  createdByEmail: text('created_by_email').default('system@genvarworld.com').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartStores = pgTable('genmart_stores', {
  id: serial('id').primaryKey(),
  storeSlug: text('store_slug').notNull().unique(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  tagline: text('tagline').default('').notNull(),
  description: text('description').default('').notNull(),
  logoUrl: text('logo_url').default('').notNull(),
  bannerUrl: text('banner_url').default('').notNull(),
  city: text('city').default('Jakarta').notNull(),
  country: text('country').default('Indonesia').notNull(),
  address: text('address').default('').notNull(),
  storeTier: text('store_tier').default('retail').notNull(),
  verificationStatus: text('verification_status').default('pending').notNull(),
  verifiedByEmail: text('verified_by_email').default('').notNull(),
  ratingAvg: doublePrecision('rating_avg').default(0).notNull(),
  followerCount: integer('follower_count').default(0).notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartProducts = pgTable('genmart_products', {
  id: serial('id').primaryKey(),
  productUid: text('product_uid').notNull().unique(),
  storeId: integer('store_id')
    .references(() => genmartStores.id, { onDelete: 'cascade' })
    .notNull(),
  categorySlug: text('category_slug').notNull(),
  subcategory: text('subcategory').default('').notNull(),
  title: text('title').notNull(),
  slug: text('slug').notNull().unique(),
  sku: text('sku').default('').notNull(),
  qrCodeUid: text('qr_code_uid').notNull().unique(),
  priceIdr: integer('price_idr').notNull(),
  discountPriceIdr: integer('discount_price_idr').default(0).notNull(),
  wholesaleMinQty: integer('wholesale_min_qty').default(0).notNull(),
  wholesalePriceIdr: integer('wholesale_price_idr').default(0).notNull(),
  currency: text('currency').default('IDR').notNull(),
  stock: integer('stock').default(0).notNull(),
  weightGrams: integer('weight_grams').default(500).notNull(),
  variationsJson: jsonb('variations_json')
    .$type<Array<{ name: string; options: string[] }>>()
    .default([])
    .notNull(),
  photosJson: jsonb('photos_json').$type<string[]>().default([]).notNull(),
  videoUrl: text('video_url').default('').notNull(),
  description: text('description').default('').notNull(),
  shippingOptionsJson: jsonb('shipping_options_json')
    .$type<string[]>()
    .default(['Reguler', 'Express', 'Same Day'])
    .notNull(),
  isInternational: boolean('is_international').default(false).notNull(),
  isLocalUmkm: boolean('is_local_umkm').default(false).notNull(),
  isPremium: boolean('is_premium').default(false).notNull(),
  isDigital: boolean('is_digital').default(false).notNull(),
  isFlashSale: boolean('is_flash_sale').default(false).notNull(),
  flashSaleEndsAt: text('flash_sale_ends_at').default('').notNull(),
  status: text('status').default('active').notNull(),
  moderationStatus: text('moderation_status').default('approved').notNull(),
  ratingAvg: doublePrecision('rating_avg').default(0).notNull(),
  soldCount: integer('sold_count').default(0).notNull(),
  viewCount: integer('view_count').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartVideos = pgTable('genmart_videos', {
  id: serial('id').primaryKey(),
  videoUid: text('video_uid').notNull().unique(),
  storeId: integer('store_id')
    .references(() => genmartStores.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id').references(() => genmartProducts.id, { onDelete: 'set null' }),
  creatorUserId: integer('creator_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  videoKind: text('video_kind').default('product').notNull(),
  videoUrl: text('video_url').default('').notNull(),
  thumbnailUrl: text('thumbnail_url').default('').notNull(),
  caption: text('caption').default('').notNull(),
  likesCount: integer('likes_count').default(0).notNull(),
  commentsCount: integer('comments_count').default(0).notNull(),
  sharesCount: integer('shares_count').default(0).notNull(),
  savesCount: integer('saves_count').default(0).notNull(),
  viewsCount: integer('views_count').default(0).notNull(),
  moderationStatus: text('moderation_status').default('approved').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartVideoInteractions = pgTable('genmart_video_interactions', {
  id: serial('id').primaryKey(),
  videoId: integer('video_id')
    .references(() => genmartVideos.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  senderName: text('sender_name').default('User').notNull(),
  interactionKind: text('interaction_kind').notNull(),
  commentText: text('comment_text').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartLiveSessions = pgTable('genmart_live_sessions', {
  id: serial('id').primaryKey(),
  sessionUid: text('session_uid').notNull().unique(),
  storeId: integer('store_id')
    .references(() => genmartStores.id, { onDelete: 'cascade' })
    .notNull(),
  hostUserId: integer('host_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  streamProvider: text('stream_provider').default('unconfigured').notNull(),
  streamUrl: text('stream_url').default('').notNull(),
  thumbnailUrl: text('thumbnail_url').default('').notNull(),
  status: text('status').default('scheduled').notNull(),
  scheduledAt: text('scheduled_at').default('').notNull(),
  featuredProductIdsJson: jsonb('featured_product_ids_json').$type<number[]>().default([]).notNull(),
  promoVoucherCode: text('promo_voucher_code').default('').notNull(),
  viewerCount: integer('viewer_count').default(0).notNull(),
  moderationStatus: text('moderation_status').default('approved').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartLiveMessages = pgTable('genmart_live_messages', {
  id: serial('id').primaryKey(),
  sessionId: integer('session_id')
    .references(() => genmartLiveSessions.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  senderName: text('sender_name').notNull(),
  messageText: text('message_text').notNull(),
  isPinned: boolean('is_pinned').default(false).notNull(),
  isModRemoved: boolean('is_mod_removed').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartPromotions = pgTable('genmart_promotions', {
  id: serial('id').primaryKey(),
  promoCode: text('promo_code').notNull().unique(),
  title: text('title').notNull(),
  scope: text('scope').default('platform').notNull(),
  promoType: text('promo_type').default('discount').notNull(),
  storeId: integer('store_id').references(() => genmartStores.id, { onDelete: 'cascade' }),
  discountPct: integer('discount_pct').default(0).notNull(),
  discountFlatIdr: integer('discount_flat_idr').default(0).notNull(),
  maxDiscountIdr: integer('max_discount_idr').default(0).notNull(),
  minSpendIdr: integer('min_spend_idr').default(0).notNull(),
  usageLimit: integer('usage_limit').default(100).notNull(),
  usedCount: integer('used_count').default(0).notNull(),
  startsAt: text('starts_at').default('').notNull(),
  endsAt: text('ends_at').default('').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdByEmail: text('created_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartCartItems = pgTable('genmart_cart_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => genmartProducts.id, { onDelete: 'cascade' })
    .notNull(),
  selectedVariation: text('selected_variation').default('Standard').notNull(),
  qty: integer('qty').default(1).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartUserAddresses = pgTable('genmart_user_addresses', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').default('Rumah').notNull(),
  recipientName: text('recipient_name').notNull(),
  phone: text('phone').notNull(),
  country: text('country').default('Indonesia').notNull(),
  city: text('city').notNull(),
  fullAddress: text('full_address').notNull(),
  postalCode: text('postal_code').default('').notNull(),
  isDefault: boolean('is_default').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartUserEngagement = pgTable('genmart_user_engagement', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  entryKind: text('entry_kind').notNull(),
  targetId: integer('target_id').default(0).notNull(),
  targetText: text('target_text').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartOrders = pgTable('genmart_orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  buyerUserId: integer('buyer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  storeId: integer('store_id')
    .references(() => genmartStores.id, { onDelete: 'cascade' })
    .notNull(),
  addressSnapshotJson: jsonb('address_snapshot_json').$type<Record<string, string>>().default({}).notNull(),
  courierCode: text('courier_code').default('jne').notNull(),
  courierService: text('courier_service').default('Reguler').notNull(),
  trackingNumber: text('tracking_number').default('').notNull(),
  deliveryStatus: text('delivery_status').default('awaiting_payment').notNull(),
  deliveryHistoryJson: jsonb('delivery_history_json')
    .$type<Array<{ time: string; status: string; location: string }>>()
    .default([])
    .notNull(),
  subtotalIdr: integer('subtotal_idr').default(0).notNull(),
  discountIdr: integer('discount_idr').default(0).notNull(),
  shippingFeeIdr: integer('shipping_fee_idr').default(0).notNull(),
  taxIdr: integer('tax_idr').default(0).notNull(),
  totalIdr: integer('total_idr').default(0).notNull(),
  promoCode: text('promo_code').default('').notNull(),
  affiliateCode: text('affiliate_code').default('').notNull(),
  paymentMethod: text('payment_method').default('bank_transfer').notNull(),
  paymentProvider: text('payment_provider').default('manual_reconciliation').notNull(),
  paymentStatus: text('payment_status').default('pending_payment').notNull(),
  orderStatus: text('order_status').default('pending').notNull(),
  buyerNote: text('buyer_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartOrderItems = pgTable('genmart_order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => genmartOrders.id, { onDelete: 'cascade' })
    .notNull(),
  productId: integer('product_id')
    .references(() => genmartProducts.id, { onDelete: 'restrict' })
    .notNull(),
  productTitle: text('product_title').notNull(),
  sku: text('sku').default('').notNull(),
  selectedVariation: text('selected_variation').default('Standard').notNull(),
  unitPriceIdr: integer('unit_price_idr').notNull(),
  qty: integer('qty').notNull(),
  lineTotalIdr: integer('line_total_idr').notNull(),
});

export const genmartPaymentTransactions = pgTable('genmart_payment_transactions', {
  id: serial('id').primaryKey(),
  referenceCode: text('reference_code').notNull().unique(),
  orderId: integer('order_id')
    .references(() => genmartOrders.id, { onDelete: 'cascade' })
    .notNull(),
  buyerUserId: integer('buyer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  amountIdr: integer('amount_idr').notNull(),
  currency: text('currency').default('IDR').notNull(),
  paymentMethod: text('payment_method').notNull(),
  gatewayProvider: text('gateway_provider').notNull(),
  verificationStatus: text('verification_status').default('pending_gateway').notNull(),
  gatewayTraceId: text('gateway_trace_id').default('').notNull(),
  webhookVerifiedAt: timestamp('webhook_verified_at'),
  verifiedByEmail: text('verified_by_email').default('').notNull(),
  safeMetaJson: jsonb('safe_meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartAffiliateProfiles = pgTable('genmart_affiliate_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  referralCode: text('referral_code').notNull().unique(),
  commissionRatePct: doublePrecision('commission_rate_pct').default(5).notNull(),
  totalClicks: integer('total_clicks').default(0).notNull(),
  totalVerifiedSales: integer('total_verified_sales').default(0).notNull(),
  approvedCommissionIdr: integer('approved_commission_idr').default(0).notNull(),
  paidOutIdr: integer('paid_out_idr').default(0).notNull(),
  status: text('status').default('active').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartAffiliateCommissions = pgTable('genmart_affiliate_commissions', {
  id: serial('id').primaryKey(),
  affiliateUserId: integer('affiliate_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id')
    .references(() => genmartOrders.id, { onDelete: 'cascade' })
    .notNull(),
  orderNumber: text('order_number').notNull(),
  orderTotalIdr: integer('order_total_idr').notNull(),
  commissionIdr: integer('commission_idr').notNull(),
  status: text('status').default('pending_order_payment').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartReviews = pgTable('genmart_reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => genmartProducts.id, { onDelete: 'cascade' })
    .notNull(),
  orderId: integer('order_id').references(() => genmartOrders.id, { onDelete: 'set null' }),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  reviewerName: text('reviewer_name').notNull(),
  rating: integer('rating').notNull(),
  reviewText: text('review_text').default('').notNull(),
  moderationStatus: text('moderation_status').default('approved').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartRfqWholesale = pgTable('genmart_rfq_wholesale', {
  id: serial('id').primaryKey(),
  rfqUid: text('rfq_uid').notNull().unique(),
  buyerUserId: integer('buyer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  storeId: integer('store_id').references(() => genmartStores.id, { onDelete: 'set null' }),
  companyName: text('company_name').notNull(),
  productTitle: text('product_title').notNull(),
  categorySlug: text('category_slug').notNull(),
  quantityNeeded: integer('quantity_needed').notNull(),
  targetUnitPriceIdr: integer('target_unit_price_idr').notNull(),
  destinationCountry: text('destination_country').default('Indonesia').notNull(),
  notes: text('notes').default('').notNull(),
  sellerQuoteIdr: integer('seller_quote_idr').default(0).notNull(),
  status: text('status').default('open').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartChatMessages = pgTable('genmart_chat_messages', {
  id: serial('id').primaryKey(),
  roomKey: text('room_key').notNull(),
  storeId: integer('store_id')
    .references(() => genmartStores.id, { onDelete: 'cascade' })
    .notNull(),
  buyerUserId: integer('buyer_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  senderUserId: integer('sender_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  senderName: text('sender_name').notNull(),
  senderRole: text('sender_role').default('buyer').notNull(),
  messageText: text('message_text').notNull(),
  productId: integer('product_id').references(() => genmartProducts.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const genmartDisputesAndReports = pgTable('genmart_disputes_and_reports', {
  id: serial('id').primaryKey(),
  ticketUid: text('ticket_uid').notNull().unique(),
  reporterUserId: integer('reporter_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetKind: text('target_kind').notNull(),
  targetId: integer('target_id').notNull(),
  reason: text('reason').notNull(),
  details: text('details').default('').notNull(),
  requestedResolution: text('requested_resolution').default('moderation').notNull(),
  status: text('status').default('open').notNull(),
  resolutionNote: text('resolution_note').default('').notNull(),
  resolvedByEmail: text('resolved_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartRoleAssignments = pgTable('genmart_role_assignments', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  genmartRole: text('genmart_role').default('buyer').notNull(),
  assignedByEmail: text('assigned_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const genmartAdminNotificationsAndLogs = pgTable('genmart_admin_notifications_and_logs', {
  id: serial('id').primaryKey(),
  eventKind: text('event_kind').notNull(),
  severity: text('severity').default('info').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  actorEmail: text('actor_email').default('').notNull(),
  targetRef: text('target_ref').default('').notNull(),
  isReadByOwner: boolean('is_read_by_owner').default(false).notNull(),
  metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// PT GENVAR WORLD — PREMIUM 3D AUTH PORTAL
// ==========================================

export const authPortalSettings = pgTable('auth_portal_settings', {
  id: serial('id').primaryKey(),
  customLogoUrl: text('custom_logo_url').default('').notNull(),
  visualPreset: text('visual_preset').default('cyber_neon').notNull(),
  particleDensity: text('particle_density').default('high').notNull(),
  glowIntensityPct: integer('glow_intensity_pct').default(85).notNull(),
  soundDefaultEnabled: boolean('sound_default_enabled').default(true).notNull(),
  enableWhatsapp: boolean('enable_whatsapp').default(true).notNull(),
  enablePhoneSms: boolean('enable_phone_sms').default(true).notNull(),
  enableGoogle: boolean('enable_google').default(true).notNull(),
  enableFacebook: boolean('enable_facebook').default(true).notNull(),
  enableInstagram: boolean('enable_instagram').default(true).notNull(),
  enableTiktok: boolean('enable_tiktok').default(true).notNull(),
  enableQrLogin: boolean('enable_qr_login').default(true).notNull(),
  idleTimeoutMinutes: integer('idle_timeout_minutes').default(120).notNull(),
  otpMaxAttempts: integer('otp_max_attempts').default(5).notNull(),
  otpLockoutMinutes: integer('otp_lockout_minutes').default(15).notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const authOtpChallenges = pgTable('auth_otp_challenges', {
  id: serial('id').primaryKey(),
  challengeUid: text('challenge_uid').notNull().unique(),
  method: text('method').notNull(),
  targetMasked: text('target_masked').notNull(),
  targetHash: text('target_hash').notNull(),
  otpHash: text('otp_hash').notNull(),
  otpSalt: text('otp_salt').notNull(),
  attemptsCount: integer('attempts_count').default(0).notNull(),
  lockedUntil: timestamp('locked_until'),
  expiresAt: timestamp('expires_at').notNull(),
  verifiedAt: timestamp('verified_at'),
  requestIp: text('request_ip').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authOauthStates = pgTable('auth_oauth_states', {
  id: serial('id').primaryKey(),
  stateToken: text('state_token').notNull().unique(),
  provider: text('provider').notNull(),
  codeVerifier: text('code_verifier').default('').notNull(),
  originUrl: text('origin_url').default('').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  consumedAt: timestamp('consumed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authQrSessions = pgTable('auth_qr_sessions', {
  id: serial('id').primaryKey(),
  qrToken: text('qr_token').notNull().unique(),
  status: text('status').default('waiting').notNull(),
  approvedUserId: integer('approved_user_id').references(() => users.id, { onDelete: 'set null' }),
  approvedMethod: text('approved_method').default('qr').notNull(),
  requestIp: text('request_ip').default('').notNull(),
  userAgentHint: text('user_agent_hint').default('').notNull(),
  scannedAt: timestamp('scanned_at'),
  approvedAt: timestamp('approved_at'),
  claimedAt: timestamp('claimed_at'),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const authLoginLogs = pgTable('auth_login_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  email: text('email').default('').notNull(),
  identifierMasked: text('identifier_masked').default('').notNull(),
  method: text('method').notNull(),
  status: text('status').default('success').notNull(),
  failureReason: text('failure_reason').default('').notNull(),
  ipAddress: text('ip_address').default('').notNull(),
  userAgent: text('user_agent').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// ==========================================
// GENVAR PROFILE CENTER, DASHBOARD, MEMBERSHIP & SECURITY
// ==========================================

export const userProfiles = pgTable('user_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  username: text('username').notNull().unique(),
  fullName: text('full_name').default('').notNull(),
  bio: text('bio').default('').notNull(),
  country: text('country').default('Indonesia').notNull(),
  city: text('city').default('').notNull(),
  allowCityPublic: boolean('allow_city_public').default(false).notNull(),
  whatsappNumber: text('whatsapp_number').default('').notNull(),
  accountStatus: text('account_status').default('active').notNull(),
  activityStatus: text('activity_status').default('online').notNull(),
  lastOnlineAt: timestamp('last_online_at').defaultNow().notNull(),
  activeBannerUrl: text('active_banner_url').default('').notNull(),
  activeBannerType: text('active_banner_type').default('image').notNull(),
  bannerTheme: text('banner_theme').default('neon_royal_emerald').notNull(),
  bannerPosition: text('banner_position').default('50% 50%').notNull(),
  avatarFrame: text('avatar_frame').default('royal_neon').notNull(),
  avatarStyle: text('avatar_style').default('photo').notNull(),
  profileColorAccent: text('profile_color_accent').default('#2563EB').notNull(),
  profileTheme: text('profile_theme').default('obsidian_royal').notNull(),
  publicVisibilityJson: jsonb('public_visibility_json')
    .$type<{ showEmail: boolean; showWhatsapp: boolean; showBio: boolean; showCountry: boolean; showBadges: boolean }>()
    .default({ showEmail: false, showWhatsapp: false, showBio: true, showCountry: true, showBadges: true })
    .notNull(),
  privacySettingsJson: jsonb('privacy_settings_json')
    .$type<{ allowSearch: boolean; allowFollowers: boolean; showActivityStatus: boolean }>()
    .default({ allowSearch: true, allowFollowers: true, showActivityStatus: true })
    .notNull(),
  rememberSessionPref: boolean('remember_session_pref').default(true).notNull(),
  emailVerified: boolean('email_verified').default(false).notNull(),
  phoneVerified: boolean('phone_verified').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const profileBanners = pgTable('profile_banners', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  mediaType: text('media_type').default('image').notNull(),
  mediaUrl: text('media_url').notNull(),
  title: text('title').default('Banner Profil').notNull(),
  theme: text('theme').default('neon_royal_emerald').notNull(),
  positionCss: text('position_css').default('50% 50%').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profileBadges = pgTable('profile_badges', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  badgeCode: text('badge_code').notNull(),
  label: text('label').notNull(),
  grantedByAdminEmail: text('granted_by_admin_email').default('').notNull(),
  note: text('note').default('').notNull(),
  isActive: boolean('is_active').default(true).notNull(),
  grantedAt: timestamp('granted_at').defaultNow().notNull(),
});

export const verificationRequests = pgTable('verification_requests', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  requestedBadge: text('requested_badge').default('blue_verified').notNull(),
  fullName: text('full_name').notNull(),
  documentSummary: text('document_summary').default('').notNull(),
  proofLinksJson: jsonb('proof_links_json').$type<string[]>().default([]).notNull(),
  notes: text('notes').default('').notNull(),
  status: text('status').default('pending').notNull(),
  rejectionReason: text('rejection_reason').default('').notNull(),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  reviewedAt: timestamp('reviewed_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userProfileItems = pgTable('user_profile_items', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  categoryKey: text('category_key').notNull(),
  title: text('title').notNull(),
  description: text('description').default('').notNull(),
  mediaUrl: text('media_url').default('').notNull(),
  mediaType: text('media_type').default('text').notNull(),
  externalRef: text('external_ref').default('').notNull(),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
  visibility: text('visibility').default('public').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userSecurityCredentials = pgTable('user_security_credentials', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  passwordHash: text('password_hash').default('').notNull(),
  twoFactorEnabled: boolean('two_factor_enabled').default(false).notNull(),
  twoFactorMethod: text('two_factor_method').default('none').notNull(),
  twoFactorSecret: text('two_factor_secret').default('').notNull(),
  recoveryEmail: text('recovery_email').default('').notNull(),
  suspiciousAlertCount: integer('suspicious_alert_count').default(0).notNull(),
  lastPasswordChangedAt: timestamp('last_password_changed_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userSessions = pgTable('user_sessions', {
  id: serial('id').primaryKey(),
  sessionTokenId: text('session_token_id').notNull().unique(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  method: text('method').default('google').notNull(),
  deviceLabel: text('device_label').default('Perangkat Web').notNull(),
  userAgent: text('user_agent').default('').notNull(),
  ipAddress: text('ip_address').default('').notNull(),
  isTrusted: boolean('is_trusted').default(false).notNull(),
  isRevoked: boolean('is_revoked').default(false).notNull(),
  rememberSession: boolean('remember_session').default(true).notNull(),
  lastActiveAt: timestamp('last_active_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userMemberships = pgTable('user_memberships', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  tier: text('tier').default('FREE_MEMBER').notNull(),
  paymentVerified: boolean('payment_verified').default(false).notNull(),
  paymentReference: text('payment_reference').default('').notNull(),
  selectedFrame: text('selected_frame').default('royal_neon').notNull(),
  selectedTheme: text('selected_theme').default('obsidian_royal').notNull(),
  startedAt: timestamp('started_at').defaultNow().notNull(),
  expiresAt: timestamp('expires_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const membershipHistory = pgTable('membership_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  fromTier: text('from_tier').default('FREE_MEMBER').notNull(),
  toTier: text('to_tier').notNull(),
  paymentVerified: boolean('payment_verified').default(false).notNull(),
  paymentReference: text('payment_reference').default('').notNull(),
  note: text('note').default('').notNull(),
  changedByEmail: text('changed_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userNotifications = pgTable('user_notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  category: text('category').default('account').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').default(false).notNull(),
  actionModule: text('action_module').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userNotificationSettings = pgTable('user_notification_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  accountEnabled: boolean('account_enabled').default(true).notNull(),
  securityEnabled: boolean('security_enabled').default(true).notNull(),
  followersEnabled: boolean('followers_enabled').default(true).notNull(),
  verificationEnabled: boolean('verification_enabled').default(true).notNull(),
  systemEnabled: boolean('system_enabled').default(true).notNull(),
  genvarAiEnabled: boolean('genvar_ai_enabled').default(true).notNull(),
  gjtvEnabled: boolean('gjtv_enabled').default(true).notNull(),
  genvarChatEnabled: boolean('genvar_chat_enabled').default(true).notNull(),
  soundEnabled: boolean('sound_enabled').default(true).notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const accountRecoveryRequests = pgTable('account_recovery_requests', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  requestType: text('request_type').default('recovery').notNull(),
  email: text('email').notNull(),
  reason: text('reason').default('').notNull(),
  status: text('status').default('pending').notNull(),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  adminNote: text('admin_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userReports = pgTable('user_reports', {
  id: serial('id').primaryKey(),
  reporterUserId: integer('reporter_user_id').references(() => users.id, { onDelete: 'set null' }),
  targetUserId: integer('target_user_id').references(() => users.id, { onDelete: 'set null' }),
  reason: text('reason').notNull(),
  details: text('details').default('').notNull(),
  status: text('status').default('open').notNull(),
  adminNote: text('admin_note').default('').notNull(),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// ==========================================
// GENVAR HEALTH WORLD (MIGRATION 030)
// ==========================================

export const healthCenters = pgTable('health_centers', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  sortOrder: integer('sort_order').default(1).notNull(),
  name: text('name').notNull(),
  categoryGroup: text('category_group').default('Fasilitas & Layanan').notNull(),
  tagline: text('tagline').default('').notNull(),
  description: text('description').default('').notNull(),
  capabilitiesJson: jsonb('capabilities_json').$type<string[]>().default([]).notNull(),
  safetyNotice: text('safety_notice').default('').notNull(),
  sourceName: text('source_name').default('PT GENVAR WORLD — GENVAR HEALTH WORLD').notNull(),
  verificationStatus: text('verification_status').default('BELUM TERINTEGRASI API EKSTERNAL').notNull(),
  updatedDate: text('updated_date').default('2026-11-29').notNull(),
  countryOrigin: text('country_origin').default('Global / Indonesia').notNull(),
  accuracyNote: text('accuracy_note').default('').notNull(),
  apiIntegrationStatus: text('api_integration_status').default('BELUM TERINTEGRASI').notNull(),
  defaultLanguage: text('default_language').default('id').notNull(),
  isEnabled: boolean('is_enabled').default(true).notNull(),
  settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().default({}).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const healthHospitals = pgTable('health_hospitals', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  facilityType: text('facility_type').default('Hospital').notNull(),
  country: text('country').default('Indonesia').notNull(),
  province: text('province').default('').notNull(),
  city: text('city').default('').notNull(),
  address: text('address').default('').notNull(),
  phone: text('phone').default('').notNull(),
  website: text('website').default('').notNull(),
  email: text('email').default('').notNull(),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  photoUrl: text('photo_url').default('').notNull(),
  specialtiesJson: jsonb('specialties_json').$type<string[]>().default([]).notNull(),
  serviceSchedule: text('service_schedule').default('').notNull(),
  hasEmergencyIgd: boolean('has_emergency_igd').default(false).notNull(),
  igdInfo: text('igd_info').default('').notNull(),
  inpatientInfo: text('inpatient_info').default('').notNull(),
  outpatientInfo: text('outpatient_info').default('').notNull(),
  hasAmbulance: boolean('has_ambulance').default(false).notNull(),
  ambulanceInfo: text('ambulance_info').default('').notNull(),
  sourceName: text('source_name').default('').notNull(),
  verificationStatus: text('verification_status').default('pending').notNull(),
  updatedDate: text('updated_date').default('2026-11-29').notNull(),
  countryOrigin: text('country_origin').default('Indonesia').notNull(),
  accuracyNote: text('accuracy_note').default('').notNull(),
  apiIntegrationStatus: text('api_integration_status').default('BELUM TERINTEGRASI').notNull(),
  submittedByUserId: integer('submitted_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  approvedByAdminEmail: text('approved_by_admin_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const healthProfessionals = pgTable('health_professionals', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  fullName: text('full_name').notNull(),
  photoUrl: text('photo_url').default('').notNull(),
  title: text('title').default('').notNull(),
  specialty: text('specialty').default('').notNull(),
  professionType: text('profession_type').default('doctor').notNull(),
  country: text('country').default('Indonesia').notNull(),
  facilityName: text('facility_name').default('').notNull(),
  practiceAddress: text('practice_address').default('').notNull(),
  scheduleText: text('schedule_text').default('').notNull(),
  registrationNumber: text('registration_number').default('').notNull(),
  licenseAuthority: text('license_authority').default('').notNull(),
  verificationStatus: text('verification_status').default('pending').notNull(),
  rejectionReason: text('rejection_reason').default('').notNull(),
  sourceName: text('source_name').default('').notNull(),
  updatedDate: text('updated_date').default('2026-11-29').notNull(),
  countryOrigin: text('country_origin').default('Indonesia').notNull(),
  accuracyNote: text('accuracy_note').default('').notNull(),
  apiIntegrationStatus: text('api_integration_status').default('BELUM TERINTEGRASI').notNull(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  reviewedByEmail: text('reviewed_by_email').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const healthMedicines = pgTable('health_medicines', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  genericName: text('generic_name').notNull(),
  brandNames: text('brand_names').default('').notNull(),
  activeIngredient: text('active_ingredient').default('').notNull(),
  usesSummary: text('uses_summary').default('').notNull(),
  dosageForm: text('dosage_form').default('').notNull(),
  sideEffects: text('side_effects').default('').notNull(),
  drugInteractions: text('drug_interactions').default('').notNull(),
  warnings: text('warnings').default('').notNull(),
  contraindications: text('contraindications').default('').notNull(),
  storageInfo: text('storage_info').default('').notNull(),
  prescriptionStatus: text('prescription_status').default('').notNull(),
  manufacturer: text('manufacturer').default('').notNull(),
  regulatorRef: text('regulator_ref').default('').notNull(),
  countryOrigin: text('country_origin').default('Global (WHO / BPOM / FDA)').notNull(),
  sourceName: text('source_name').default('').notNull(),
  verificationStatus: text('verification_status').default('verified_reference').notNull(),
  updatedDate: text('updated_date').default('2026-11-29').notNull(),
  accuracyNote: text('accuracy_note').default('').notNull(),
  apiIntegrationStatus: text('api_integration_status').default('BELUM TERINTEGRASI').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const healthDigitalHospitalRecords = pgTable('health_digital_hospital_records', {
  id: serial('id').primaryKey(),
  hospitalId: integer('hospital_id').references(() => healthHospitals.id, { onDelete: 'set null' }),
  hospitalName: text('hospital_name').default('GENVAR Partner Digital Hospital').notNull(),
  countryRegulationCode: text('country_regulation_code').default('ID-KEMENKES').notNull(),
  recordKind: text('record_kind').notNull(),
  title: text('title').notNull(),
  department: text('department').default('').notNull(),
  status: text('status').default('active').notNull(),
  detailsJson: jsonb('details_json').$type<Record<string, unknown>>().default({}).notNull(),
  assignedStaff: text('assigned_staff').default('').notNull(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const healthAppointments = pgTable('health_appointments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  centerSlug: text('center_slug').default('hospital-center').notNull(),
  hospitalId: integer('hospital_id').references(() => healthHospitals.id, { onDelete: 'set null' }),
  professionalId: integer('professional_id').references(() => healthProfessionals.id, { onDelete: 'set null' }),
  facilityLabel: text('facility_label').default('').notNull(),
  preferredDate: text('preferred_date').default('').notNull(),
  consultationType: text('consultation_type').default('outpatient').notNull(),
  notes: text('notes').default('').notNull(),
  status: text('status').default('requested').notNull(),
  adminNote: text('admin_note').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const healthMedicalRecords = pgTable('health_medical_records', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  recordType: text('record_type').default('checkup').notNull(),
  title: text('title').notNull(),
  facilityOrDoctor: text('facility_or_doctor').default('').notNull(),
  recordDate: text('record_date').default('').notNull(),
  encryptedPayload: text('encrypted_payload').notNull(),
  countryComplianceCode: text('country_compliance_code').default('ID-UU-PDP').notNull(),
  consentGranted: boolean('consent_granted').default(true).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const healthBodyMeasurements = pgTable('health_body_measurements', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  heightCm: doublePrecision('height_cm').notNull(),
  weightKg: doublePrecision('weight_kg').notNull(),
  bmiValue: doublePrecision('bmi_value').notNull(),
  bmiCategory: text('bmi_category').notNull(),
  sourceMode: text('source_mode').default('manual').notNull(),
  isEstimated: boolean('is_estimated').default(false).notNull(),
  targetWeightKg: doublePrecision('target_weight_kg'),
  reminderNote: text('reminder_note').default('').notNull(),
  reminderTime: text('reminder_time').default('').notNull(),
  recordedAt: timestamp('recorded_at').defaultNow().notNull(),
});

export const healthAiSessions = pgTable('health_ai_sessions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  mode: text('mode').default('disease_education').notNull(),
  language: text('language').default('id').notNull(),
  userMessage: text('user_message').notNull(),
  aiResponse: text('ai_response').notNull(),
  modelUsed: text('model_used').default('gemini-4-hydrogen').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const healthUserConsents = pgTable('health_user_consents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  consentMedicalRecords: boolean('consent_medical_records').default(false).notNull(),
  consentLocationMap: boolean('consent_location_map').default(false).notNull(),
  consentAiEducation: boolean('consent_ai_education').default(false).notNull(),
  preferredLanguage: text('preferred_language').default('id').notNull(),
  countryCode: text('country_code').default('ID').notNull(),
  consentUpdatedAt: timestamp('consent_updated_at').defaultNow().notNull(),
});

export const healthAdminSettings = pgTable('health_admin_settings', {
  id: serial('id').primaryKey(),
  defaultLanguage: text('default_language').default('id').notNull(),
  strictMedicalDisclaimer: boolean('strict_medical_disclaimer').default(true).notNull(),
  enforceCountryCompliance: boolean('enforce_country_compliance').default(true).notNull(),
  countryRegulationsJson: jsonb('country_regulations_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  apiIntegrationsJson: jsonb('api_integrations_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
  updatedByEmail: text('updated_by_email').default('').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const healthAuditLogs = pgTable('health_audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  actorEmail: text('actor_email').default('').notNull(),
  action: text('action').notNull(),
  resourceType: text('resource_type').notNull(),
  resourceId: text('resource_id').default('').notNull(),
  countryCompliance: text('country_compliance').default('GLOBAL').notNull(),
  details: text('details').default('').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});


