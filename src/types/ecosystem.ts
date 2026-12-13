export type ModuleId =
  | 'home'
  | 'television'
  | 'news'
  | 'movie'
  | 'genvar_drama_movie'
  | 'animation'
  | 'opening_tv'
  | 'map_3d'
  | 'drawing'
  | 'museum'
  | 'creator'
  | 'bg_remover'
  | 'design_center'
  | 'website_builder'
  | 'social_media'
  | 'productivity'
  | 'admin'
  | 'settings'
  | 'private_business'
  | 'genvar_connect'
  | 'creative_studio'
  | 'creator_platforms'
  | 'media_gallery'
  | 'whatsapp_center'
  | 'ecommerce'
  | 'admin_control'
  | 'genvar_recovery'
  | 'genvar_ai'
  | 'global_world'
  | 'genvar_playstation'
  | 'genvar_gaming'
  | 'var_alam_nusantara'
  | 'genvar_music'
  | 'genvar_muslim'
  | 'genvar_beauty'
  | 'genvar_wedding'
  | 'genvar_future'
  | 'genvar_education'
  | 'genvar_hospital'
  | 'genvar_travel'
  | 'genvar_food'
  | 'genvar_marketplace'
  | 'genvar_jobs'
  | 'genvar_banking'
  | 'genvar_property'
  | 'genvar_automotive'
  | 'genvar_animals'
  | 'genvar_agriculture'
  | 'genvar_tech'
  | 'genvar_sports'
  | 'genvar_live_event'
  | 'genvar_social'
  | 'genvar_cloud'
  | 'genvar_ai_center'
  | 'genvar_security'
  | 'genvar_gov_info'
  | 'genvar_space'
  | 'mega_dashboard_3d'
  | 'module_manager'
  | 'mega_notifications'
  | 'mega_global_settings'
  | 'genbumi'
  | 'genloker'
  | 'genvar_building'
  | 'genvar_verified'
  | 'genvar_trust_center'
  | 'genvar_account_health'
  | 'genvar_ai_3d'
  | 'global_control_center'
  | 'genvar_master_control'
  | 'genvar_weather'
  | 'genvar_energy'
  | 'genvar_robotics'
  | 'genvar_invention'
  | 'genvar_construction'
  | 'genvar_factory'
  | 'genvar_logistics'
  | 'genvar_agribusiness'
  | 'genvar_family'
  | 'genvar_environment'
  | 'genvar_volunteer'
  | 'genvar_finance'
  | 'genvar_invest'
  | 'genvar_auction'
  | 'genvar_franchise'
  | 'genvar_export_import'
  | 'genvar_ai_world'
  | 'genvar_digital_twin'
  | 'genvar_smart_city'
  | 'genvar_inventor'
  | 'genvar_future_world'
  | 'genvar_governance'
  | 'genvar_communication'
  | 'genvar_analytics'
  | 'genvar_partner_center'
  | 'genvar_knowledge_center'
  | 'genvar_universal_tools'
  | 'genvar_connectivity'
  | 'genvar_google_world'
  | 'genvar_pahlawan'
  | 'genvar_world_language'
  | 'genvar_ethical_hacker'
  | 'genvar_bank_security'
  | 'genvar_fnb_industry'
  | 'genvar_government'
  | 'genvar_world_map'
  | 'genvar_knowledge'
  | 'genvar_science'
  | 'genvar_medical_science'
  | 'genvar_industry'
  | 'genvar_trade'
  | 'genvar_shipping'
  | 'genvar_environment_global'
  | 'genvar_public_service'
  | 'genvar_document_center'
  | 'genvar_world_data'
  | 'genvar_emergency'
  | 'genvar_verification'
  | 'genvar_master_design_studio'
  | 'genmart'
  | 'genvar_engineering_world'
  | 'genvar_future_tech_hub'
  | 'genvar_spacecraft'
  | 'genvar_energy_lab'
  | 'genvar_medical_tech'
  | 'genvar_agri_machinery'
  | 'genvar_app_world'
  | 'genvar_url_world'
  | 'gjtv_sports'
  | 'gova'
  | 'genvar_finance_world'
  | 'genvar_strategi_struktur'
  | 'genvar_horror'
  | 'genvar_life'
  | 'genvar_masjid'
  | 'genvar_wildlife_nature'
  | 'auth_portal'
  | 'qr_authorize'
  | 'admin_auth'
  | 'user_dashboard'
  | 'profile_center'
  | 'membership_center'
  | 'security_center'
  | 'notification_center'
  | 'genvar_health_world'
  | 'corp_about'
  | 'corp_company_profile'
  | 'corp_ecosystem'
  | 'corp_contact'
  | 'corp_help'
  | 'corp_privacy'
  | 'corp_terms'
  | 'corp_announcements'
  | 'corp_download'
  | 'asset_preservation'
  | 'genvar_api_center';

export type Language = 'id' | 'en';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  photoUrl: string;
  role: string;
  creatorTier: string;
  creatorProgram: string;
  bio: string;
  followersCount: number;
  createdAt: string;
  lastLoginAt?: string | null;
  lastLoginMethod?: string | null;
}

export interface SocialLinkItem {
  id: number;
  userId: number;
  platform: string;
  username: string;
  profileUrl: string;
  oauthConnected: boolean;
  isOfficial: boolean;
}

export interface NewsArticleItem {
  id: number;
  title: string;
  subtitle: string;
  slug: string;
  category: string;
  body: string;
  journalistName: string;
  sourceInfo: string;
  tags: string;
  mediaImageUrl: string;
  mediaVideoUrl: string;
  status: 'draft' | 'scheduled' | 'published' | 'archived';
  factChecked: boolean;
  revisionCount: number;
  scheduledFor: string;
  publishedAt: string;
}

export interface StudioProjectItem {
  id: number;
  ownerId: number | null;
  module: string;
  title: string;
  category: string;
  summary: string;
  dataJson: Record<string, unknown>;
  thumbnailData: string;
  visibility: string;
  updatedAt: string;
}

export interface MuseumArtifact {
  id: number;
  title: string;
  category: string;
  year: string;
  description: string;
  personalNote: string;
  mediaUrl: string;
  albumName: string;
  createdAt: string;
}

export interface PrivateBusinessEntry {
  id: number;
  coOwnerEmail: string;
  section: string;
  title: string;
  content: string;
  amountIdr: number;
  recordDate: string;
  mediaUrl: string;
  createdAt: string;
}

export interface CreatorTransactionItem {
  id: number;
  creatorId: number;
  type: string;
  description: string;
  amountIdr: number;
  paymentMethod: string;
  referenceCode: string;
  status: string;
  createdAt: string;
}

export interface ConnectCountryItem {
  id: number;
  isoCode: string;
  nameId: string;
  nameEn: string;
  flagEmoji: string;
  dialCode: string;
  currency: string;
  basePriceIdr: number;
  rentalPricePerDayIdr: number;
  isAvailable: boolean;
  sortOrder: number;
  nomerinCountryId?: number | null;
  availableCount?: number;
}

export interface ConnectServiceItem {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  compatibilityNotice: string;
  isPrimary: boolean;
  isEnabled: boolean;
  defaultPriceMultiplier: number;
  supportedDurationsDays: string;
  nomerinServiceId?: number | null;
}

export interface ConnectProviderPublic {
  id: number;
  name: string;
  code: string;
  apiBaseUrl: string;
  apiKeyEnvVar: string;
  hasServerKey: boolean;
  connectionStatus: 'unconnected' | 'demo' | 'connected';
  supportsPurchase: boolean;
  supportsRental: boolean;
  providerBalanceIdr?: number;
  providerCurrency?: string;
  lastSyncAt: string | null;
  lastError: string;
}

export interface ConnectInventoryItem {
  id: number;
  countryId: number;
  serviceId: number;
  providerId: number | null;
  fullNumber: string;
  nationalNumber: string;
  sourceType: string;
  transactionType: string;
  priceIdr: number;
  rentalDailyIdr: number;
  rentalDurationDays: number;
  stockStatus: 'available' | 'locked' | 'assigned' | 'expired' | 'disabled';
  lockedUntil: string | null;
}

export interface ConnectOrderItem {
  id: number;
  referenceCode: string;
  userId: number;
  inventoryId: number | null;
  countryName: string;
  dialCode: string;
  fullNumber: string;
  serviceName: string;
  orderType: 'purchase' | 'rental';
  durationDays: number;
  amountIdr: number;
  currency: string;
  orderStatus:
    | 'awaiting_payment'
    | 'payment_confirmed'
    | 'processing'
    | 'waiting_otp'
    | 'success'
    | 'active'
    | 'completed'
    | 'expired'
    | 'cancelled'
    | 'refunded'
    | 'failed';
  providerCode?: string;
  providerOrderId: string;
  nomerinServiceId?: number | null;
  nomerinCountryId?: number | null;
  offerLabel?: string;
  activationCodeStatus: string;
  lastActivationCode: string;
  otpCodesJson?: string[];
  cancelAvailableAt?: string | null;
  failureReason?: string;
  expiresAt: string | null;
  createdAt: string;
  payment?: ConnectPaymentItem | null;
}

export interface NomerinServiceDto {
  id: number;
  code: string;
  name: string;
  countries: number;
}

export interface NomerinCountryDto {
  id: number;
  code: string;
  name: string;
  min_price: number;
  max_price: number;
  offers: number;
  low_stock: boolean;
  flagEmoji?: string;
}

export interface NomerinOfferDto {
  price: number;
  success_rate: number;
  label: string;
  low_stock: boolean;
}

export interface NomerinWebhookEventItem {
  id: number;
  deliveryId: string;
  dedupKey: string;
  eventType: string;
  nomerinOrderId: string;
  externalId: string;
  phoneNumber: string;
  orderStatus: string;
  otpCode: string;
  otpCodesJson: string[];
  serviceCode: string;
  serviceName: string;
  countryCode: string;
  countryName: string;
  priceIdr: number;
  failureReason: string;
  signatureTimestamp: string;
  signatureVerified: boolean;
  processingStatus: string;
  matchedConnectOrderId: number | null;
  payloadJson: Record<string, unknown>;
  receivedAt: string;
}

export interface ConnectPaymentItem {
  id: number;
  orderId: number;
  userId: number;
  invoiceNumber: string;
  paymentRef: string;
  gatewayProvider: string;
  paymentMethod: string;
  amountIdr: number;
  paymentStatus:
    | 'pending'
    | 'awaiting_confirmation'
    | 'paid_verified'
    | 'failed'
    | 'expired'
    | 'refunded';
  webhookVerified: boolean;
  paidAt: string | null;
  createdAt: string;
}

export interface ConnectOtpRecordItem {
  id: number;
  orderId: number | null;
  userId: number | null;
  source: string;
  sender: string;
  phoneNumber: string;
  otpCode: string;
  messageSnippet: string;
  verified: boolean;
  receivedAt: string;
}

export interface ConnectApiLogItem {
  id: number;
  providerCode: string;
  method: string;
  endpoint: string;
  httpStatus: number;
  durationMs: number;
  attemptCount: number;
  ok: boolean;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
}

export interface DatabaseTargetInfo {
  driver: 'supabase_session_pooler' | 'postgres_url' | 'sql_host';
  sslEnabled: boolean;
  supabaseProjectRef: string;
  regionHint: string;
}

export interface ConnectNotificationItem {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface ConnectSettingsItem {
  id: number;
  siteName: string;
  tagline: string;
  logoDataUrl: string;
  supportEmail: string;
  whatsappDisclaimer: string;
  sandboxModeEnabled: boolean;
}

export interface SiteConfigItem {
  id?: number;
  versionNumber: number;
  isActive: boolean;
  heroTagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroSlogan: string;
  heroPrimaryBtnText: string;
  heroSecondaryBtnText: string;
  heroImageUrl: string;
  heroProfilePhotoUrl: string;
  heroVideoBgUrl: string;
  heroImagePosition: 'right' | 'left' | 'background';
  heroImageSize: 'sm' | 'md' | 'lg';
  primaryColor: string;
  accentColor: string;
  motionPreset: 'cinematic' | 'minimal' | 'energetic';
  smoothScroll: boolean;
  ambientMusicEnabled: boolean;
  uiSfxEnabled: boolean;
  customSiteLogoUrl: string;
  customFaviconUrl: string;
  logoSizePx: number;
  logoPosition: 'left' | 'center';
  divisionLogosJson: Record<string, string>;
  moduleVisibilityJson: Record<string, boolean>;
  updatedByEmail?: string;
  createdAt?: string;
}

export interface MediaGalleryItem {
  id: number;
  ownerId: number | null;
  folderName: string;
  category: string;
  title: string;
  mimeType: string;
  fileSizeBytes: number;
  dataOrUrl: string;
  visibility: 'public' | 'team' | 'private';
  createdAt: string;
}

export interface SocialOauthAccountItem {
  id: number;
  userId: number;
  platform: string;
  accountHandle: string;
  channelName: string;
  externalAccountId: string;
  oauthStatus: 'connected' | 'unconnected' | 'expired';
  scopes: string;
  profileUrl: string;
  metricsJson: Record<string, unknown>;
  tokenExpiresAt: string | null;
}

export interface ContentScheduleItem {
  id: number;
  userId: number;
  platform: string;
  title: string;
  caption: string;
  hashtags: string;
  mediaItemId: number | null;
  mediaUrl: string;
  aspectRatio: '9:16' | '16:9' | '1:1' | '4:5';
  scheduledAt: string;
  timezone: string;
  status: 'draft' | 'scheduled' | 'processing' | 'published' | 'failed' | 'requires_user_action';
  publishedUrl: string;
  errorMessage: string;
  jobAttempts: number;
  createdAt: string;
}

export interface WhatsAppCenterConfigItem {
  id: number;
  personalNumber: string;
  businessNumber: string;
  businessName: string;
  businessCategory: string;
  greetingMessage: string;
  cloudApiPhoneNumberId: string;
  cloudApiTokenEnvVar: string;
  hasCloudApiToken?: boolean;
  templatesJson: Array<{ id: string; name: string; category: string; body: string }>;
  optInLogsJson: Array<{ id: string; recipient: string; templateName: string; status: string; createdAt: string }>;
}

export interface EcommerceProductItem {
  id: number;
  ownerId: number | null;
  title: string;
  category: string;
  priceIdr: number;
  stockCount: number;
  description: string;
  imageUrl: string;
  showInWhatsappCatalog: boolean;
  isActive: boolean;
}

export type RecoveryCategoryId =
  | 'google'
  | 'whatsapp'
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'telegram'
  | 'microsoft'
  | 'apple'
  | 'x'
  | 'other'
  | 'photo_video'
  | 'password'
  | 'email'
  | 'file_device'
  | 'security';

export type RecoveryTicketStatus =
  | 'received'
  | 'pending_review'
  | 'in_progress'
  | 'needs_info'
  | 'completed'
  | 'unrecoverable';

export interface RecoverySettingsItem {
  id: number;
  brandName: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroBannerUrl: string;
  serviceTemplateImageUrl: string;
  customLogoUrl: string;
  paidServicesEnabled: boolean;
  supportEmail: string;
  refundPolicy: string;
  securityNotice: string;
  updatedByEmail: string;
  updatedAt: string;
}

export interface RecoveryServiceItem {
  id: number;
  slug: string;
  category: RecoveryCategoryId;
  title: string;
  description: string;
  officialProcedureNotes: string;
  templateImageUrl: string;
  isPaid: boolean;
  priceIdr: number;
  estimatedSla: string;
  isEnabled: boolean;
  sortOrder: number;
}

export interface RecoveryArticleItem {
  id: number;
  slug: string;
  category: RecoveryCategoryId;
  title: string;
  summary: string;
  stepsJson: string[];
  officialLinksJson: Array<{ label: string; url: string }>;
  disclaimer: string;
  isPublished: boolean;
  sortOrder: number;
}

export interface RecoveryEvidenceMeta {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  dataUrl: string;
}

export interface RecoveryPaymentItem {
  id: number;
  ticketId: number;
  userId: number;
  invoiceNumber: string;
  paymentRef: string;
  gatewayProvider: string;
  paymentMethod: string;
  amountIdr: number;
  paymentStatus: 'pending' | 'awaiting_confirmation' | 'paid_verified' | 'refunded' | 'failed';
  webhookVerified: boolean;
  refundReason: string;
  paidAt: string | null;
  createdAt: string;
}

export interface RecoveryTicketItem {
  id: number;
  ticketNumber: string;
  userId: number;
  serviceId: number | null;
  category: RecoveryCategoryId;
  subject: string;
  description: string;
  deviceOrPlatform: string;
  contactEmail: string;
  contactPhone: string;
  consentConfirmed: boolean;
  evidenceMetaJson: RecoveryEvidenceMeta[];
  status: RecoveryTicketStatus;
  recoveryOutcomeVerified: boolean;
  adminNotes: string;
  assignedAdminEmail: string;
  createdAt: string;
  updatedAt: string;
  payment?: RecoveryPaymentItem | null;
}

export interface RecoveryTicketMessageItem {
  id: number;
  ticketId: number;
  senderUserId: number | null;
  senderRole: 'customer' | 'admin';
  senderName: string;
  message: string;
  attachmentName: string;
  attachmentMime: string;
  attachmentDataUrl: string;
  createdAt: string;
}

export interface RecoveryNotificationItem {
  id: number;
  userId: number;
  ticketId: number | null;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface AiConversationItem {
  id: number;
  userId: number;
  title: string;
  preferredLanguage: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessageItem {
  id: number;
  conversationId: number;
  role: 'user' | 'assistant';
  language: string;
  content: string;
  modelUsed: string;
  createdAt: string;
}

export type PlayStationConsoleGen = 'PS1' | 'PS2' | 'PS3' | 'PS4' | 'PS5' | 'PS6';

export interface PlayStationControllerConfig {
  buttonScale: number;
  opacity: number;
  layoutMode: 'compact' | 'standard' | 'wide';
  vibrationEnabled: boolean;
  soundEnabled: boolean;
  volume: number;
  videoQuality: 'low' | 'auto' | 'high' | 'fps60';
}

export interface PlayStationCatalogItem {
  id: number;
  slug: string;
  consoleGen: PlayStationConsoleGen;
  title: string;
  genre: string;
  releaseYear: string;
  publisher: string;
  description: string;
  coverUrl: string;
  playMode: 'browser_playable' | 'user_rom_compatible' | 'desktop_emulator_bridge' | 'ps_remote_play' | 'upcoming_console';
  playableEngineKey: string;
  compatibilityStatus: 'playable_browser' | 'user_file_required' | 'remote_play_required' | 'external_emulator' | 'upcoming_not_available';
  compatibilityNote: string;
  officialUrl: string;
  isFeatured: boolean;
  sortOrder: number;
}

export interface PlayStationPlayerProfileItem {
  id: number;
  userId: number;
  gamerTag: string;
  favoriteConsole: PlayStationConsoleGen;
  controllerConfigJson: PlayStationControllerConfig;
  updatedAt: string;
}

export interface PlayStationFavoriteItem {
  id: number;
  userId: number;
  gameSlug: string;
  consoleGen: PlayStationConsoleGen;
  title: string;
  createdAt: string;
}

export interface PlayStationHistoryItem {
  id: number;
  userId: number;
  gameSlug: string;
  consoleGen: PlayStationConsoleGen;
  title: string;
  launchMode: string;
  durationSeconds: number;
  playedAt: string;
}

export interface GameCategoryItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface GamePlatformItem {
  id: number;
  code: string;
  name: string;
  generationLabel: string;
  emulatorEngine: string;
  compatibilityStatus: string;
  legalGuidance: string;
  officialUrl: string;
  sortOrder: number;
}

export interface GamingCatalogItem {
  id: number;
  slug: string;
  gameIdCode: string;
  title: string;
  logoUrl: string;
  coverUrl: string;
  description: string;
  categorySlug: string;
  consoleGen: string;
  releaseYear: string;
  developer: string;
  platformList: string;
  allowedFileFormats: string;
  officialUrl: string;
  emulatorType: string;
  defaultGameCode: string;
  playableEngineKey: string;
  compatibilityStatus: string;
  compatibilityNote: string;
  supportsMultiplayer: boolean;
  isPublished: boolean;
  isFeatured: boolean;
  sortOrder: number;
  createdByEmail: string;
  genreCode?: string;
  priceIdr?: number;
  isFree?: boolean;
  isGenvarOriginal?: boolean;
  isCreatorGame?: boolean;
  fileSizeMb?: number;
  language?: string;
  gameMode?: string;
  ratingAvg?: number;
  ratingCount?: number;
  downloadsCount?: number;
  playCount?: number;
  status?: string;
  htmlBundle?: string;
  isEditorsChoice?: boolean;
  isTrending?: boolean;
  isNewRelease?: boolean;
  trailerUrl?: string;
  screenshotsJson?: string[];
  deviceRequirements?: string;
  copyrightInfo?: string;
  privacyPolicy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GameCodeItem {
  id: number;
  gameId: number | null;
  gameTitle: string;
  platform: string;
  externalGameId: string;
  codeType: string;
  codeValue: string;
  description: string;
  compatibilityStatus: string;
  isVerified: boolean;
  createdByUserId: number | null;
  createdByEmail: string;
  createdAt: string;
}

export interface GameSaveItem {
  id: number;
  userId: number;
  gameSlug: string;
  slotName: string;
  scoreSnapshot: number;
  hpSnapshot: number;
  saveStateJson: Record<string, unknown>;
  updatedAt: string;
}

export interface GamingUserItem {
  id: number;
  userId: number;
  gamerTag: string;
  avatarUrl: string;
  favoriteConsole: string;
  role: string;
  rankPoints: number;
  winsCount: number;
  matchesCount: number;
  isBanned: boolean;
  controllerConfigJson: PlayStationControllerConfig;
  lastOnlineAt: string;
}

export interface GamingRoomItem {
  id: number;
  roomCode: string;
  title: string;
  hostUserId: number;
  hostGamerTag: string;
  gameSlug: string;
  gameTitle: string;
  consoleGen: string;
  isPrivate: boolean;
  maxPlayers: number;
  status: string;
  playersJson: Array<{ userId: number; gamerTag: string; score: number; ready: boolean }>;
  createdAt: string;
}

export interface GamingTournamentItem {
  id: number;
  title: string;
  gameTitle: string;
  consoleGen: string;
  maxSlots: number;
  prizeInfo: string;
  scheduleAt: string;
  status: string;
  participantsJson: Array<{ userId: number; gamerTag: string; joinedAt: string }>;
}

export interface GamingStreamItem {
  id: number;
  streamKey: string;
  streamerUserId: number;
  streamerName: string;
  title: string;
  categorySlug: string;
  gameTitle: string;
  thumbnailUrl: string;
  streamMode: string;
  streamUrl: string;
  isLive: boolean;
  allowRecording: boolean;
  viewerCount: number;
  scheduledFor: string | null;
  startedAt: string;
  endedAt: string | null;
}

export interface GamingChatItem {
  id: number;
  channelType: string;
  channelId: string;
  userId: number | null;
  senderTag: string;
  message: string;
  isDeleted: boolean;
  moderatedBy: string;
  createdAt: string;
}

export type VanLanguage = 'id' | 'en' | 'ar' | 'zh' | 'es' | 'ja' | 'fr';

export type VanCropCategory =
  | 'sayuran'
  | 'buah'
  | 'perkebunan'
  | 'pangan'
  | 'herbal'
  | 'hias';

export type VanIconKey =
  | 'var_alam_nusantara'
  | 'pertanian'
  | 'perkebunan'
  | 'buah'
  | 'sayuran'
  | 'kalkulator'
  | 'cctv'
  | 'mesin_otomatis'
  | 'var_video'
  | 'upload'
  | 'galeri'
  | 'profil';

export interface VanSiteSettingsItem {
  id: number;
  brandName: string;
  parentCompany: string;
  tagline: string;
  primaryGreen: string;
  secondaryWhite: string;
  accentGold: string;
  techBlue: string;
  logoUrl: string;
  heroBannerUrl: string;
  profileImageUrl: string;
  videoBannerUrl: string;
  customIconsJson: Record<string, string>;
  updatedByEmail: string;
  updatedAt: string;
}

export interface VanUserAccountItem {
  id: number;
  userId: number;
  email: string;
  fullName: string;
  phoneMasked: string;
  countryCode: string;
  preferredLanguage: string;
  accountRole: 'user' | 'creator' | 'seller' | 'admin' | 'owner';
  avatarUrl: string;
  channelName: string;
  channelBio: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  followerCount: number;
  monetizationStatus: 'not_applied' | 'pending' | 'approved';
  payoutBalanceIdr: number;
  isSuspended: boolean;
  createdAt: string;
}

export interface VanCropItem {
  id: number;
  slug: string;
  name: string;
  latinName: string;
  category: VanCropCategory;
  varieties: string;
  plantingMethod: string;
  landPrep: string;
  soilType: string;
  waterNeeds: string;
  fertilizer: string;
  spacing: string;
  careGuide: string;
  pestControl: string;
  harvestTime: string;
  yieldEstimate: string;
  capitalEstimate: string;
  profitPotential: string;
  regionsSupported: string;
  imageUrl: string;
  isPublished: boolean;
}

export interface VanEducationGuideItem {
  id: number;
  slug: string;
  topic: string;
  title: string;
  summary: string;
  stepsJson: string[];
  tutorialVideoUrl: string;
  difficulty: string;
  sortOrder: number;
}

export interface VanFarmDeviceItem {
  id: number;
  userId: number;
  name: string;
  locationLabel: string;
  deviceType: 'cctv' | 'sensor' | 'actuator';
  protocol: 'webrtc_whep' | 'hls' | 'mjpeg' | 'http_webhook' | 'mqtt_bridge' | 'browser_local';
  endpointUrl: string;
  hasToken: boolean;
  isOnline: boolean;
  isOn: boolean;
  lastCheckedAt: string | null;
  lastLatencyMs: number;
  lastError: string;
  scheduleJson: {
    enabled: boolean;
    onTime: string;
    offTime: string;
    autoMoistureThreshold: number;
  };
  telemetryJson: {
    soilMoisture?: number;
    tempC?: number;
    humidity?: number;
    soilPh?: number;
    waterTankPct?: number;
    updatedAt?: string;
  };
  alertsJson: Array<{ id: string; type: string; message: string; createdAt: string }>;
}

export interface VanMarketplaceProductItem {
  id: number;
  sellerUserId: number;
  sellerName: string;
  category: string;
  title: string;
  description: string;
  priceIdr: number;
  unitLabel: string;
  stockCount: number;
  country: string;
  region: string;
  imageUrl: string;
  isActive: boolean;
  createdAt: string;
}

export interface VanMarketplaceOrderItem {
  id: number;
  orderCode: string;
  buyerUserId: number;
  buyerName: string;
  shippingAddress: string;
  country: string;
  itemsJson: Array<{ productId: number; title: string; qty: number; priceIdr: number }>;
  totalIdr: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
}

export interface VanMediaVideoItem {
  id: number;
  creatorUserId: number;
  creatorName: string;
  title: string;
  description: string;
  category: string;
  hashtags: string;
  thumbnailUrl: string;
  videoUrl: string;
  isShort: boolean;
  audioTrackName: string;
  editMetaJson: {
    trimStart?: number;
    trimEnd?: number;
    filter?: string;
    overlayText?: string;
    volume?: number;
    speed?: number;
  };
  privacy: 'public' | 'private' | 'draft';
  isLive: boolean;
  durationSec: number;
  viewsCount: number;
  likesCount: number;
  commentsCount: number;
  isFlagged: boolean;
  createdAt: string;
}

export interface VanMediaPhotoItem {
  id: number;
  ownerUserId: number;
  ownerName: string;
  album: 'pribadi' | 'publik' | 'profil' | 'kegiatan' | 'pertanian' | 'perjalanan';
  title: string;
  caption: string;
  imageUrl: string;
  privacy: 'public' | 'private';
  likesCount: number;
  createdAt: string;
}

export interface VanPlaylistItem {
  id: number;
  userId: number;
  name: string;
  videoIdsJson: number[];
  createdAt: string;
}

export interface VanVideoCommentItem {
  id: number;
  videoId: number;
  userId: number;
  authorName: string;
  parentId: number | null;
  content: string;
  createdAt: string;
}

export interface VanNotificationItem {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
}

export interface VanContentReportItem {
  id: number;
  reporterUserId: number | null;
  targetType: string;
  targetId: number;
  reason: string;
  details: string;
  status: string;
  reviewedByEmail: string;
  createdAt: string;
}

export type MusicLanguage = 'id' | 'su' | 'jv' | 'en' | 'ar' | 'ja' | 'es';

export type MusicIconKey =
  | 'music_logo'
  | 'music_home'
  | 'music_genres'
  | 'music_gallery'
  | 'music_karaoke'
  | 'music_dj'
  | 'music_instruments'
  | 'music_disco'
  | 'music_recorder'
  | 'music_world'
  | 'music_community'
  | 'music_admin';

export interface MusicSiteSettingsItem {
  id: number;
  brandName: string;
  slogan: string;
  parentCompany: string;
  primaryColor: string;
  accentColor: string;
  heroBannerUrl: string;
  logoUrl: string;
  defaultAudioQuality: string;
  customIconsJson: Record<string, string>;
  updatedByEmail: string;
  updatedAt: string;
}

export interface MusicCategoryItem {
  id: number;
  slug: string;
  name: string;
  groupType: 'genre' | 'regional';
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MusicCountryItem {
  id: number;
  code: string;
  name: string;
  languageLabel: string;
  traditionalStyle: string;
  modernScene: string;
  featuredGenres: string;
  isActive: boolean;
}

export interface MusicArtistItem {
  id: number;
  name: string;
  artistType: 'singer' | 'band' | 'dj' | 'creator' | 'orchestra';
  countryCode: string;
  genreSlug: string;
  bio: string;
  avatarUrl: string;
  followerCount: number;
  isVerified: boolean;
}

export interface MusicAlbumItem {
  id: number;
  title: string;
  artistId: number | null;
  artistName: string;
  countryCode: string;
  genreSlug: string;
  releaseYear: string;
  coverUrl: string;
  licenseType: string;
}

export interface MusicLyricLine {
  timeSec: number;
  line: string;
}

export interface MusicTrackItem {
  id: number;
  slug: string;
  title: string;
  artistName: string;
  albumTitle: string;
  categorySlug: string;
  countryCode: string;
  regionLabel: string;
  bpm: number;
  musicalKey: string;
  durationSec: number;
  coverUrl: string;
  audioUrl: string;
  synthPreset: string;
  lyricsJson: MusicLyricLine[];
  licenseStatus: 'official_studio' | 'creative_commons' | 'user_licensed';
  licenseOwner: string;
  allowOffline: boolean;
  isFeaturedToday: boolean;
  isEditorPick: boolean;
  isTrending: boolean;
  isKaraokeReady: boolean;
  playsCount: number;
  likesCount: number;
  uploadedByUserId: number | null;
  createdAt: string;
}

export interface MusicPlaylistItem {
  id: number;
  title: string;
  description: string;
  ownerUserId: number | null;
  ownerName: string;
  countryCode: string;
  isPublic: boolean;
  isOfficial: boolean;
  trackIdsJson: number[];
  coverUrl: string;
  createdAt: string;
}

export interface MusicRecordingItem {
  id: number;
  userId: number;
  authorName: string;
  title: string;
  sourceType: 'karaoke' | 'instrument' | 'dj_mix' | 'microphone' | 'video_karaoke';
  trackId: number | null;
  mimeType: string;
  durationSec: number;
  mediaDataUrl: string;
  isPublic: boolean;
  likesCount: number;
  createdAt: string;
}

export interface MusicKaraokeRoomItem {
  id: number;
  roomCode: string;
  title: string;
  trackId: number | null;
  hostUserId: number;
  hostName: string;
  isCompetition: boolean;
  participantsJson: Array<{ userId: number; name: string; score: number }>;
  isLive: boolean;
  createdAt: string;
}

export interface MusicInstrumentItem {
  id: number;
  slug: string;
  name: string;
  family: 'keyboard' | 'string' | 'percussion' | 'wind' | 'traditional' | 'electronic';
  originLabel: string;
  description: string;
  isEnabled: boolean;
  sortOrder: number;
}

export interface MusicCommentItem {
  id: number;
  targetType: 'track' | 'recording';
  targetId: number;
  userId: number;
  authorName: string;
  content: string;
  createdAt: string;
}

export interface MusicReportItem {
  id: number;
  reporterUserId: number | null;
  targetType: string;
  targetId: number;
  reason: string;
  details: string;
  status: string;
  reviewedByEmail: string;
  createdAt: string;
}

export interface MusicUserPreferencesItem {
  id: number;
  userId: number;
  themeMode: 'dark' | 'light';
  accentColor: string;
  bgStyle: 'concert' | 'minimal' | 'animated_wave';
  audioQuality: 'standard' | 'high' | 'studio';
  language: MusicLanguage;
  eqPresetJson: { bass: number; lowMid: number; mid: number; highMid: number; treble: number };
  notificationsEnabled: boolean;
  isProfilePublic: boolean;
  micGain: number;
  cameraAllowed: boolean;
}

export type MuslimIconKey =
  | 'muslim_logo'
  | 'muslim_home'
  | 'muslim_prayer'
  | 'muslim_adzan'
  | 'muslim_quran'
  | 'muslim_ngaji'
  | 'muslim_tilawah'
  | 'muslim_ceramah'
  | 'muslim_calendar'
  | 'muslim_doa'
  | 'muslim_tasbih'
  | 'muslim_history'
  | 'muslim_hadith'
  | 'muslim_qibla';

export interface MuslimSiteSettingsItem {
  id: number;
  brandName: string;
  subtitle: string;
  parentCompany: string;
  primaryColor: string;
  accentColor: string;
  heroBannerUrl: string;
  logoUrl: string;
  customIconsJson: Record<string, string>;
  updatedByEmail: string;
  updatedAt: string;
}

export interface MuslimCategoryItem {
  id: number;
  slug: string;
  name: string;
  sectionGroup: string;
  description: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MuslimPrayerStep {
  stepNo: number;
  movement: string;
  arabic: string;
  latin: string;
  translation: string;
}

export interface MuslimPrayerGuideItem {
  id: number;
  slug: string;
  title: string;
  categoryType: string;
  rakaatInfo: string;
  summary: string;
  stepsJson: MuslimPrayerStep[];
  beginnerGuide: string;
  sortOrder: number;
}

export interface MuslimNgajiLessonItem {
  id: number;
  slug: string;
  levelGroup: string;
  title: string;
  arabicSample: string;
  latinSample: string;
  pronunciationTip: string;
  explanation: string;
  sortOrder: number;
}

export interface MuslimAudioMediaItem {
  id: number;
  slug: string;
  mediaKind: 'adzan' | 'tilawah' | 'ceramah' | 'shalawat';
  categorySlug: string;
  title: string;
  speakerOrQari: string;
  sourceAttribution: string;
  description: string;
  transcript: string;
  audioUrl: string;
  videoUrl: string;
  durationLabel: string;
  isVerifiedSource: boolean;
  createdAt: string;
}

export interface MuslimDuaItem {
  id: number;
  slug: string;
  categoryName: string;
  title: string;
  arabicText: string;
  latinText: string;
  translationId: string;
  sourceRef: string;
  sortOrder: number;
}

export interface MuslimHadithItem {
  id: number;
  slug: string;
  collectionName: string;
  topicCategory: string;
  hadithNumber: string;
  gradeStatus: string;
  arabicText: string;
  translationId: string;
  narratorInfo: string;
  notes: string;
}

export interface MuslimHistoryItem {
  id: number;
  slug: string;
  eraGroup: 'para_nabi' | 'sirah_nabi' | 'peradaban_islam';
  chronologyOrder: number;
  title: string;
  periodLabel: string;
  keyFigures: string;
  locationLabel: string;
  summary: string;
  historicalReference: string;
  authenticityNote: string;
}

export interface MuslimAsmaulHusnaItem {
  id: number;
  number: number;
  arabic: string;
  latin: string;
  meaningId: string;
  explanation: string;
}

export interface MuslimKidsQuizItem {
  id: number;
  slug: string;
  categoryName: string;
  question: string;
  optionsJson: string[];
  correctIndex: number;
  explanation: string;
  isPublished: boolean;
}

export interface MuslimUserPreferencesItem {
  id: number;
  userId: number;
  cityLabel: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  calculationMethod: number;
  timeZone: string;
  tuneOffsets: string;
  adzanEnabled: boolean;
  selectedMuadzin: string;
  silentMode: boolean;
  adzanVolume: number;
  fontSizePx: number;
  nightReadMode: boolean;
  lastReadSurah: number;
  lastReadAyah: number;
  favoritesJson: string[];
  historyJson: Array<{ kind: string; id: string; title: string; visitedAt: string }>;
  notificationsEnabled: boolean;
  languageCode: string;
}

export interface MuslimTasbihHistoryItem {
  id: number;
  userId: number;
  dhikrLabel: string;
  arabicText: string;
  targetCount: number;
  completedCount: number;
  recordedAt: string;
}

export interface MuslimReportItem {
  id: number;
  reporterUserId: number | null;
  targetType: string;
  targetId: number;
  reason: string;
  details: string;
  status: string;
  reviewedByEmail: string;
  createdAt: string;
}

// ========================
// GENVAR BEAUTY STUDIO (PT GENVAR WORLD)
// ========================
export type BeautyMotionSpeed = 'slow' | 'normal' | 'fast';
export type BeautyMotionPreset = 'editorial' | 'aurora' | '3d-float' | 'minimal';

export interface BeautyDesignItem {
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
  animationStyle: BeautyMotionPreset;
  updatedAt: string;
}

export interface BeautyHeroSlide {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetTab: string;
  imageUrl: string;
  accentColor: string;
}

export interface BeautySettingsItem {
  id: number;
  moduleKey: string;
  isPermanentCore: boolean;
  brandName: string;
  tagline: string;
  slogan: string;
  parentCompany: string;
  royalBlueColor: string;
  electricBlueColor: string;
  softPinkColor: string;
  elegantPurpleColor: string;
  silverColor: string;
  logoUrl: string;
  mascotName: string;
  mascotEnabled: boolean;
  promoBannerText: string;
  heroImageUrl: string;
  secondaryHeroImageUrl: string;
  heroSlidesJson: BeautyHeroSlide[];
  motionEnabled: boolean;
  motionSpeed: BeautyMotionSpeed;
  motionPreset: BeautyMotionPreset;
  tilt3dEnabled: boolean;
  backgroundStyle: string;
  customIconsJson: Record<string, string>;
  savedDesignsJson: BeautyDesignItem[];
  updatedByEmail: string;
  updatedAt: string;
}

export interface BeautyCategoryItem {
  id: number;
  slug: string;
  name: string;
  sectionGroup: 'skincare' | 'makeup' | 'hair' | 'body' | 'equipment' | 'salon' | 'fragrance' | 'accessories';
  description: string;
  imageUrl: string;
  iconName: string;
  sortOrder: number;
  isActive: boolean;
}

export interface BeautyProductItem {
  id: number;
  slug: string;
  categorySlug: string;
  sectionGroup: 'skincare' | 'makeup' | 'hair' | 'body' | 'fragrance' | 'accessories';
  name: string;
  brand: string;
  description: string;
  priceIdr: number;
  originalPriceIdr: number;
  stock: number;
  rating: number;
  reviewCount: number;
  badgeText: string;
  imageUrl: string;
  usageGuide: string;
  keyIngredients: string;
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface BeautyEquipmentItem {
  id: number;
  slug: string;
  categoryName: string;
  name: string;
  brand: string;
  description: string;
  priceIdr: number;
  stock: number;
  powerSpec: string;
  usageGuide: string;
  safetyNote: string;
  imageUrl: string;
  isProfessionalGrade: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface BeautyServiceItem {
  id: number;
  slug: string;
  serviceCategory: string;
  title: string;
  specialistName: string;
  specialistRole: string;
  durationMinutes: number;
  priceIdr: number;
  availableSlotsJson: string[];
  description: string;
  procedureSteps: string;
  imageUrl: string;
  rating: number;
  isActive: boolean;
}

export interface BeautyOrderLineItem {
  itemType: 'product' | 'equipment' | 'service';
  itemId: number;
  name: string;
  unitPriceIdr: number;
  quantity: number;
  bookingDate?: string;
  bookingSlot?: string;
}

export interface BeautyOrderItem {
  id: number;
  orderCode: string;
  userId: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  orderType: 'shop' | 'salon_booking' | 'mixed';
  itemsJson: BeautyOrderLineItem[];
  totalAmountIdr: number;
  paymentMethod: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  gatewayProvider: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface BeautyGalleryItem {
  id: number;
  slug: string;
  categorySlug: string;
  mediaKind: 'photo' | 'video';
  title: string;
  description: string;
  mediaUrl: string;
  thumbnailUrl: string;
  uploadedByUserId: number | null;
  uploadedByName: string;
  isApproved: boolean;
  createdAt: string;
}

export interface BeautyTutorialItem {
  id: number;
  slug: string;
  trackSlug: string;
  title: string;
  level: string;
  durationLabel: string;
  instructorName: string;
  summary: string;
  stepsJson: string[];
  videoUrl: string;
  thumbnailUrl: string;
  articleBody: string;
  isPublished: boolean;
  createdAt: string;
}

export interface BeautyFavoriteItem {
  id: number;
  userId: number;
  itemType: 'product' | 'equipment' | 'service' | 'tutorial';
  itemId: number;
  createdAt: string;
}

export interface BeautyUserItem {
  id: number;
  userId: number;
  displayName: string;
  email: string;
  skinType: string;
  hairType: string;
  beautyGoals: string;
  roleTier: string;
  totalOrders: number;
  designerProjectsJson: BeautyDesignItem[];
  isActive: boolean;
  updatedAt: string;
}

export interface BeautyPaymentGatewayStatus {
  onlineGatewayConfigured: boolean;
  configuredProviders: string[];
  availableMethods: Array<{
    id: string;
    label: string;
    requiresGatewayConfig: boolean;
    availableNow: boolean;
    note: string;
  }>;
}

// ========================
// GENVAR WEDDING (PT GENVAR WORLD)
// ========================
export type WeddingLanguage = 'id' | 'en' | 'ar' | 'zh' | 'ja' | 'ko' | 'fr' | 'es' | 'de' | string;

export interface WeddingTemplatePalette {
  primary: string;
  secondary: string;
  gold: string;
  bg: string;
  surface: string;
  text: string;
  accent: string;
}

export interface WeddingTemplateItem {
  id: number;
  slug: string;
  name: string;
  category: string;
  cultureOrigin: string;
  tagline: string;
  description: string;
  previewImageUrl: string;
  paletteJson: WeddingTemplatePalette;
  fontFamily: string;
  ornamentStyle: string;
  animationPreset: string;
  isPremium: boolean;
  priceIdr: number;
  isActive: boolean;
  sortOrder: number;
}

export interface WeddingLoveStoryChapter {
  year: string;
  title: string;
  story: string;
}

export interface WeddingProfileItem {
  id: number;
  userId: number;
  groomName: string;
  groomParents: string;
  groomInstagram: string;
  brideName: string;
  brideParents: string;
  brideInstagram: string;
  coupleTagline: string;
  loveStoryJson: WeddingLoveStoryChapter[];
  groomPhotoUrl: string;
  bridePhotoUrl: string;
  couplePhotoUrl: string;
  preweddingVideoUrl: string;
  preferredLanguage: string;
  createdAt: string;
  updatedAt: string;
}

export interface WeddingRundownItem {
  time: string;
  title: string;
  iconKey: string;
  notes: string;
}

export interface WeddingDecor3DConfig {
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
}

export interface WeddingInvitationItem {
  id: number;
  userId: number;
  profileId: number | null;
  templateSlug: string;
  slug: string;
  title: string;
  openingGreeting: string;
  akadDate: string;
  akadTime: string;
  akadVenue: string;
  akadAddress: string;
  resepsiDate: string;
  resepsiTime: string;
  resepsiVenue: string;
  resepsiAddress: string;
  latitude: number;
  longitude: number;
  dressCodeJson: string[];
  rundownJson: WeddingRundownItem[];
  musicTrackKey: string;
  customMusicUrl: string;
  customColorsJson: Partial<WeddingTemplatePalette>;
  decor3dConfigJson: WeddingDecor3DConfig;
  giftAccountsJson: Array<{ bankName: string; accountName: string; accountNumber: string }>;
  isPublished: boolean;
  isSampleDemo: boolean;
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface WeddingEventItem {
  id: number;
  userId: number;
  invitationId: number | null;
  eventType: string;
  title: string;
  eventDate: string;
  eventTime: string;
  venueName: string;
  budgetLimitIdr: number;
  budgetSpentIdr: number;
  checklistJson: Array<{ id: string; label: string; done: boolean }>;
  tasksJson: Array<{ id: string; task: string; assignee: string; due: string; done: boolean }>;
  needsJson: Array<{ item: string; qty: string; estCostIdr: number }>;
  vendorAssignmentsJson: Array<{ vendorName: string; category: string; phone: string }>;
  reminderDaysBefore: number;
  status: string;
  createdAt: string;
}

export interface WeddingGuestItem {
  id: number;
  userId: number;
  invitationId: number;
  guestName: string;
  familyGroup: string;
  phoneNumber: string;
  email: string;
  vipTier: string;
  inviteToken: string;
  rsvpStatus: string;
  attendeesCount: number;
  checkedIn: boolean;
  checkedInAt: string | null;
  whatsappSent: boolean;
  createdAt: string;
}

export interface WeddingRsvpItem {
  id: number;
  invitationId: number;
  guestId: number | null;
  guestName: string;
  attendanceStatus: 'hadir' | 'tidak_hadir' | 'ragu';
  guestsCount: number;
  eventChoice: string;
  notes: string;
  checkinToken: string;
  createdAt: string;
}

export interface WeddingVendorItem {
  id: number;
  ownerUserId: number | null;
  slug: string;
  categorySlug: string;
  businessName: string;
  city: string;
  tagline: string;
  description: string;
  priceStartIdr: number;
  rating: number;
  reviewCount: number;
  portfolioJson: string[];
  contactPhone: string;
  contactEmail: string;
  coverImageUrl: string;
  isVerifiedPartner: boolean;
  isActive: boolean;
  createdAt: string;
}

export interface WeddingServiceItem {
  id: number;
  vendorId: number;
  slug: string;
  title: string;
  categorySlug: string;
  description: string;
  priceIdr: number;
  durationLabel: string;
  inclusionsJson: string[];
  isActive: boolean;
}

export interface WeddingBookingItem {
  id: number;
  userId: number;
  vendorId: number;
  serviceId: number | null;
  invitationId: number | null;
  bookingCode: string;
  eventDate: string;
  venueCity: string;
  notes: string;
  totalPriceIdr: number;
  bookingStatus: string;
  paymentStatus: string;
  createdAt: string;
}

export interface WeddingPaymentItem {
  id: number;
  userId: number | null;
  invitationId: number | null;
  bookingId: number | null;
  paymentKind: 'amplop_digital' | 'booking' | 'subscription';
  senderOrPayerName: string;
  amountIdr: number;
  paymentMethod: string;
  gatewayProvider: string;
  referenceCode: string;
  proofNoteOrUrl: string;
  paymentStatus: string;
  createdAt: string;
}

export interface WeddingGalleryItem {
  id: number;
  userId: number | null;
  invitationId: number | null;
  mediaKind: 'photo' | 'video' | 'collage';
  title: string;
  caption: string;
  mediaUrl: string;
  thumbnailUrl: string;
  filterPresetJson: { brightness?: number; contrast?: number; saturate?: number; sepia?: number; frame?: string };
  musicKey: string;
  isPublic: boolean;
  createdAt: string;
}

export interface WeddingMessageItem {
  id: number;
  invitationId: number;
  senderName: string;
  relationship: string;
  message: string;
  isApproved: boolean;
  createdAt: string;
}

export interface WeddingReviewItem {
  id: number;
  userId: number | null;
  vendorId: number;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface WeddingSubscriptionItem {
  id: number;
  userId: number;
  planSlug: string;
  planName: string;
  planType: string;
  priceIdr: number;
  featuresJson: string[];
  status: string;
  startedAt: string;
  expiresAt: string | null;
}

export interface WeddingLiveStreamItem {
  id: number;
  userId: number;
  invitationId: number | null;
  streamKey: string;
  title: string;
  streamUrl: string;
  privacyMode: 'public' | 'private_family';
  accessCode: string;
  isLive: boolean;
  replayUrl: string;
  chatHistoryJson: Array<{ id: string; sender: string; text: string; createdAt: string }>;
  updatedAt: string;
}

export interface WeddingSettingsItem {
  id: number;
  moduleKey: string;
  brandName: string;
  slogan: string;
  parentCompany: string;
  logoUrl: string;
  heroBannerUrl: string;
  royalBlueColor: string;
  champagneGoldColor: string;
  emeraldColor: string;
  softPinkColor: string;
  motionEnabled: boolean;
  floatingPetalsEnabled: boolean;
  customLanguagesJson: Array<{ code: string; name: string; rtl?: boolean; strings: Record<string, string> }>;
  updatedByEmail: string;
  updatedAt: string;
}

// ========================
// PT GENVAR WORLD — MEGA DIGITAL ECOSYSTEM (20 MODULES + PLATFORM HUBS)
// ========================
export type MegaRole =
  | 'super_admin'
  | 'direktur'
  | 'admin_genvar_world'
  | 'admin_gjtv'
  | 'admin_modul'
  | 'manager'
  | 'staff'
  | 'partner'
  | 'mitra'
  | 'member'
  | 'moderator'
  | 'editor'
  | 'user'
  | 'pengunjung';

export interface MegaExtraPageDef {
  slug: string;
  title: string;
  template: 'catalog' | 'gallery' | 'article_hub' | 'booking_desk' | 'community_board';
  summary: string;
}

export interface MegaModuleConfigItem {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  categoryGroup: string;
  iconKey: string;
  customIconUrl: string;
  bannerUrl: string;
  primaryColor: string;
  accentColor: string;
  sortOrder: number;
  isEnabled: boolean;
  isCorePermanent: boolean;
  parentSlug: string;
  allowedRolesJson: MegaRole[];
  subcategoriesJson: string[];
  extraPagesJson: MegaExtraPageDef[];
  settingsJson: Record<string, unknown>;
  updatedByEmail: string;
  updatedAt: string;
}

export interface MegaModuleRecordItem {
  id: number;
  moduleSlug: string;
  recordKind: string;
  category: string;
  subcategory: string;
  title: string;
  subtitle: string;
  description: string;
  amountValue: number;
  currency: string;
  locationLabel: string;
  latitude: number | null;
  longitude: number | null;
  mediaUrl: string;
  videoUrl: string;
  externalUrl: string;
  status: string;
  isPrivate: boolean;
  ownerUserId: number | null;
  ownerName: string;
  metadataJson: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type MegaNotificationCategory =
  | 'message'
  | 'order'
  | 'schedule'
  | 'activity'
  | 'announcement'
  | 'module_update'
  | 'security'
  | 'admin_audit';

export interface MegaNotificationItem {
  id: number;
  userId: number | null;
  category: MegaNotificationCategory;
  moduleSlug: string;
  title: string;
  message: string;
  actionUrl: string;
  isRead: boolean;
  createdAt: string;
}

export interface MegaCloudFileItem {
  id: number;
  userId: number;
  folderName: string;
  fileName: string;
  fileKind: 'photo' | 'video' | 'document' | 'audio' | 'other';
  mimeType: string;
  sizeBytes: number;
  dataOrUrl: string;
  isPrivate: boolean;
  tags: string;
  createdAt: string;
}

export interface MegaSpaceSceneItem {
  id: number;
  sceneKind: 'avatar' | 'building' | 'chat';
  userId: number | null;
  roomSlug: string;
  label: string;
  posX: number;
  posY: number;
  posZ: number;
  colorHex: string;
  message: string;
  metadataJson: Record<string, unknown>;
  updatedAt: string;
}

export interface MegaGlobalAppearanceItem {
  id: number;
  configKey: string;
  brandName: string;
  slogan: string;
  parentCompany: string;
  companyEmail: string;
  companyWebsite: string;
  companyAddress: string;
  logoUrl: string;
  backgroundUrl: string;
  heroBannerUrl: string;
  themeMode: 'dark_navy' | 'midnight_royal' | 'crystal_light';
  royalBlueColor: string;
  electricBlueColor: string;
  emeraldGreenColor: string;
  silverColor: string;
  fontFamily: 'Plus Jakarta Sans' | 'DM Sans' | 'Playfair Display' | 'Space Grotesk';
  layoutMode: 'sidebar_classic' | 'sidebar_compact' | 'topbar_wide';
  customMenuJson: Array<{ slug: string; label: string; visible: boolean }>;
  customPagesJson: Array<{ slug: string; title: string; content: string; published: boolean }>;
  updatedByEmail: string;
  updatedAt: string;
}

export interface MegaWidgetPreferenceItem {
  id: number;
  userId: number;
  widgetsJson: Array<{
    id: string;
    title: string;
    kind: 'stats_3d' | 'module_counts' | 'clock_calendar' | 'activities' | 'quick_calc' | 'notifications';
    size: 'sm' | 'md' | 'lg';
    order: number;
    visible: boolean;
  }>;
  updatedAt: string;
}

// ========================
// PT GENVAR WORLD — PERMANENT MASTER EXPANSION TYPES
// ========================
export interface ExpansionGenbumiEarthquake {
  id: string;
  occurredAt: string;
  magnitude: number;
  depthKm: string;
  region: string;
  coordinates: string;
  latitude: number;
  longitude: number;
  potential: string;
  felt: string;
  shakemapUrl: string;
  sourceName: string;
  dataKind: 'live' | 'delayed' | 'cached';
}

export interface ExpansionGenbumiWeather {
  locationName: string;
  country: string;
  latitude: number;
  longitude: number;
  temperatureC: number;
  humidityPct: number;
  windSpeedKmh: number;
  precipitationMm: number;
  weatherCode: number;
  conditionLabel: string;
  extremeAlert: string;
  dailyForecast: Array<{
    date: string;
    tempMaxC: number;
    tempMinC: number;
    precipMm: number;
    conditionLabel: string;
  }>;
  sourceName: string;
  dataKind: 'live' | 'delayed' | 'unconnected';
  fetchedAt: string;
}

export interface ExpansionGenlokerEntryItem {
  id: number;
  entryKind: 'job' | 'government' | 'visa_guide' | 'cv_profile' | 'application';
  countryCode: string;
  countryName: string;
  sector: string;
  title: string;
  organization: string;
  educationLevel: string;
  experienceLevel: string;
  minAgeNote: string;
  salaryMonthly: number;
  salaryCurrency: string;
  summary: string;
  officialUrl: string;
  status: string;
  isPrivate: boolean;
  userId: number | null;
  metadataJson: Record<string, unknown>;
  createdAt: string;
}

export interface ExpansionBuildingProjectItem {
  id: number;
  projectKind: 'architecture' | 'equipment' | 'rab_estimate' | 'directory' | 'ai_concept' | 'user_upload';
  category: string;
  title: string;
  subtitle: string;
  description: string;
  areaSqm: number;
  estimatedCostIdr: number;
  currency: string;
  modelKey: string;
  mediaUrl: string;
  userId: number | null;
  isPrivate: boolean;
  metadataJson: Record<string, unknown>;
  createdAt: string;
}

export type VerifiedStatusKind =
  | 'Terverifikasi oleh platform'
  | 'Belum terverifikasi'
  | 'Tidak dapat dipastikan'
  | 'Menunggu pemeriksaan';

export interface ExpansionVerifiedCheckItem {
  id: number;
  platformSlug: string;
  platformName: string;
  accountHandle: string;
  profileUrl: string;
  accountType: 'personal' | 'creator' | 'business';
  verificationStatus: VerifiedStatusKind;
  evidenceNote: string;
  userId: number | null;
  checkedAt: string;
}

export type TrustRiskLevel =
  | 'Risiko rendah'
  | 'Perlu pemeriksaan lebih lanjut'
  | 'Risiko tinggi'
  | 'Terindikasi penipuan berdasarkan bukti yang ditemukan';

export interface ExpansionTrustScanItem {
  id: number;
  userId: number | null;
  targetName: string;
  username: string;
  profileUrl: string;
  websiteUrl: string;
  phoneInput: string;
  riskLevel: TrustRiskLevel;
  riskScore: number;
  reasonsJson: string[];
  indicatorsJson: string[];
  protectionStepsJson: string[];
  sourceLabel: string;
  limitationNote: string;
  scannedAt: string;
}

export interface ExpansionAccountHealthLogItem {
  id: number;
  userId: number;
  logKind: 'security_check' | 'posting_plan' | 'metrics_growth' | 'revenue_entry';
  platform: string;
  title: string;
  followersCount: number;
  engagementRatePct: number;
  revenueAmountIdr: number;
  notes: string;
  scheduledDate: string;
  checklistJson: Record<string, boolean>;
  createdAt: string;
}

export interface ExpansionDeveloperAssetItem {
  id: number;
  assetKind: 'api_key_meta' | 'source_code' | 'nocode_page' | 'lowcode_flow' | 'plugin' | 'integration' | 'monitor_error';
  slug: string;
  title: string;
  category: string;
  envVarName: string;
  connectionStatus: 'TERHUBUNG' | 'BELUM TERHUBUNG' | 'TERSIMPAN';
  codeOrConfig: string;
  isActive: boolean;
  metadataJson: Record<string, unknown>;
  updatedByEmail: string;
  updatedAt: string;
}

export interface ExpansionAppDirectoryItem {
  id: number;
  slug: string;
  name: string;
  category: string;
  description: string;
  iconKey: string;
  logoUrl: string;
  officialUrl: string;
  integrationStatus: 'TERHUBUNG' | 'BELUM TERHUBUNG';
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
}
export interface MegaActivityLogItem {
  id: number;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetModule: string;
  details: string;
  createdAt: string;
}

// ==========================================
// MODUL 5 — GENVAR WORLD DRAMA & MOVIE CENTER TYPES
// ==========================================
export type EntertainmentAccessTier = 'free' | 'premium' | 'vip';

export interface EntertainmentCategoryItem {
  id: number;
  slug: string;
  name: string;
  mediaKind: 'drama' | 'movie' | 'live';
  countryCode: string;
  description: string;
  subcategoriesJson: string[];
  sortOrder: number;
  isActive: boolean;
}

export interface EntertainmentGenreItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  accentHex: string;
  sortOrder: number;
  isActive: boolean;
}

export interface EntertainmentSubtitleItem {
  id: number;
  targetType: 'movie' | 'episode';
  movieId: number | null;
  episodeId: number | null;
  languageCode: string;
  languageLabel: string;
  format: 'vtt' | 'srt';
  vttContent: string;
  subtitleUrl: string;
  isDefault: boolean;
}

export interface EntertainmentSeasonItem {
  id: number;
  dramaId: number;
  seasonNumber: number;
  title: string;
  synopsis: string;
  releaseYear: number;
  posterUrl: string;
  episodeCount: number;
}

export interface EntertainmentEpisodeItem {
  id: number;
  dramaId: number;
  seasonId: number;
  episodeNumber: number;
  title: string;
  synopsis: string;
  durationMin: number;
  durationSec: number;
  introEndSec: number;
  thumbnailUrl: string;
  videoUrl: string;
  hlsUrl: string;
  dashUrl: string;
  qualityUrlsJson: Record<string, string>;
  audioLanguagesJson: string[];
  allowOfflineDownload: boolean;
  isDemo: boolean;
  status: string;
  subtitles?: EntertainmentSubtitleItem[];
}

export interface EntertainmentDramaItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  synopsis: string;
  categorySlug: string;
  subcategory: string;
  country: string;
  releaseYear: number;
  genresJson: string[];
  castJson: string[];
  director: string;
  posterUrl: string;
  bannerUrl: string;
  trailerUrl: string;
  accessTier: EntertainmentAccessTier;
  ratingAvg: number;
  ratingCount: number;
  viewsCount: number;
  totalEpisodes: number;
  isDemo: boolean;
  isFeatured: boolean;
  isOriginal: boolean;
  isTrending: boolean;
  allowOfflineDownload: boolean;
  licenseOwner: string;
  status: string;
  createdAt: string;
}

export interface EntertainmentMovieItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  synopsis: string;
  categorySlug: string;
  country: string;
  releaseYear: number;
  durationMin: number;
  genresJson: string[];
  castJson: string[];
  director: string;
  posterUrl: string;
  bannerUrl: string;
  trailerUrl: string;
  videoUrl: string;
  hlsUrl: string;
  dashUrl: string;
  qualityUrlsJson: Record<string, string>;
  audioLanguagesJson: string[];
  accessTier: EntertainmentAccessTier;
  ratingAvg: number;
  ratingCount: number;
  viewsCount: number;
  isDemo: boolean;
  isFeatured: boolean;
  isOriginal: boolean;
  isTrending: boolean;
  allowOfflineDownload: boolean;
  licenseOwner: string;
  status: string;
  createdAt: string;
  subtitles?: EntertainmentSubtitleItem[];
}

export interface EntertainmentWatchHistoryItem {
  id: number;
  userId: number;
  contentType: 'drama' | 'movie' | 'live';
  dramaId: number | null;
  episodeId: number | null;
  movieId: number | null;
  title: string;
  posterUrl: string;
  seasonNumber: number;
  episodeNumber: number;
  lastPositionSec: number;
  durationSec: number;
  completed: boolean;
  watchedAt: string;
}

export interface EntertainmentFavoriteItem {
  id: number;
  userId: number;
  listType: 'favorite' | 'watchlist';
  contentType: 'drama' | 'movie';
  dramaId: number | null;
  movieId: number | null;
  title: string;
  posterUrl: string;
  genresJson: string[];
  releaseYear: number;
  createdAt: string;
}

export interface EntertainmentReviewItem {
  id: number;
  userId: number;
  authorName: string;
  contentType: 'drama' | 'movie';
  dramaId: number | null;
  movieId: number | null;
  rating: number;
  comment: string;
  isPublished: boolean;
  createdAt: string;
}

export interface EntertainmentLiveChannelItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  description: string;
  posterUrl: string;
  streamUrl: string;
  hlsUrl: string;
  scheduleTime: string;
  isLive: boolean;
  isLicensed: boolean;
  licenseOwner: string;
  accessTier: EntertainmentAccessTier;
  viewerCount: number;
  status: string;
}

export type ConnectivityCategory =
  | 'internet'
  | 'pulsa'
  | 'data_kuota'
  | 'wifi_install'
  | 'listrik'
  | 'unlimited_contract';

export type ConnectivityProviderStatus = 'TERHUBUNG' | 'BELUM TERHUBUNG';

export interface ConnectivityProviderItem {
  id: number;
  slug: string;
  name: string;
  providerType: string;
  endpointUrl: string;
  envVarName: string;
  hasConfiguredSecret: boolean;
  secretMasked: string;
  connectionStatus: ConnectivityProviderStatus;
  autoRetryEnabled: boolean;
  maxRetries: number;
  isActive: boolean;
  notes: string;
  updatedAt: string;
}

export interface ConnectivityProductItem {
  id: number;
  slug: string;
  title: string;
  category: ConnectivityCategory;
  operatorName: string;
  regionScope: 'nasional' | 'lokal';
  regionDetail: string;
  billingCycle: 'sekali' | 'harian' | 'mingguan' | 'bulanan' | 'tahunan';
  speedMbps: number;
  quotaLabel: string;
  fupPolicy: string;
  validityDays: number;
  baseCostIdr: number;
  profitMarginIdr: number;
  sellingPriceIdr: number;
  isUnlimitedContract: boolean;
  contractTier: string;
  specsJson: string[];
  spaceTargetsJson: string[];
  isFeatured: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface ConnectivitySubscriptionItem {
  id: number;
  userId: number;
  productId: number | null;
  orderId: number | null;
  customerLabel: string;
  targetNumberOrMeter: string;
  planTitle: string;
  packageType: string;
  speedMbps: number;
  quotaTotalGb: number;
  quotaRemainingGb: number;
  fupStatus: string;
  status: 'active' | 'pending_payment' | 'pending_provider' | 'expired';
  autoRenew: boolean;
  monthlyFeeIdr: number;
  startedAt: string;
  expiresAt: string;
}

export interface ConnectivityConnectedDevice {
  name: string;
  mac: string;
  ip: string;
  signalPct: number;
  connectedAt: string;
}

export interface ConnectivityWifiRouterItem {
  id: number;
  userId: number;
  subscriptionId: number | null;
  profileName: string;
  spaceType: 'Rumah' | 'Kantor' | 'Toko' | 'Gudang' | 'Sekolah' | 'Perusahaan';
  ssidName: string;
  wifiPassword: string;
  securityProtocol: 'WPA3-Personal' | 'WPA2-PSK' | 'WPA2/WPA3';
  bandMode: '2.4GHz' | '5GHz' | 'Dual-Band 2.4GHz + 5GHz';
  channelNumber: number;
  signalStrengthPct: number;
  signalDbm: number;
  maxMbps: number;
  maxDevices: number;
  isConnected: boolean;
  routerModel: string;
  wanIpLabel: string;
  connectedDevicesJson: ConnectivityConnectedDevice[];
  installationAddress: string;
  updatedAt: string;
}

export interface ConnectivityOrderItem {
  id: number;
  userId: number;
  orderCode: string;
  idempotencyKey: string;
  category: ConnectivityCategory;
  productId: number | null;
  productTitle: string;
  targetNumber: string;
  operatorName: string;
  quantity: number;
  unitPriceIdr: number;
  baseCostIdr: number;
  profitIdr: number;
  totalAmountIdr: number;
  paymentMethod: string;
  paymentStatus: 'pending' | 'paid' | 'failed';
  providerStatus: 'unconnected' | 'queued' | 'processing' | 'success' | 'failed';
  providerRef: string;
  tokenCode: string;
  retryCount: number;
  maxRetries: number;
  gatewayProvider: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface ConnectivityComplaintItem {
  id: number;
  userId: number;
  ticketCode: string;
  category: string;
  targetRef: string;
  subject: string;
  description: string;
  priority: 'normal' | 'tinggi' | 'darurat';
  status: 'open' | 'in_progress' | 'resolved';
  adminNote: string;
  createdAt: string;
  updatedAt: string;
}

export type GjStudioMode =
  | 'logo'
  | 'banner'
  | 'poster'
  | 'graphic'
  | 'photo'
  | 'watermark'
  | 'enhancer'
  | 'video'
  | 'pdf_print'
  | 'templates'
  | 'projects'
  | 'export';

export interface GjStudioTemplateItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  studioMode: string;
  subFormat: string;
  widthPx: number;
  heightPx: number;
  paperFormat: string;
  designJson: Record<string, unknown>;
  thumbnailSvg: string;
  isSystemFree: boolean;
  ownerUserId: number | null;
  isPublic: boolean;
  createdAt: string;
}

export interface GjStudioProjectItem {
  id: number;
  userId: number;
  projectCode: string;
  title: string;
  studioMode: string;
  category: string;
  subFormat: string;
  widthPx: number;
  heightPx: number;
  paperFormat: string;
  colorSpace: string;
  dpi: number;
  designJson: Record<string, unknown>;
  previewDataUrl: string;
  isDraft: boolean;
  versionNumber: number;
  autosavedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface GjStudioRenderJobItem {
  id: number;
  userId: number;
  projectId: number | null;
  jobCode: string;
  jobType: string;
  inputSpec: string;
  outputFormat: string;
  outputWidth: number;
  outputHeight: number;
  fileSizeBytes: number;
  status: string;
  notes: string;
  createdAt: string;
}

export interface SuiteModuleItemRecord {
  id: number;
  moduleSlug: string;
  category: string;
  itemKind: string;
  title: string;
  subtitle: string;
  summary: string;
  body: string;
  countryCode: string;
  region: string;
  periodLabel: string;
  mediaUrl: string;
  documentUrl: string;
  documentName: string;
  sourceName: string;
  sourceUrl: string;
  verificationStatus: string;
  isPinned: boolean;
  isPrivate: boolean;
  ownerUserId: number | null;
  ownerEmail: string;
  ownerName: string;
  metadataJson: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface SuiteModuleSettingsRecord {
  id: number;
  moduleSlug: string;
  displayName: string;
  tagline: string;
  accentColor: string;
  defaultView: string;
  showDisclaimer: boolean;
  allowUserContributions: boolean;
  customHeaderUrl: string;
  notes: string;
  updatedByEmail: string;
  updatedAt: string;
}

export interface SuiteActivityLogRecord {
  id: number;
  userId: number | null;
  userEmail: string;
  moduleSlug: string;
  action: string;
  targetTitle: string;
  details: string;
  createdAt: string;
}

export interface SuiteBrowserStateRecord {
  id: number;
  userId: number;
  stateKind: 'tab' | 'bookmark' | 'history';
  title: string;
  url: string;
  query: string;
  searchType: string;
  isPrivateMode: boolean;
  metadataJson: Record<string, unknown>;
  createdAt: string;
}

// ==============================================================================
// GENVAR WORLD MASTER DESIGN STUDIO TYPES
// ==============================================================================

export interface MasterStudioLogoConfig {
  mainLogoUrl: string;
  dashboardLogoUrl: string;
  loginLogoUrl: string;
  loadingLogoUrl: string;
  faviconUrl: string;
  sizePx: number;
  position: 'left' | 'center' | 'right';
  opacity: number;
  animation: 'none' | 'pulse_glow' | 'float_3d' | 'spin_slow' | 'cyber_scan';
  glow3dEnabled: boolean;
  glowColor: string;
  shadowEnabled: boolean;
  backdropColor: string;
  previousLogos: string[];
}

export interface MasterStudioBackgroundConfig {
  mode: 'solid' | 'gradient' | 'photo' | 'video' | '3d_futuristic' | 'starfield' | 'digital_tech' | 'abstract_neon' | 'transparent';
  globalImageUrl: string;
  globalVideoUrl: string;
  gradientCss: string;
  animationSpeed: number;
  opacity: number;
  brightness: number;
  contrast: number;
  blurPx: number;
  imagePosition: 'center' | 'top' | 'bottom';
  imageSize: 'cover' | 'contain' | 'auto';
  parallaxEnabled: boolean;
  videoLoop: boolean;
  pageOverrides: Record<string, { mode: string; imageUrl?: string; videoUrl?: string; gradientCss?: string }>;
}

export interface MasterStudioColorTheme {
  preset: 'dark' | 'light' | 'neon' | 'luxury_gold' | 'cyber_tech' | 'futuristic_3d' | 'glassmorphism' | 'custom';
  primaryColor: string;
  secondaryColor: string;
  buttonColor: string;
  textColor: string;
  menuColor: string;
  navColor: string;
  sidebarColor: string;
  footerColor: string;
  backgroundColor: string;
  iconColor: string;
  borderColor: string;
  glowColor: string;
  animationColor: string;
}

export interface MasterStudioWelcomeConfig {
  enabled: boolean;
  logoUrl: string;
  bgMode: 'dark_navy' | 'photo' | 'video' | 'gradient' | '3d_particles';
  bgPhotoUrl: string;
  bgVideoUrl: string;
  heading: string;
  subtitle: string;
  tagline: string;
  buttonText: string;
  openingAnimation: 'cinematic' | 'zoom_3d' | 'fade_fast' | 'minimal';
  soundEnabled: boolean;
  durationSec: number;
  allowSkip: boolean;
}

export interface MasterStudioPageSectionItem {
  id: string;
  label: string;
  visible: boolean;
  layoutMode: 'grid' | 'banner' | 'split' | 'compact';
  spacingPx: number;
  titleOverride?: string;
  subtitleOverride?: string;
}

export interface MasterStudioTypographyConfig {
  fontFamily: string;
  baseSizePx: number;
  headingWeight: '600' | '700' | '800' | '900';
  textColor: string;
  letterSpacingEm: number;
  lineHeight: number;
  textAlign: 'left' | 'center' | 'right';
  textShadowEnabled: boolean;
  neonTextEnabled: boolean;
  gradientTextEnabled: boolean;
  textAnimation: 'none' | 'shimmer' | 'reveal';
}

export interface MasterStudioButtonIconConfig {
  iconStyle: 'lucide' | '3d_badge' | 'neon_outline';
  buttonShape: 'rounded' | 'square' | 'glass_bevel';
  borderRadiusPx: number;
  buttonSize: 'sm' | 'md' | 'lg';
  buttonColor: string;
  hoverEffect: 'lift' | 'glow' | 'scale' | 'none';
  clickEffect: 'ripple' | 'press' | 'none';
  clickSoundEnabled: boolean;
}

export interface MasterStudioEffects3dConfig {
  effects3dEnabled: boolean;
  particlesEnabled: boolean;
  lightingGlowEnabled: boolean;
  neonAccentEnabled: boolean;
  hologramGridEnabled: boolean;
  glassmorphismEnabled: boolean;
  glassBlurPx: number;
  rotate3dCards: boolean;
  floatingMotionEnabled: boolean;
  cinematicTransitions: boolean;
  loading3dEnabled: boolean;
  scrollRevealEnabled: boolean;
  intensityPct: number;
}

export interface MasterStudioConfigItem {
  id: number;
  versionNumber: number;
  isDraft: boolean;
  isPublished: boolean;
  studioName: string;
  logoConfigJson: MasterStudioLogoConfig;
  backgroundConfigJson: MasterStudioBackgroundConfig;
  colorThemeJson: MasterStudioColorTheme;
  welcomeConfigJson: MasterStudioWelcomeConfig;
  pageSectionsJson: Record<string, MasterStudioPageSectionItem[]>;
  typographyJson: MasterStudioTypographyConfig;
  buttonIconJson: MasterStudioButtonIconConfig;
  effects3dJson: MasterStudioEffects3dConfig;
  videoEditorJson: Record<string, unknown>;
  studioSettingsJson: {
    manualEditMode: boolean;
    autoSyncNewModules: boolean;
    requirePublishConfirm: boolean;
    maxUploadMb: number;
  };
  notes: string;
  authorEmail: string;
  updatedAt: string;
}

export interface MasterStudioMediaItem {
  id: number;
  folder: 'Foto' | 'Video' | 'Logo' | 'Background' | 'Banner' | 'Slideshow' | 'Desain' | 'Lainnya';
  mediaKind: 'image' | 'video' | 'audio' | 'document';
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  mediaUrl: string;
  tags: string;
  isInUse: boolean;
  usedInSlotsJson: string[];
  ownerEmail: string;
  createdAt: string;
}

export interface MasterStudioSlideItem {
  id: string;
  mediaUrl: string;
  mediaKind: 'image' | 'video';
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaTarget: string;
  durationSec: number;
  transition: 'fade' | 'slide' | 'zoom' | 'cinematic_3d';
}

export interface MasterStudioSlideshowRecord {
  id: number;
  name: string;
  targetSlot: 'homepage' | 'welcome' | 'banner' | 'promo' | 'services' | 'company_profile';
  slidesJson: MasterStudioSlideItem[];
  audioUrl: string;
  isActive: boolean;
  isTemplate: boolean;
  createdAt: string;
}

// ==============================================================================
// GENVAR ENGINEERING WORLD & 5 FUTURE TECH CENTERS TYPES
// ==============================================================================

export type EngineeringLifecycleStage =
  | 'IDEA'
  | 'DESIGN'
  | 'SIMULATION'
  | 'PROTOTYPE'
  | 'TESTING'
  | 'PROFESSIONAL_REVIEW'
  | 'COMPLETED';

export type Engineering3DModelPreset =
  | 'car'
  | 'ev_motor'
  | 'rocket_civil'
  | 'satellite'
  | 'robot_arm'
  | 'factory_machine'
  | 'smart_city_block'
  | 'agri_tractor'
  | 'medical_monitor';

// ==============================================================================
// GENVAR APP WORLD — GLOBAL APPLICATION CENTER TYPES
// ==============================================================================

export interface GenvarAppCategory {
  id: number;
  code: string;
  slug: string;
  nameId: string;
  nameEn: string;
  description: string;
  navGroup: string;
  iconName: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
}

export interface GenvarAppDeveloper {
  id: number;
  slug: string;
  name: string;
  country: string;
  websiteUrl: string;
  supportEmail: string;
  isVerified: boolean;
  verificationNote: string;
  totalAppsCount: number;
  createdAt: string;
}

export interface GenvarAppItem {
  id: number;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  categorySlug: string;
  categoryLabel: string;
  developerId: number | null;
  developerName: string;
  developerVerified: boolean;
  iconUrl: string;
  iconBgColor: string;
  iconInitials: string;
  screenshotsJson: string[];
  platformsJson: string[];
  osCompatibilityJson: Record<string, string>;
  versionLabel: string;
  sizeLabel: string;
  ageRating: string;
  pricingType: string;
  priceUsd: number;
  priceLabel: string;
  countriesJson: string[];
  languagesJson: string[];
  regionalNotes: string;
  officialWebsiteUrl: string;
  googlePlayUrl: string;
  appStoreUrl: string;
  desktopDownloadUrl: string;
  webAppUrl: string;
  officialApkUrl: string;
  apkSafetyNote: string;
  sourceStatus: string;
  ownershipDisclaimer: string;
  permissionsJson: string[];
  featuresJson: string[];
  ratingAvg: number;
  ratingCount: number;
  viewCount: number;
  isPopular: boolean;
  isFeatured: boolean;
  isGenvarPick: boolean;
  isGenvarOfficial: boolean;
  isActive: boolean;
  lastUpdatedDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenvarAppFavorite {
  id: number;
  userId: number;
  appId: number;
  folderName: string;
  listStatus: string;
  personalNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenvarAppReview {
  id: number;
  appId: number;
  userId: number;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  platformUsed: string;
  createdAt: string;
}

export interface GenvarAppSubmission {
  id: number;
  userId: number;
  submitterEmail: string;
  appName: string;
  developerName: string;
  categorySlug: string;
  tagline: string;
  description: string;
  iconUrl: string;
  screenshotsJson: string[];
  platformsJson: string[];
  versionLabel: string;
  sizeLabel: string;
  pricingType: string;
  priceUsd: number;
  officialWebsiteUrl: string;
  googlePlayUrl: string;
  appStoreUrl: string;
  desktopDownloadUrl: string;
  webAppUrl: string;
  permissionsJson: string[];
  featuresJson: string[];
  languagesJson: string[];
  countriesJson: string[];
  reviewStatus: string;
  adminNotes: string;
  approvedAppId: number | null;
  reviewedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenvarAppUpdateItem {
  id: number;
  appId: number;
  versionLabel: string;
  releaseDate: string;
  changelog: string;
  securityPatchNote: string;
  createdAt: string;
}

export interface GenvarAppReport {
  id: number;
  appId: number | null;
  appName: string;
  reporterUserId: number | null;
  reporterEmail: string;
  reasonCategory: string;
  details: string;
  status: string;
  resolutionNote: string;
  reviewedByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenvarAppUserPreference {
  id: number;
  userId: number;
  preferredCountry: string;
  preferredLanguage: string;
  preferredCurrency: string;
  preferredOs: string;
  recentAppIdsJson: number[];
  updatedAt: string;
}

// ==============================================================================
// GENVAR URL WORLD — GLOBAL INTERNET & SMART LINK CENTER TYPES
// ==============================================================================

export interface GenvarLinkFolder {
  id: number;
  userId: number | null;
  name: string;
  description: string;
  colorHex: string;
  isSystem: boolean;
  createdAt: string;
}

export interface GenvarLinkItem {
  id: number;
  userId: number | null;
  folderId: number | null;
  title: string;
  url: string;
  domain: string;
  category: string;
  country: string;
  language: string;
  description: string;
  shortCode: string | null;
  faviconInitials: string;
  faviconColor: string;
  safetyStatus: string;
  safetyNotes: string;
  isReachable: boolean;
  lastCheckedAt: string | null;
  isRecommended: boolean;
  isFavorite: boolean;
  isPublic: boolean;
  ecosystemModuleId: string;
  visitCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface GenvarBookmarkItem {
  id: number;
  userId: number;
  title: string;
  url: string;
  category: string;
  folderName: string;
  isHomepageShortcut: boolean;
  createdAt: string;
}

export interface GenvarBrowserHistoryItem {
  id: number;
  userId: number;
  title: string;
  url: string;
  searchQuery: string;
  searchEngine: string;
  visitType: string;
  visitedAt: string;
}

export interface GenvarDownloadItem {
  id: number;
  userId: number | null;
  fileName: string;
  fileUrl: string;
  sourceDomain: string;
  fileType: string;
  fileSizeLabel: string;
  progressPct: number;
  status: string;
  safetyWarning: string;
  isUserCreated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SmartShoppingOffer {
  id: string;
  marketplace: string;
  storeName: string;
  countryOrigin: string;
  originalPriceUsd: number;
  discountPriceUsd: number;
  voucherDiscountUsd: number;
  shippingUsd: number;
  totalPriceUsd: number;
  rating: number;
  reviewsCount: number;
  shippingDays: number;
  productUrl: string;
  matchType: 'identical' | 'similar';
  verificationSource: 'api_verified' | 'genvar_ecosystem_db' | 'user_verified_manual';
  updatedAt: string;
}

export interface GenvarPriceComparisonItem {
  id: number;
  userId: number | null;
  sourceUrl: string;
  productName: string;
  productImageUrl: string;
  variation: string;
  detectedMarketplace: string;
  offersJson: SmartShoppingOffer[];
  verificationStatus: string;
  currency: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface GenvarUrlUserPreference {
  id: number;
  userId: number;
  countryCode: string;
  languageCode: string;
  currencyCode: string;
  timezone: string;
  defaultSearchEngine: string;
  themeMode: 'dark' | 'light';
  desktopMode: boolean;
  privacyNoHistory: boolean;
  homepageTitle: string;
  homepageUrl: string;
  updatedAt: string;
}

export interface GenvarCreatorLinkPage {
  id: number;
  userId: number;
  slug: string;
  title: string;
  description: string;
  avatarUrl: string;
  themeColor: string;
  linksJson: Array<{ title: string; url: string; iconLabel?: string }>;
  isPublic: boolean;
  viewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface GenvarUrlAdminConfig {
  id: number;
  settingKey: string;
  searchEnginesJson: Array<{ name: string; searchTemplate: string; enabled: boolean }>;
  marketplaceConnectorsJson: Array<{
    id: string;
    name: string;
    country: string;
    searchTemplate: string;
    apiStatus: string;
    note: string;
  }>;
  supportedCountriesJson: Array<{ code: string; name: string; currency: string; timezone: string }>;
  supportedLanguagesJson: Array<{ code: string; name: string }>;
  announcements: string;
  dangerReportsJson: Array<{
    id: string;
    url: string;
    reason: string;
    reporterEmail: string;
    status: string;
    createdAt: string;
  }>;
}

// ==============================================================================
// GENVAR GAME WORLD — GLOBAL GAMING UNIVERSE TYPES (MODULE 72)
// ==============================================================================

export interface GameProjectItem {
  id: number;
  userId: number;
  slug: string;
  title: string;
  genre: string;
  engineType: string;
  creationMode: 'ai' | 'manual' | 'template' | string;
  aiPrompt: string;
  designDocJson: Record<string, unknown>;
  sceneConfigJson: Record<string, unknown>;
  codeHtml: string;
  codeCss: string;
  codeJs: string;
  compiledHtml: string;
  audioConfigJson: Record<string, unknown>;
  status: string;
  publishedGameId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface GameAssetItem {
  id: number;
  creatorUserId: number | null;
  title: string;
  assetType: string;
  category: string;
  description: string;
  previewUrl: string;
  dataPayloadJson: Record<string, unknown>;
  priceIdr: number;
  isFree: boolean;
  isPublished: boolean;
  salesCount: number;
  createdAt: string;
}

export interface GameImportItem {
  id: number;
  userId: number;
  title: string;
  importType: string;
  originalFilename: string;
  fileSizeBytes: number;
  manifestJson: Record<string, unknown>;
  filesSummaryJson: Array<{ path: string; size: number; type: string }>;
  securityScanStatus: string;
  securityScanNotes: string;
  sandboxHtml: string;
  copyrightConfirmed: boolean;
  status: string;
  createdAt: string;
}

export interface GameBuildItem {
  id: number;
  userId: number;
  projectId: number | null;
  gameId: number | null;
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  buildTarget: string;
  permissionsJson: string[];
  signingMode: string;
  buildStatus: string;
  buildLogs: string;
  downloadBundleUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface GamePublicationItem {
  id: number;
  gameId: number;
  projectId: number | null;
  publisherUserId: number | null;
  permanentSlug: string;
  status: string;
  copyrightDeclared: boolean;
  privacyPolicyText: string;
  reviewNotes: string;
  reviewedByEmail: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface GameReviewItem {
  id: number;
  gameId: number;
  userId: number;
  gamerTag: string;
  rating: number;
  comment: string;
  helpfulCount: number;
  createdAt: string;
}

export interface GameLibraryItem {
  id: number;
  userId: number;
  gameId: number;
  ownershipType: string;
  isDownloaded: boolean;
  installedVersion: string;
  lastPlayedAt: string;
  createdAt: string;
}

export interface GameProgressItem {
  id: number;
  userId: number;
  gameId: number;
  levelNumber: number;
  score: number;
  progressPct: number;
  stateJson: Record<string, unknown>;
  updatedAt: string;
}

export interface GameOrderItem {
  id: number;
  orderCode: string;
  userId: number;
  itemsJson: Array<{ itemType: string; itemId: number; title: string; priceIdr: number }>;
  subtotalIdr: number;
  voucherCode: string;
  discountIdr: number;
  totalIdr: number;
  currency: string;
  paymentMethod: string;
  status: string;
  refundStatus: string;
  createdAt: string;
}

export interface GameCreatorProfileItem {
  id: number;
  userId: number;
  studioName: string;
  bio: string;
  websiteUrl: string;
  country: string;
  isVerified: boolean;
  supportEmail: string;
  payoutBankInfo: string;
  totalFollowers: number;
  createdAt: string;
}

export interface GameCreatorRevenueItem {
  id: number;
  userId: number;
  grossSalesIdr: number;
  platformCommissionIdr: number;
  availableBalanceIdr: number;
  withdrawnTotalIdr: number;
  updatedAt: string;
}

export interface GamePayoutItem {
  id: number;
  userId: number;
  amountIdr: number;
  destinationInfo: string;
  status: string;
  adminNote: string;
  createdAt: string;
}

export interface GameReportItem {
  id: number;
  gameId: number;
  reporterUserId: number | null;
  reporterEmail: string;
  reason: string;
  details: string;
  status: string;
  resolutionNote: string;
  createdAt: string;
}

export interface GameModerationLogItem {
  id: number;
  adminEmail: string;
  actionType: string;
  targetType: string;
  targetId: string;
  notes: string;
  createdAt: string;
}

export interface GameAnalyticsItem {
  id: number;
  gameId: number;
  playsCount: number;
  uniquePlayersCount: number;
  downloadsCount: number;
  purchasesCount: number;
  avgSessionSeconds: number;
  updatedAt: string;
}

export interface GameAchievementItem {
  id: number;
  userId: number;
  gameId: number | null;
  badgeCode: string;
  title: string;
  description: string;
  points: number;
  unlockedAt: string;
}

export interface GameFavoriteItem {
  id: number;
  userId: number;
  gameId: number;
  isWishlist: boolean;
  createdAt: string;
}

// ==============================================================================
// GJTV SPORTS NETWORK — INTERNATIONAL SPORTS BROADCASTING TYPES
// ==============================================================================

export interface SportsNetworkSettingsItem {
  id: number;
  moduleKey: string;
  brandName: string;
  subtitle: string;
  tagline: string;
  logoUrl: string;
  heroBannerUrl: string;
  smartTvEnabled: boolean;
  chromecastEnabled: boolean;
  updatedByEmail: string;
  updatedAt: string;
}

export interface SportsChannelItem {
  id: number;
  slug: string;
  name: string;
  sportCategory: string;
  channelNumber: string;
  description: string;
  streamUrl: string;
  streamType: 'hls' | 'mp4' | 'youtube_official' | 'unconnected';
  licenseNote: string;
  qualityOptionsJson: string[];
  isLive: boolean;
  isEnabled: boolean;
  currentProgram: string;
  nextProgram: string;
  thumbnailUrl: string;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface SportsStandingRow {
  pos: number;
  team: string;
  p: number;
  w: number;
  d: number;
  l: number;
  gd: string;
  pts: number;
}

export interface SportsCompetitionItem {
  id: number;
  slug: string;
  name: string;
  region: string;
  season: string;
  focusType: string;
  summary: string;
  standingsJson: SportsStandingRow[];
  dataSourceLabel: string;
  sortOrder: number;
  updatedAt: string;
}

export interface SportsClubItem {
  id: number;
  slug: string;
  name: string;
  shortName: string;
  country: string;
  competitionSlug: string;
  foundedYear: string;
  stadiumName: string;
  coachName: string;
  primaryColor: string;
  secondaryColor: string;
  squadSummaryJson: string[];
  clubHistory: string;
  isFeatured: boolean;
  createdAt: string;
}

export interface SportsMatchItem {
  id: number;
  slug: string;
  competitionSlug: string;
  sportCategory: string;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  matchStatus: 'SCHEDULED' | 'LIVE' | 'FT';
  kickoffAt: string;
  venue: string;
  statsJson: {
    possessionHome?: number;
    possessionAway?: number;
    shotsHome?: number;
    shotsAway?: number;
    cornersHome?: number;
    cornersAway?: number;
  };
  lineupsJson: {
    homeXI?: string[];
    awayXI?: string[];
  };
  dataSourceLabel: string;
  updatedByEmail: string;
  updatedAt: string;
}

export interface SportsNewsItem {
  id: number;
  slug: string;
  category: 'Latest' | 'Transfer' | 'Analysis' | 'Interview' | 'International';
  competitionSlug: string;
  title: string;
  summary: string;
  body: string;
  authorName: string;
  sourceName: string;
  sourceUrl: string;
  imageUrl: string;
  publishedAt: string;
  isPublished: boolean;
  createdAt: string;
}

export interface SportsVideoItem {
  id: number;
  slug: string;
  videoType: 'Highlight' | 'Documentary' | 'Full Match';
  sportCategory: string;
  competitionSlug: string;
  title: string;
  description: string;
  videoUrl: string;
  thumbnailUrl: string;
  durationLabel: string;
  qualityLabel: string;
  isLicensed: boolean;
  licenseNote: string;
  allowDownload: boolean;
  viewsCount: number;
  createdAt: string;
}

export interface SportsUserLibraryItem {
  id: number;
  userId: number;
  itemType: 'video' | 'club' | 'channel' | 'match';
  itemId: number;
  isFavorite: boolean;
  lastWatchedAt: string;
}

// ==============================================================================
// GOVA — GLOBAL MOBILITY & DIGITAL SUPERAPP TYPES (PT GENVAR WORLD)
// ==============================================================================

export interface GovaSettingsItem {
  id: number;
  moduleKey: string;
  brandName: string;
  poweredBy: string;
  tagline: string;
  defaultCountryCode: string;
  defaultCurrency: string;
  defaultLanguage: string;
  defaultTimezone: string;
  baseFareRideIdr: number;
  perKmRideIdr: number;
  baseFareSendIdr: number;
  perKmSendIdr: number;
  operationalRegionsJson: string[];
  paymentGatewayLabel: string;
  mapsProviderLabel: string;
  updatedByEmail: string;
  updatedAt: string;
}

export interface GovaGlobalRegionItem {
  id: number;
  countryCode: string;
  countryName: string;
  currencyCode: string;
  currencySymbol: string;
  exchangeRateFromIdr: number;
  languageCode: string;
  languageName: string;
  timezone: string;
  regionGroup: string;
  isActive: boolean;
  sortOrder: number;
}

export interface GovaIdentityItem {
  id: number;
  userId: number;
  govaRole: 'customer' | 'driver' | 'partner' | 'admin';
  fullName: string;
  phone: string;
  phoneVerified: boolean;
  email: string;
  emailVerified: boolean;
  avatarUrl: string;
  idType: string;
  idNumberMasked: string;
  hasEncryptedId?: boolean;
  hasHomeAddress?: boolean;
  hasDocumentRef: boolean;
  verificationStatus: 'unverified' | 'pending' | 'pending_review' | 'verified' | 'rejected';
  privacyHideContact: boolean;
  emergencyContactName: string;
  emergencyContactPhone: string;
  updatedAt: string;
}

export interface GovaDriverItem {
  id: number;
  userId: number;
  driverCode: string;
  vehicleCategory: string;
  vehicleBrand: string;
  vehicleModel: string;
  plateNumber: string;
  licenseExpiry: string;
  vehiclePhotoUrl: string;
  verificationStatus: 'pending' | 'verified' | 'rejected' | 'suspended';
  isOnline: boolean;
  currentLat: number | null;
  currentLng: number | null;
  lastLocationAt: string | null;
  ratingAvg: number;
  totalTrips: number;
  earningsIdr: number;
  bonusIdr: number;
}

export interface GovaPartnerItem {
  id: number;
  ownerUserId: number | null;
  slug: string;
  businessName: string;
  partnerType: string;
  serviceVertical: string;
  city: string;
  address: string;
  licenseNumber: string;
  logoUrl: string;
  bannerUrl: string;
  isVerified: boolean;
  isOpen: boolean;
  ratingAvg: number;
  employeesCount: number;
  vehiclesCount: number;
  revenueIdr: number;
}

export interface GovaCatalogItem {
  id: number;
  partnerId: number;
  serviceVertical: string;
  category: string;
  name: string;
  description: string;
  priceIdr: number;
  currency: string;
  stockQty: number;
  imageUrl: string;
  requiresLicenseNote: string;
  isAvailable: boolean;
}

export interface GovaVehicleItem {
  id: number;
  partnerId: number | null;
  driverId: number | null;
  rideType: string;
  brandModel: string;
  plateNumber: string;
  year: string;
  isElectric: boolean;
  capacity: number;
  hourlyRateIdr: number;
  status: string;
}

export interface GovaOrderItem {
  id: number;
  orderCode: string;
  customerUserId: number;
  driverId: number | null;
  partnerId: number | null;
  serviceType: 'ride' | 'food' | 'send' | 'mart';
  subService: string;
  pickupAddress: string;
  pickupLat: number | null;
  pickupLng: number | null;
  dropoffAddress: string;
  dropoffLat: number | null;
  dropoffLng: number | null;
  distanceKm: number;
  etaMinutes: number;
  currency: string;
  estimatedFare: number;
  discountAmount: number;
  finalFare: number;
  promoCode: string;
  paymentMethod: 'cash' | 'wallet' | 'bank_transfer' | 'qris';
  paymentStatus: 'unpaid' | 'pending_gateway' | 'paid_cash' | 'paid_wallet' | 'paid_gateway' | 'refunded';
  orderStatus: 'requested' | 'accepted' | 'arriving' | 'in_progress' | 'completed' | 'cancelled' | 'rejected';
  itemsJson: Array<{ itemId?: number; name: string; qty: number; priceIdr: number }>;
  packageMetaJson: Record<string, unknown>;
  shareToken: string;
  ratingScore: number | null;
  ratingNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface GovaLocationHistoryItem {
  id: number;
  orderId: number | null;
  userId: number;
  role: string;
  lat: number;
  lng: number;
  heading: number | null;
  speedKmh: number | null;
  sourceType: string;
  recordedAt: string;
}

export interface GovaTxItem {
  id: number;
  userId: number;
  orderId: number | null;
  txCode: string;
  txType: string;
  method: string;
  amount: number;
  currency: string;
  status: string;
  gatewayProvider: string;
  gatewayRef: string;
  description: string;
  createdAt: string;
}

export interface GovaPromoItem {
  id: number;
  code: string;
  title: string;
  serviceType: string;
  discountPercent: number;
  maxDiscountIdr: number;
  isActive: boolean;
  validUntil: string;
}

export interface GovaSafetyIncidentItem {
  id: number;
  userId: number;
  orderId: number | null;
  incidentType: string;
  severity: string;
  lat: number | null;
  lng: number | null;
  description: string;
  status: string;
  adminNotes: string;
  createdAt: string;
}

export interface GovaUserSettingsItem {
  id: number;
  userId: number;
  languageCode: string;
  countryCode: string;
  currencyCode: string;
  timezone: string;
  themeMode: 'dark' | 'light';
  notificationsEnabled: boolean;
  locationConsent: boolean;
  privacyHideActivity: boolean;
  accessibilityLargeText: boolean;
  updatedAt: string;
}

export interface GovaNotificationItem {
  id: number;
  userId: number;
  orderId: number | null;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

export interface GovaOnlineDriverPublic {
  id: number;
  driverCode: string;
  vehicleCategory: string;
  vehicleModel: string;
  currentLat: number | null;
  currentLng: number | null;
  ratingAvg: number;
}

export interface GovaQuoteResult {
  distanceKm: number;
  etaMinutes: number;
  estimatedFare: number;
  discountAmount: number;
  finalFare: number;
  appliedPromoCode: string;
  currency: string;
}

export interface GovaBootstrapPayload {
  settings: GovaSettingsItem | null;
  regions: GovaGlobalRegionItem[];
  partners: GovaPartnerItem[];
  catalogItems: GovaCatalogItem[];
  vehicles: GovaVehicleItem[];
  promos: GovaPromoItem[];
  rideModes: Array<{ key: string; label: string; multiplier: number; minFareIdr: number; capacity: number; isElectric: boolean }>;
  sendModes: Array<{ key: string; label: string; multiplier: number; minFareIdr: number }>;
  onlineDriversPublic: GovaOnlineDriverPublic[];
  gatewayConfigured: boolean;
  userData: {
    identity: GovaIdentityItem | null;
    driverProfile: GovaDriverItem | null;
    driverDispatchQueue: GovaOrderItem[];
    orders: GovaOrderItem[];
    transactions: GovaTxItem[];
    walletBalanceIdr: number;
    safetyIncidents: GovaSafetyIncidentItem[];
    locationHistory: GovaLocationHistoryItem[];
    userSettings: GovaUserSettingsItem | null;
    notifications: GovaNotificationItem[];
  } | null;
}

export interface GfwSettingsItem {
  id: number;
  moduleKey: string;
  brandName: string;
  poweredBy: string;
  tagline: string;
  defaultCurrency: string;
  defaultLanguage: string;
  fxSourceLabel: string;
  gatewayProviderLabel: string;
  complianceNotice: string;
  apiConfigJson: Record<string, boolean>;
  securityPoliciesJson: Record<string, boolean>;
  updatedByEmail: string;
  updatedAt: string;
}

export interface GfwCountryItem {
  id: number;
  countryCode: string;
  countryName: string;
  flagEmoji: string;
  regionGroup: string;
  currencyCode: string;
  currencyName: string;
  currencySymbol: string;
  centralBankName: string;
  centralBankUrl: string;
  bankingSystem: string;
  paymentSystemsJson: string[];
  stockExchange: string;
  marketIndex: string;
  regulationsSummary: string;
  taxSummary: string;
  economicOverview: string;
  tradeHubSummary: string;
  officialServicesJson: Array<{ name: string; url: string; kind: string }>;
  lat: number;
  lng: number;
  isActive: boolean;
  sortOrder: number;
  updatedAt: string;
}

export interface GfwBankPartnerItem {
  id: number;
  slug: string;
  name: string;
  partnerType: string;
  countryCode: string;
  regulatorName: string;
  licenseStatus: string;
  officialUrl: string;
  servicesJson: string[];
  savingsRateInfo: string;
  feeSummary: string;
  isOfficial: boolean;
  submittedByUserId: number | null;
  verificationStatus: string;
  createdAt: string;
}

export interface GfwLedgerEntryItem {
  id: number;
  userId: number;
  txCode: string;
  entryKind: string;
  serviceCategory: string;
  subChannel: string;
  title: string;
  counterpartyName: string;
  counterpartyBank: string;
  countryCode: string;
  currency: string;
  amount: number;
  amountIdrEquiv: number;
  feeAmount: number;
  status: string;
  executionMode: string;
  gatewayProvider: string;
  gatewayRef: string;
  invoiceNumber: string;
  dueDate: string;
  notes: string;
  metaJson: Record<string, unknown>;
  createdAt: string;
}

export interface GfwBusinessRecordItem {
  id: number;
  userId: number;
  recordKind: string;
  companyName: string;
  referenceCode: string;
  category: string;
  title: string;
  counterparty: string;
  amountIdr: number;
  currency: string;
  periodLabel: string;
  status: string;
  metaJson: Record<string, unknown>;
  createdAt: string;
}

export interface GfwInvestmentItem {
  id: number;
  symbol: string;
  name: string;
  assetClass: string;
  countryCode: string;
  exchangeName: string;
  currency: string;
  referencePrice: number;
  dailyChangePct: number;
  riskLevel: string;
  regulatorNote: string;
  description: string;
  chartSeriesJson: number[];
  isActive: boolean;
  updatedAt: string;
}

export interface GfwNewsItem {
  id: number;
  slug: string;
  title: string;
  category: string;
  countryCode: string;
  summary: string;
  body: string;
  sourceName: string;
  sourceUrl: string;
  publishedAt: string;
  imageUrl: string;
  isFeatured: boolean;
  createdAt: string;
}

export interface GfwEducationModuleItem {
  id: number;
  slug: string;
  title: string;
  topic: string;
  level: string;
  durationMinutes: number;
  summary: string;
  lessonsJson: Array<{ title: string; content: string }>;
  quizJson: Array<{ question: string; options: string[]; answerIndex: number }>;
  sortOrder: number;
  isPublished: boolean;
}

export interface GfwCertificateItem {
  id: number;
  userId: number;
  moduleSlug: string;
  certificateCode: string;
  recipientName: string;
  scorePct: number;
  passed: boolean;
  issuedAt: string;
}

export interface GfwSecurityEventItem {
  id: number;
  userId: number;
  eventKind: string;
  severity: string;
  title: string;
  details: string;
  deviceLabel: string;
  ipHint: string;
  status: string;
  metaJson: Record<string, unknown>;
  createdAt: string;
}

export interface GfwSupportCreatorItem {
  id: number;
  userId: number;
  itemKind: string;
  category: string;
  title: string;
  body: string;
  priority: string;
  status: string;
  scheduledDate: string;
  metaJson: Record<string, unknown>;
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface GfwFxRatesPayload {
  base: string;
  date: string;
  rates: Record<string, number>;
  source: string;
  isLive: boolean;
  cached?: boolean;
  fetchedAtIso: string;
  history?: Array<{ date: string; rate: number }>;
}

export interface GfwBootstrapPayload {
  settings: GfwSettingsItem | null;
  countries: GfwCountryItem[];
  banksAndPartners: GfwBankPartnerItem[];
  investments: GfwInvestmentItem[];
  news: GfwNewsItem[];
  educationModules: GfwEducationModuleItem[];
  fx: GfwFxRatesPayload;
  aiConfigured: boolean;
  gatewayConfigured: boolean;
  userData: {
    ledgerEntries: GfwLedgerEntryItem[];
    ledgerSummary: {
      balanceIdr: number;
      totalIncomeIdr: number;
      totalExpenseIdr: number;
      pendingGatewayCount: number;
      simulationCount: number;
      verifiedSettledCount: number;
    };
    businessRecords: GfwBusinessRecordItem[];
    certificates: GfwCertificateItem[];
    securityEvents: GfwSecurityEventItem[];
    supportAndCreator: GfwSupportCreatorItem[];
  } | null;
}

// ========================
// PT GENVAR WORLD — ULTIMATE ECOSYSTEM COMMAND & SPECIAL MODULES
// ========================
export interface PtgwStrategySettingsItem {
  id: number;
  moduleKey: string;
  companyName: string;
  mainControlTitle: string;
  tagline: string;
  successMotto: string;
  vision: string;
  mission: string;
  hqBannerUrl: string;
  legacyBannerUrl: string;
  horrorBannerUrl: string;
  masjidBannerUrl: string;
  flagsJson: {
    allowPublicProposals: boolean;
    strictFinancialZeroFake: boolean;
    allowCameraHorrorWithConsent: boolean;
  };
  updatedByEmail: string;
  updatedAt: string;
}

export interface PtgwOrgUnitItem {
  id: number;
  slug: string;
  tierLevel: number;
  unitType: string;
  code: string;
  title: string;
  holderName: string;
  parentSlug: string;
  linkedModuleId: string;
  description: string;
  operationalNotes: string;
  targetSummary: string;
  budgetIdr: number;
  status: string;
  sortOrder: number;
  isOfficial: boolean;
  updatedByEmail: string;
  updatedAt: string;
}

export interface PtgwRoadmapProjectItem {
  id: number;
  slug: string;
  recordKind: string;
  planningHorizon: string;
  phaseNumber: string;
  title: string;
  subtitle: string;
  ownerUnit: string;
  targetKpi: string;
  targetDate: string;
  progressPct: number;
  budgetIdr: number;
  status: string;
  pinColor: string;
  notes: string;
  metaJson: Record<string, unknown>;
  createdByUserId: number | null;
  updatedAt: string;
}

export interface PtgwPartnershipDocItem {
  id: number;
  userId: number | null;
  docKind: string;
  category: string;
  organizationName: string;
  contactName: string;
  contactEmail: string;
  countryCode: string;
  title: string;
  summary: string;
  body: string;
  officialUrl: string;
  valueIdr: number;
  status: string;
  isPublicLegacy: boolean;
  metaJson: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface PtgwHorrorEntryItem {
  id: number;
  userId: number | null;
  entryKind: string;
  category: string;
  region: string;
  title: string;
  summary: string;
  storyBody: string;
  mediaUrl: string;
  filterPreset: string;
  aiAnalysisText: string;
  isPublic: boolean;
  createdAt: string;
}

export interface PtgwLifeRecordItem {
  id: number;
  userId: number;
  recordKind: string;
  stageId: string;
  memberName: string;
  relationLabel: string;
  title: string;
  description: string;
  eventDate: string;
  mediaUrl: string;
  isPrivate: boolean;
  metaJson: Record<string, unknown>;
  createdAt: string;
}

export interface PtgwMasjidItem {
  id: number;
  userId: number | null;
  categorySlug: string;
  name: string;
  city: string;
  country: string;
  builtYear: string;
  architecturalStyle: string;
  summary: string;
  historyBody: string;
  officialUrl: string;
  imageUrl: string;
  lat: number;
  lng: number;
  isOfficial: boolean;
  createdAt: string;
}

export interface UltimateEcosystemBootstrapPayload {
  settings: PtgwStrategySettingsItem | null;
  orgUnits: PtgwOrgUnitItem[];
  roadmapAndProjects: PtgwRoadmapProjectItem[];
  partnershipsAndDocs: PtgwPartnershipDocItem[];
  horrorPublicEntries: PtgwHorrorEntryItem[];
  horrorMyEntries: PtgwHorrorEntryItem[];
  lifeMyRecords: PtgwLifeRecordItem[];
  masjidDirectory: PtgwMasjidItem[];
  liveDbStats: {
    registeredUsersCount: number;
    activeModulesCount: number;
    openPartnershipsCount: number;
    userLedgerCount: number;
    userLedgerBalanceIdr: number;
    userBusinessRecordsCount: number;
    userAuditLogsCount: number;
  };
  aiConfigured: boolean;
}

// ========================
// GENVAR WILDLIFE & NATURE WORLD (GWN)
// ========================
export type GwnRoleType =
  | 'super_admin'
  | 'encyclopedia_editor'
  | 'researcher'
  | 'zoo_manager'
  | 'veterinarian'
  | 'tourism_manager'
  | 'visitor';

export interface GwnGeologicalPeriodItem {
  id: number;
  periodCode: string;
  eraName: string;
  periodName: string;
  approxStartMya: number;
  approxEndMya: number;
  yearRangeLabel: string;
  earthCondition: string;
  summary: string;
  livingFaunaJson: string[];
  fossilFindingsJson: string[];
  reconstructionNotes: string;
  photoUrl: string;
  scientificSource: string;
  sortOrder: number;
}

export interface GwnAnimalSpeciesItem {
  id: number;
  speciesUid: string;
  localName: string;
  internationalName: string;
  scientificName: string;
  category: string;
  existenceStatus: string;
  kingdom: string;
  phylum: string;
  taxClass: string;
  taxOrder: string;
  family: string;
  habitat: string;
  originRegion: string;
  distribution: string;
  diet: string;
  weightInfo: string;
  sizeInfo: string;
  lifespanInfo: string;
  behavior: string;
  reproduction: string;
  evolutionHistory: string;
  conservationStatus: string;
  extinctionThreats: string;
  geologicalPeriodCode: string;
  photoUrl: string;
  videoUrl: string;
  scientificSource: string;
  dataOrigin: string;
  verificationStatus: string;
  isSensitiveLocation: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GwnConservationFacilityItem {
  id: number;
  facilityUid: string;
  name: string;
  category: string;
  country: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  operatingHours: string;
  ticketInfo: string;
  galleryJson: string[];
  videoUrl: string;
  featuredSpeciesJson: string[];
  facilitiesListJson: string[];
  visitorInfo: string;
  visitRules: string;
  officialContact: string;
  officialWebsite: string;
  conservationProgram: string;
  partnerStatus: string;
  verificationStatus: string;
}

export interface GwnAnimalHealthRecordItem {
  id: number;
  individualId: number;
  recordType: string;
  recordedDate: string;
  summary: string;
  medicalNotes: string;
  dietPlan: string;
  weightKg: number;
  heightCm: number;
  vaccinationName: string;
  recordedByRole: string;
  createdAt: string;
}

export interface GwnAnimalIndividualItem {
  id: number;
  animalUid: string;
  speciesId: number;
  facilityId: number;
  qrPayload: string;
  photoUrl: string;
  givenName: string;
  scientificName: string;
  sex: string;
  birthOrAgeEstimate: string;
  birthPlace: string;
  originNote: string;
  careLocationPublic: string;
  conservationStatus: string;
  managingInstitution: string;
  lifeHistoryPublic: string;
  timelinePhotosJson: Array<{ date: string; caption: string; url: string }>;
  developmentVideoUrl: string;
  keeperAccessNote: string;
  transferHistoryJson: Array<{ date: string; from: string; to: string; reason: string }>;
  isSensitiveLocation: boolean;
  verificationStatus: string;
  healthRecords?: GwnAnimalHealthRecordItem[];
  createdAt: string;
}

export interface GwnNatureDestinationItem {
  id: number;
  destUid: string;
  name: string;
  category: string;
  subcategory: string;
  country: string;
  regionLocation: string;
  latitude: number;
  longitude: number;
  elevationMeters: number;
  heightMeters: number;
  lengthKm: number;
  hikingRoutesJson: string[];
  difficultyLevel: string;
  durationInfo: string;
  weatherNotes: string;
  trailCondition: string;
  safetyInfo: string;
  accessInfo: string;
  ticketInfo: string;
  operatingHours: string;
  facilitiesJson: string[];
  photoUrl: string;
  videoUrl: string;
  scientificSource: string;
  partnerReservationUrl: string;
  isSensitiveHabitat: boolean;
  verificationStatus: string;
}

export interface GwnDocumentaryItem {
  id: number;
  docUid: string;
  title: string;
  category: string;
  summary: string;
  mediaType: string;
  mediaUrl: string;
  thumbnailUrl: string;
  subtitleLangsJson: string[];
  qualityLabel: string;
  licenseInfo: string;
  sourceAttribution: string;
  durationLabel: string;
  verificationStatus: string;
}

export interface GwnScientificReferenceItem {
  id: number;
  refCode: string;
  organizationName: string;
  domainScope: string;
  description: string;
  officialUrl: string;
  apiStatus: string;
}

export interface GwnUserFavoritePlanItem {
  id: number;
  userId: number;
  itemKind: string;
  itemUid: string;
  itemTitle: string;
  notes: string;
  plannedDate: string;
  rating: number;
  createdAt: string;
}

export interface GwnRoleAssignmentItem {
  id: number;
  email: string;
  gwnRole: GwnRoleType;
  institutionName: string;
  assignedByEmail: string;
  updatedAt: string;
}

export interface GwnBootstrapPayload {
  periods: GwnGeologicalPeriodItem[];
  species: GwnAnimalSpeciesItem[];
  totalSpeciesCount: number;
  categoryCounts: Record<string, number>;
  facilities: GwnConservationFacilityItem[];
  individuals: GwnAnimalIndividualItem[];
  destinations: GwnNatureDestinationItem[];
  documentaries: GwnDocumentaryItem[];
  scientificReferences: GwnScientificReferenceItem[];
  favoritesAndPlans: GwnUserFavoritePlanItem[];
  myGwnRole: GwnRoleType;
  roleAssignments: GwnRoleAssignmentItem[];
  aiConfigured: boolean;
  mapsConfigured: boolean;
}

// ========================
// MODULE M83 — GENMART GLOBAL MARKETPLACE WORLD
// ========================
export type GenmartRoleType = 'owner' | 'admin' | 'moderator' | 'seller' | 'buyer';

export type GenmartFeatureStatusKind =
  | 'ACTIVE'
  | 'CONFIGURATION REQUIRED'
  | 'INTEGRATION REQUIRED'
  | 'DEMO'
  | 'COMING SOON';

export interface GenmartCategoryItem {
  id: number;
  slug: string;
  name: string;
  iconKey: string;
  subcategoriesJson: string[];
  isCore: boolean;
  isActive: boolean;
  sortOrder: number;
}

export interface GenmartStoreItem {
  id: number;
  storeSlug: string;
  ownerUserId: number;
  name: string;
  tagline: string;
  description: string;
  logoUrl: string;
  bannerUrl: string;
  city: string;
  country: string;
  address: string;
  storeTier: string;
  verificationStatus: string;
  ratingAvg: number;
  followerCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface GenmartProductItem {
  id: number;
  productUid: string;
  storeId: number;
  storeName?: string;
  storeTier?: string;
  storeCity?: string;
  storeCountry?: string;
  storeVerified?: boolean;
  categorySlug: string;
  subcategory: string;
  title: string;
  slug: string;
  sku: string;
  qrCodeUid: string;
  priceIdr: number;
  discountPriceIdr: number;
  wholesaleMinQty: number;
  wholesalePriceIdr: number;
  currency: string;
  stock: number;
  weightGrams: number;
  variationsJson: Array<{ name: string; options: string[] }>;
  photosJson: string[];
  videoUrl: string;
  description: string;
  shippingOptionsJson: string[];
  isInternational: boolean;
  isLocalUmkm: boolean;
  isPremium: boolean;
  isDigital: boolean;
  isFlashSale: boolean;
  flashSaleEndsAt: string;
  status: string;
  moderationStatus: string;
  ratingAvg: number;
  soldCount: number;
  viewCount: number;
  createdAt: string;
}

export interface GenmartVideoItem {
  id: number;
  videoUid: string;
  storeId: number;
  storeName?: string;
  productId: number | null;
  productTitle?: string;
  productPriceIdr?: number;
  creatorUserId: number;
  title: string;
  videoKind: string;
  videoUrl: string;
  thumbnailUrl: string;
  caption: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  savesCount: number;
  viewsCount: number;
  moderationStatus: string;
  createdAt: string;
}

export interface GenmartLiveSessionItem {
  id: number;
  sessionUid: string;
  storeId: number;
  storeName?: string;
  hostUserId: number;
  title: string;
  description: string;
  streamProvider: string;
  streamUrl: string;
  thumbnailUrl: string;
  status: string;
  scheduledAt: string;
  featuredProductIdsJson: number[];
  promoVoucherCode: string;
  viewerCount: number;
  moderationStatus: string;
  createdAt: string;
}

export interface GenmartLiveMessageItem {
  id: number;
  sessionId: number;
  userId: number | null;
  senderName: string;
  messageText: string;
  isPinned: boolean;
  isModRemoved: boolean;
  createdAt: string;
}

export interface GenmartPromoItem {
  id: number;
  promoCode: string;
  title: string;
  scope: string;
  promoType: string;
  storeId: number | null;
  discountPct: number;
  discountFlatIdr: number;
  maxDiscountIdr: number;
  minSpendIdr: number;
  usageLimit: number;
  usedCount: number;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}

export interface GenmartCartEntry {
  id: number;
  productId: number;
  selectedVariation: string;
  qty: number;
  product?: GenmartProductItem;
}

export interface GenmartAddressItem {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  country: string;
  city: string;
  fullAddress: string;
  postalCode: string;
  isDefault: boolean;
}

export interface GenmartOrderItemRow {
  id: number;
  orderId: number;
  productId: number;
  productTitle: string;
  sku: string;
  selectedVariation: string;
  unitPriceIdr: number;
  qty: number;
  lineTotalIdr: number;
}

export interface GenmartOrderEntry {
  id: number;
  orderNumber: string;
  buyerUserId: number;
  storeId: number;
  storeName?: string;
  addressSnapshotJson: Record<string, string>;
  courierCode: string;
  courierService: string;
  trackingNumber: string;
  deliveryStatus: string;
  deliveryHistoryJson: Array<{ time: string; status: string; location: string }>;
  subtotalIdr: number;
  discountIdr: number;
  shippingFeeIdr: number;
  taxIdr: number;
  totalIdr: number;
  promoCode: string;
  affiliateCode: string;
  paymentMethod: string;
  paymentProvider: string;
  paymentStatus: string;
  orderStatus: string;
  buyerNote: string;
  items?: GenmartOrderItemRow[];
  createdAt: string;
}

export interface GenmartPaymentTxItem {
  id: number;
  referenceCode: string;
  orderId: number;
  amountIdr: number;
  currency: string;
  paymentMethod: string;
  gatewayProvider: string;
  verificationStatus: string;
  gatewayTraceId: string;
  webhookVerifiedAt: string | null;
  verifiedByEmail: string;
  createdAt: string;
}

export interface GenmartAffiliateProfile {
  id: number;
  userId: number;
  referralCode: string;
  commissionRatePct: number;
  totalClicks: number;
  totalVerifiedSales: number;
  approvedCommissionIdr: number;
  paidOutIdr: number;
  status: string;
}

export interface GenmartRfqItem {
  id: number;
  rfqUid: string;
  buyerUserId: number;
  storeId: number | null;
  companyName: string;
  productTitle: string;
  categorySlug: string;
  quantityNeeded: number;
  targetUnitPriceIdr: number;
  destinationCountry: string;
  notes: string;
  sellerQuoteIdr: number;
  status: string;
  createdAt: string;
}

export interface GenmartDisputeReportItem {
  id: number;
  ticketUid: string;
  reporterUserId: number;
  targetKind: string;
  targetId: number;
  reason: string;
  details: string;
  requestedResolution: string;
  status: string;
  resolutionNote: string;
  createdAt: string;
}

export interface GenmartFeatureStatusItem {
  key: string;
  label: string;
  status: GenmartFeatureStatusKind;
  detail: string;
}

export interface GenmartBootstrapPayload {
  categories: GenmartCategoryItem[];
  stores: GenmartStoreItem[];
  products: GenmartProductItem[];
  videos: GenmartVideoItem[];
  liveSessions: GenmartLiveSessionItem[];
  promotions: GenmartPromoItem[];
  rfqs: GenmartRfqItem[];
  cart: GenmartCartEntry[];
  addresses: GenmartAddressItem[];
  orders: GenmartOrderEntry[];
  wishlistProductIds: number[];
  followedStoreIds: number[];
  recentlyViewedProductIds: number[];
  searchHistory: string[];
  affiliateProfile: GenmartAffiliateProfile | null;
  myDisputes: GenmartDisputeReportItem[];
  myGenmartRole: GenmartRoleType;
  myStores: GenmartStoreItem[];
  featureStatuses: GenmartFeatureStatusItem[];
  paymentGatewayConfigured: boolean;
  courierApiConfigured: boolean;
  aiConfigured: boolean;
  liveRtmpConfigured: boolean;
}

// ==========================================
// PT GENVAR WORLD — PREMIUM 3D AUTH PORTAL TYPES
// ==========================================

export type AuthMethodKey =
  | 'whatsapp'
  | 'sms'
  | 'google'
  | 'facebook'
  | 'instagram'
  | 'tiktok'
  | 'qr';

export type AuthPortalThemePreset = 'cyber_neon' | 'hologram_blue' | 'obsidian_purple';

export interface AuthPortalSettingsItem {
  id: number;
  customLogoUrl: string;
  visualPreset: AuthPortalThemePreset;
  particleDensity: 'low' | 'medium' | 'high';
  glowIntensityPct: number;
  soundDefaultEnabled: boolean;
  enableWhatsapp: boolean;
  enablePhoneSms: boolean;
  enableGoogle: boolean;
  enableFacebook: boolean;
  enableInstagram: boolean;
  enableTiktok: boolean;
  enableQrLogin: boolean;
  idleTimeoutMinutes: number;
  otpMaxAttempts: number;
  otpLockoutMinutes: number;
  updatedByEmail: string;
  updatedAt: string;
}

export interface AuthProviderAvailability {
  whatsapp: boolean;
  sms: boolean;
  google: boolean;
  facebook: boolean;
  instagram: boolean;
  tiktok: boolean;
  qr: boolean;
}

export interface AuthPortalBootstrapPayload {
  settings: AuthPortalSettingsItem;
  configuredProviders: AuthProviderAvailability;
  callbackUrls: {
    facebook: string;
    instagram: string;
    tiktok: string;
  };
}

export interface AuthLoginLogItem {
  id: number;
  userId: number | null;
  email: string;
  identifierMasked: string;
  method: string;
  status: 'success' | 'failed' | 'locked';
  failureReason: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
}

export interface AuthAdminOverviewPayload {
  settings: AuthPortalSettingsItem;
  configuredProviders: AuthProviderAvailability;
  stats: {
    totalUsers: number;
    totalSuccessLogins: number;
    totalFailedLogins: number;
    activeQrSessions: number;
    methodCounts: Record<string, number>;
  };
  users: Array<{
    id: number;
    uid: string;
    email: string;
    displayName: string;
    photoUrl: string;
    role: string;
    createdAt: string;
    lastLoginAt: string | null;
    lastLoginMethod: string | null;
  }>;
  recentLogs: AuthLoginLogItem[];
}

export type VerifiedBadgeCode =
  | 'blue_verified'
  | 'gold_premium'
  | 'green_official'
  | 'creator'
  | 'business'
  | 'admin';

export type MembershipTierCode =
  | 'FREE_MEMBER'
  | 'GENVAR_MEMBER'
  | 'GENVAR_PREMIUM'
  | 'GENVAR_VIP'
  | 'GENVAR_BUSINESS'
  | 'GENVAR_CREATOR';

export type ProfileCategoryKey =
  | 'my_profile'
  | 'my_posts'
  | 'my_gallery'
  | 'my_videos'
  | 'my_projects'
  | 'my_creations'
  | 'my_favorites'
  | 'my_collections'
  | 'my_followers'
  | 'following'
  | 'my_friends'
  | 'my_business'
  | 'my_achievements'
  | 'my_badges'
  | 'my_membership'
  | 'my_notifications'
  | 'account_security'
  | 'privacy_settings'
  | 'account_history'
  | 'account_settings';

export type NotificationCategoryKey =
  | 'account'
  | 'security'
  | 'followers'
  | 'verification'
  | 'system'
  | 'genvar_ai'
  | 'gjtv'
  | 'genvar_chat';

export interface UserProfileRecord {
  id: number;
  userId: number;
  username: string;
  fullName: string;
  bio: string;
  country: string;
  city: string;
  allowCityPublic: boolean;
  whatsappNumber: string;
  accountStatus: string;
  activityStatus: string;
  lastOnlineAt: string;
  activeBannerUrl: string;
  activeBannerType: 'image' | 'video';
  bannerTheme: string;
  bannerPosition: string;
  avatarFrame: string;
  avatarStyle: 'photo' | 'genvar_robot';
  profileColorAccent: string;
  profileTheme: string;
  publicVisibilityJson: {
    showEmail: boolean;
    showWhatsapp: boolean;
    showBio: boolean;
    showCountry: boolean;
    showBadges: boolean;
  };
  privacySettingsJson: {
    allowSearch: boolean;
    allowFollowers: boolean;
    showActivityStatus: boolean;
  };
  rememberSessionPref: boolean;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProfileBannerItem {
  id: number;
  userId: number;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  title: string;
  theme: string;
  positionCss: string;
  isActive: boolean;
  createdAt: string;
}

export interface ProfileBadgeItem {
  id: number;
  userId: number;
  badgeCode: VerifiedBadgeCode;
  label: string;
  grantedByAdminEmail: string;
  note: string;
  isActive: boolean;
  grantedAt: string;
}

export interface VerificationRequestItem {
  id: number;
  userId: number;
  requestedBadge: VerifiedBadgeCode;
  fullName: string;
  documentSummary: string;
  proofLinksJson: string[];
  notes: string;
  status: 'pending' | 'approved' | 'rejected';
  rejectionReason: string;
  reviewedByEmail: string;
  reviewedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UserProfileItemEntry {
  id: number;
  userId: number;
  categoryKey: string;
  title: string;
  description: string;
  mediaUrl: string;
  mediaType: 'text' | 'image' | 'video' | 'link';
  externalRef: string;
  metadataJson: Record<string, unknown>;
  visibility: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserSessionItem {
  id: number;
  sessionTokenId: string;
  userId: number;
  method: string;
  deviceLabel: string;
  userAgent: string;
  ipAddress: string;
  isTrusted: boolean;
  isRevoked: boolean;
  rememberSession: boolean;
  lastActiveAt: string;
  expiresAt: string;
  createdAt: string;
}

export interface UserMembershipItem {
  id: number;
  userId: number;
  tier: MembershipTierCode;
  paymentVerified: boolean;
  paymentReference: string;
  selectedFrame: string;
  selectedTheme: string;
  startedAt: string;
  expiresAt: string | null;
  updatedAt: string;
}

export interface MembershipHistoryItem {
  id: number;
  userId: number;
  fromTier: string;
  toTier: string;
  paymentVerified: boolean;
  paymentReference: string;
  note: string;
  changedByEmail: string;
  createdAt: string;
}

export interface UserNotificationItem {
  id: number;
  userId: number;
  category: NotificationCategoryKey;
  title: string;
  message: string;
  isRead: boolean;
  actionModule: string;
  createdAt: string;
}

export interface UserNotificationSettingsItem {
  id: number;
  userId: number;
  accountEnabled: boolean;
  securityEnabled: boolean;
  followersEnabled: boolean;
  verificationEnabled: boolean;
  systemEnabled: boolean;
  genvarAiEnabled: boolean;
  gjtvEnabled: boolean;
  genvarChatEnabled: boolean;
  soundEnabled: boolean;
  updatedAt: string;
}

export interface AccountRecoveryRequestItem {
  id: number;
  userId: number | null;
  requestType: 'recovery' | 'delete_account';
  email: string;
  reason: string;
  status: 'pending' | 'in_review' | 'approved' | 'rejected';
  reviewedByEmail: string;
  adminNote: string;
  createdAt: string;
}

export interface UserReportItem {
  id: number;
  reporterUserId: number | null;
  targetUserId: number | null;
  reason: string;
  details: string;
  status: 'open' | 'resolved' | 'dismissed';
  adminNote: string;
  reviewedByEmail: string;
  createdAt: string;
}

export interface ProfileCenterMePayload {
  user: DbUser;
  profile: UserProfileRecord;
  badges: ProfileBadgeItem[];
  banners: ProfileBannerItem[];
  verificationRequests: VerificationRequestItem[];
  items: UserProfileItemEntry[];
  membership: UserMembershipItem;
  membershipHistory: MembershipHistoryItem[];
  notifications: UserNotificationItem[];
  notificationSettings: UserNotificationSettingsItem;
  sessions: UserSessionItem[];
  loginLogs: AuthLoginLogItem[];
  activityLogs: MegaActivityLogItem[];
  recoveryRequests: AccountRecoveryRequestItem[];
  securitySummary: {
    hasCustomPassword: boolean;
    twoFactorEnabled: boolean;
    twoFactorMethod: string;
    recoveryEmail: string;
    suspiciousAlertCount: number;
    lastPasswordChangedAt: string | null;
  };
}

export interface ProfileCenterAdminOverviewPayload {
  stats: {
    totalProfiles: number;
    pendingVerifications: number;
    approvedBadgesCount: number;
    verifiedMembershipsCount: number;
    openReportsCount: number;
    pendingRecoveryCount: number;
    activeSessionsCount: number;
  };
  verificationQueue: Array<VerificationRequestItem & { userEmail: string; userDisplayName: string }>;
  allBadges: Array<ProfileBadgeItem & { userEmail: string; userDisplayName: string }>;
  memberships: Array<UserMembershipItem & { userEmail: string; userDisplayName: string }>;
  reports: UserReportItem[];
  recoveryRequests: AccountRecoveryRequestItem[];
  recentSessions: Array<UserSessionItem & { userEmail: string; userDisplayName: string }>;
}

// ==========================================
// GENVAR HEALTH WORLD TYPES
// ==========================================

export type HealthLanguageCode =
  | 'id'
  | 'en'
  | 'ar'
  | 'zh'
  | 'ja'
  | 'ko'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'hi'
  | 'bn'
  | 'ru';

export interface HealthProvenanceMeta {
  sourceName: string;
  verificationStatus: string;
  updatedDate: string;
  countryOrigin: string;
  accuracyNote: string;
  apiIntegrationStatus: string;
}

export interface HealthCenterItem extends HealthProvenanceMeta {
  id: number;
  slug: string;
  sortOrder: number;
  name: string;
  categoryGroup: string;
  tagline: string;
  description: string;
  capabilitiesJson: string[];
  safetyNotice: string;
  defaultLanguage: string;
  isEnabled: boolean;
  settingsJson: Record<string, unknown>;
}

export interface HealthHospitalItem extends HealthProvenanceMeta {
  id: number;
  slug: string;
  name: string;
  facilityType: string;
  country: string;
  province: string;
  city: string;
  address: string;
  phone: string;
  website: string;
  email: string;
  latitude: number | null;
  longitude: number | null;
  photoUrl: string;
  specialtiesJson: string[];
  serviceSchedule: string;
  hasEmergencyIgd: boolean;
  igdInfo: string;
  inpatientInfo: string;
  outpatientInfo: string;
  hasAmbulance: boolean;
  ambulanceInfo: string;
  approvedByAdminEmail: string;
}

export interface HealthProfessionalItem extends HealthProvenanceMeta {
  id: number;
  slug: string;
  fullName: string;
  photoUrl: string;
  title: string;
  specialty: string;
  professionType: string;
  country: string;
  facilityName: string;
  practiceAddress: string;
  scheduleText: string;
  registrationNumber: string;
  licenseAuthority: string;
  rejectionReason: string;
  reviewedByEmail: string;
}

export interface HealthMedicineItem extends HealthProvenanceMeta {
  id: number;
  slug: string;
  genericName: string;
  brandNames: string;
  activeIngredient: string;
  usesSummary: string;
  dosageForm: string;
  sideEffects: string;
  drugInteractions: string;
  warnings: string;
  contraindications: string;
  storageInfo: string;
  prescriptionStatus: string;
  manufacturer: string;
  regulatorRef: string;
}

export interface HealthDigitalHospitalRecordItem {
  id: number;
  hospitalId: number | null;
  hospitalName: string;
  countryRegulationCode: string;
  recordKind: string;
  title: string;
  department: string;
  status: string;
  detailsJson: Record<string, unknown>;
  assignedStaff: string;
  ownerUserId: number;
  createdAt: string;
  updatedAt: string;
}

export interface HealthAppointmentItem {
  id: number;
  userId: number;
  centerSlug: string;
  hospitalId: number | null;
  professionalId: number | null;
  facilityLabel: string;
  preferredDate: string;
  consultationType: string;
  notes: string;
  status: string;
  adminNote: string;
  createdAt: string;
}

export interface HealthMedicalRecordItem {
  id: number;
  userId: number;
  recordType: string;
  title: string;
  facilityOrDoctor: string;
  recordDate: string;
  decryptedNotes: string;
  countryComplianceCode: string;
  consentGranted: boolean;
  createdAt: string;
}

export interface HealthBodyMeasurementItem {
  id: number;
  userId: number;
  heightCm: number;
  weightKg: number;
  bmiValue: number;
  bmiCategory: string;
  sourceMode: 'manual' | 'camera_estimate' | 'smart_scale_ble';
  isEstimated: boolean;
  targetWeightKg: number | null;
  reminderNote: string;
  reminderTime: string;
  recordedAt: string;
}

export interface HealthAiSessionItem {
  id: number;
  mode: string;
  language: string;
  userMessage: string;
  aiResponse: string;
  modelUsed: string;
  createdAt: string;
}

export interface HealthUserConsentItem {
  userId: number;
  consentMedicalRecords: boolean;
  consentLocationMap: boolean;
  consentAiEducation: boolean;
  preferredLanguage: HealthLanguageCode;
  countryCode: string;
  consentUpdatedAt: string;
}

export interface HealthCountryRegulationItem {
  code: string;
  country: string;
  authority: string;
  dataProtectionLaw: string;
  verificationRule: string;
  emergencyNumber: string;
}

export interface HealthApiIntegrationStatusItem {
  code: string;
  name: string;
  category: string;
  status: 'TERINTEGRASI' | 'BELUM TERINTEGRASI';
  officialPortalUrl: string;
  note: string;
}

export interface HealthAuditLogItem {
  id: number;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  countryCompliance: string;
  details: string;
  createdAt: string;
}

export interface HealthWorldBootstrapPayload {
  centers: HealthCenterItem[];
  hospitals: HealthHospitalItem[];
  professionals: HealthProfessionalItem[];
  medicines: HealthMedicineItem[];
  countryRegulations: HealthCountryRegulationItem[];
  apiIntegrations: HealthApiIntegrationStatusItem[];
  mapsConfigured: boolean;
  geminiConfigured: boolean;
  supportedLanguages: Array<{
    code: HealthLanguageCode;
    nativeName: string;
    englishName: string;
    rtl?: boolean;
  }>;
  settings: {
    defaultLanguage: string;
    strictMedicalDisclaimer: boolean;
    enforceCountryCompliance: boolean;
  };
}

