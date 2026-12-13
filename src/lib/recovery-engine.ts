import crypto from 'crypto';
import { count, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  recoveryArticles,
  recoveryServices,
  recoverySettings,
} from '../db/schema.ts';
import type { RecoveryCategoryId, RecoveryTicketStatus } from '../types/ecosystem.ts';

const DEV_SESSION_SECRET_FALLBACK = 'genvar-connect-dev-hmac-secret-2026';

export const RECOVERY_STATUS_LABELS: Record<RecoveryTicketStatus, string> = {
  received: 'Permintaan dibuat',
  pending_review: 'Menunggu pengguna',
  in_progress: 'Panduan diberikan',
  needs_info: 'Menunggu proses penyedia platform',
  completed: 'Selesai',
  unrecoverable: 'Tidak berhasil',
};

export const VALID_RECOVERY_STATUSES: RecoveryTicketStatus[] = [
  'received',
  'pending_review',
  'in_progress',
  'needs_info',
  'completed',
  'unrecoverable',
];

export const VALID_RECOVERY_CATEGORIES: RecoveryCategoryId[] = [
  'google',
  'whatsapp',
  'facebook',
  'instagram',
  'tiktok',
  'telegram',
  'microsoft',
  'apple',
  'x',
  'other',
  'photo_video',
  'password',
  'email',
  'file_device',
  'security',
];

export const OFFICIAL_RECOVERY_PORTALS = [
  {
    id: 'google_account',
    provider: 'Google Account Recovery',
    label: 'Pusat Pemulihan Resmi Akun Google',
    url: 'https://accounts.google.com/signin/recovery',
  },
  {
    id: 'whatsapp_contact',
    provider: 'WhatsApp Official Support',
    label: 'Kontak Dukungan Resmi WhatsApp',
    url: 'https://www.whatsapp.com/contact/',
  },
  {
    id: 'facebook_identify',
    provider: 'Facebook Account Recovery',
    label: 'Temukan & Pulihkan Akun Facebook Resmi',
    url: 'https://www.facebook.com/login/identify',
  },
  {
    id: 'instagram_reset',
    provider: 'Instagram Official Recovery',
    label: 'Reset & Pemulihan Akun Instagram Resmi',
    url: 'https://www.instagram.com/accounts/password/reset/',
  },
  {
    id: 'tiktok_support',
    provider: 'TikTok Support Center',
    label: 'Pusat Bantuan Resmi TikTok',
    url: 'https://support.tiktok.com/',
  },
  {
    id: 'telegram_support',
    provider: 'Telegram Support',
    label: 'Dukungan Resmi Telegram',
    url: 'https://telegram.org/support',
  },
  {
    id: 'microsoft_reset',
    provider: 'Microsoft Account Recovery',
    label: 'Pemulihan Resmi Akun Microsoft',
    url: 'https://account.live.com/password/reset',
  },
  {
    id: 'apple_iforgot',
    provider: 'Apple ID Recovery',
    label: 'Pusat Pemulihan Resmi Apple ID (iForgot)',
    url: 'https://iforgot.apple.com/',
  },
  {
    id: 'x_help',
    provider: 'X / Twitter Support',
    label: 'Pusat Bantuan Resmi X / Twitter',
    url: 'https://help.x.com/',
  },
  {
    id: 'google_security',
    provider: 'Google Security Checkup',
    label: 'Pemeriksaan Keamanan Akun Google',
    url: 'https://myaccount.google.com/security-checkup',
  },
  {
    id: 'google_passwords',
    provider: 'Google Password Manager',
    label: 'Buka Google Password Manager',
    url: 'https://passwords.google.com/',
  },
  {
    id: 'google_photos_trash',
    provider: 'Google Photos Official',
    label: 'Buka Sampah & Galeri Google Photos',
    url: 'https://photos.google.com/trash',
  },
];

function getRecoverySecret(): string {
  const configured = (
    process.env.RECOVERY_SESSION_SECRET ||
    process.env.CONNECT_SESSION_SECRET ||
    ''
  ).trim();
  if (process.env.NODE_ENV === 'production') {
    if (!configured || configured.length < 32 || configured === DEV_SESSION_SECRET_FALLBACK) {
      throw new Error(
        'PRODUCTION_CONFIG_ERROR: CONNECT_SESSION_SECRET / RECOVERY_SESSION_SECRET wajib disetel (>= 32 karakter acak) di produksi.'
      );
    }
    return configured;
  }
  return configured || process.env.GEMINI_API_KEY || DEV_SESSION_SECRET_FALLBACK;
}

function getAesKey(): Buffer {
  const rawKey = (
    process.env.RECOVERY_ENCRYPTION_KEY ||
    process.env.CONNECT_SESSION_SECRET ||
    process.env.GEMINI_API_KEY ||
    DEV_SESSION_SECRET_FALLBACK
  ).trim();
  return crypto.createHash('sha256').update(`genvar_recovery_aes:${rawKey}`).digest();
}

export function encryptSensitiveField(plainText: string): string {
  const text = String(plainText || '');
  if (!text) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc_v1:${iv.toString('base64url')}:${tag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

export function decryptSensitiveField(cipherText: string): string {
  const val = String(cipherText || '');
  if (!val) return '';
  if (!val.startsWith('enc_v1:')) return val;
  const parts = val.split(':');
  if (parts.length !== 4) return '';
  try {
    const [, ivB64, tagB64, dataB64] = parts;
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      getAesKey(),
      Buffer.from(ivB64, 'base64url')
    );
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataB64, 'base64url')),
      decipher.final(),
    ]);
    return decrypted.toString('utf8');
  } catch {
    return '[Terenskripsi]';
  }
}

export interface RecoveryTokenPayload {
  uid: string;
  userId: number;
  email: string;
  exp: number;
}

export function signRecoverySessionToken(
  payload: Omit<RecoveryTokenPayload, 'exp'>
): string {
  const full: RecoveryTokenPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7,
  };
  const dataB64 = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getRecoverySecret())
    .update(dataB64)
    .digest('base64url');
  return `gr_sess_${dataB64}.${sig}`;
}

export function verifyRecoverySessionToken(
  token: string
): RecoveryTokenPayload | null {
  if (!token.startsWith('gr_sess_')) return null;
  const raw = token.slice('gr_sess_'.length);
  const parts = raw.split('.');
  if (parts.length !== 2) return null;
  const [dataB64, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getRecoverySecret())
    .update(dataB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(dataB64, 'base64url').toString('utf8')
    ) as RecoveryTokenPayload;
    if (!parsed.uid || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

// Strict guardrail: never allow customer submissions containing secret passwords, active OTPs, PINs, secret answers, or recovery codes
export function inspectForProhibitedCredentials(
  body: Record<string, unknown>,
  textsToScan: string[]
): { ok: true } | { ok: false; reason: string } {
  const forbiddenKeys = [
    'password',
    'oldPassword',
    'newPassword',
    'kataSandiBaru',
    'kataSandiLama',
    'currentPassword',
    'activePassword',
    'otp',
    'otpCode',
    'authenticatorCode',
    'whatsappPin',
    'recoveryCode',
    'backupCode',
    'kodeCadangan',
    'pin',
    'twoFactorCode',
    '2faCode',
    'secretKey',
    'secretAnswer',
    'jawabanRahasia',
  ];
  for (const key of forbiddenKeys) {
    const v = body[key];
    if (typeof v === 'string' && v.trim().length > 0) {
      return {
        ok: false,
        reason:
          'Demi keamanan, GENVAR RECOVERY melarang pengumpulan kata sandi lama/baru, kode OTP, authenticator code, PIN WhatsApp, backup/recovery code, atau jawaban rahasia.',
      };
    }
  }

  const combined = textsToScan.join('\n');
  const suspiciousPatterns = [
    /\b(?:password|kata\s*sandi|sandi\s*(?:lama|baru|aktif|saya)|passcode)\s*[:=]\s*\S{3,}/i,
    /\b(?:kode\s*otp|otp\s*code|recovery\s*code|backup\s*code|kode\s*cadangan|2fa\s*code|authenticator\s*code|pin\s*(?:wa|whatsapp|2fa)?|jawaban\s*rahasia|secret\s*answer)\s*[:=]\s*[\dA-Za-z-]{3,}/i,
  ];
  for (const rx of suspiciousPatterns) {
    if (rx.test(combined)) {
      return {
        ok: false,
        reason:
          'Terdeteksi pola kata sandi, PIN, OTP, kode cadangan, atau jawaban rahasia pada teks Anda. Hapus kredensial rahasia tersebut sebelum mengirim permintaan.',
      };
    }
  }
  return { ok: true };
}

const ALLOWED_EVIDENCE_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);

export function validateEvidencePayload(input: {
  fileName?: unknown;
  mimeType?: unknown;
  dataUrl?: unknown;
}):
  | {
      ok: true;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
      dataUrl: string;
    }
  | { ok: false; error: string } {
  const fileName = String(input.fileName || 'bukti')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .slice(0, 80);
  const mimeType = String(input.mimeType || '').toLowerCase().trim();
  const dataUrl = String(input.dataUrl || '').trim();

  if (!ALLOWED_EVIDENCE_MIMES.has(mimeType)) {
    return {
      ok: false,
      error:
        'Format file tidak didukung. Hanya PNG, JPG/JPEG, WEBP, atau PDF yang diizinkan.',
    };
  }
  const expectedPrefix = `data:${mimeType};base64,`;
  if (!dataUrl.startsWith(expectedPrefix)) {
    return {
      ok: false,
      error: 'Format konten bukti tidak valid atau terindikasi tidak cocok dengan MIME.',
    };
  }
  const base64Part = dataUrl.slice(expectedPrefix.length);
  if (!/^[A-Za-z0-9+/=]+$/.test(base64Part)) {
    return { ok: false, error: 'Encoding base64 file bukti tidak valid.' };
  }
  const approxBytes = Math.floor((base64Part.length * 3) / 4);
  if (approxBytes <= 0 || approxBytes > 2 * 1024 * 1024) {
    return {
      ok: false,
      error: 'Ukuran file bukti maksimal 2 MB per lampiran.',
    };
  }
  return {
    ok: true,
    fileName,
    mimeType,
    sizeBytes: approxBytes,
    dataUrl,
  };
}

let seededRecoveryOnce = false;

export async function ensureRecoveryBootstrap() {
  if (seededRecoveryOnce) return;

  const [{ value: settingsCount }] = await db
    .select({ value: count() })
    .from(recoverySettings);
  if (Number(settingsCount) === 0) {
    await db.insert(recoverySettings).values({
      brandName: 'GENVAR RECOVERY',
      heroHeadline: 'YOUR DIGITAL ACCOUNT, YOUR SECURITY, YOUR RECOVERY.',
      heroSubtitle:
        'Pusat Pemulihan Akun Digital Resmi PT GENVAR WORLD — Panduan & pendampingan pemulihan akun secara aman melalui prosedur resmi penyedia layanan.',
      heroBannerUrl: '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      serviceTemplateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      customLogoUrl: '',
      paidServicesEnabled: false,
      supportEmail: 'recovery@genvarworld.com',
    });
  }

  const defaultServices: Array<{
    slug: string;
    category: RecoveryCategoryId;
    title: string;
    description: string;
    officialProcedureNotes: string;
    templateImageUrl: string;
    isPaid: boolean;
    priceIdr: number;
    estimatedSla: string;
    sortOrder: number;
  }> = [
    {
      slug: 'whatsapp-official-recovery',
      category: 'whatsapp',
      title: 'WhatsApp Account & Chat Backup Recovery',
      description:
        'Panduan resmi akun terkunci, dinonaktifkan, nomor tidak aktif, verifikasi resmi, serta pemulihan riwayat chat Google Drive & iCloud.',
      officialProcedureNotes:
        'Mengikuti prosedur banding dan verifikasi resmi Meta/WhatsApp tanpa alat ilegal.',
      templateImageUrl:
        '/src/assets/images/genvar_recovery_shield_1795027385279.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–2 Hari Kerja',
      sortOrder: 10,
    },
    {
      slug: 'google-account-official-recovery',
      category: 'google',
      title: 'Google Account & Gmail Identity Recovery',
      description:
        'Bantuan terstruktur untuk lupa Gmail, lupa sandi, kendala kode verifikasi, nomor/email pemulihan hilang, atau akun terkunci/diduga diretas.',
      officialProcedureNotes:
        'Seluruh langkah pemulihan mengarahkan pemilik sah langsung ke portal resmi accounts.google.com.',
      templateImageUrl:
        '/src/assets/images/genvar_recovery_hero_1795027385000.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–2 Hari Kerja',
      sortOrder: 20,
    },
    {
      slug: 'facebook-official-recovery',
      category: 'facebook',
      title: 'Facebook Account & Meta Security Recovery',
      description:
        'Panduan pemulihan akun Facebook lupa kata sandi, email/nomor HP berubah, autentikasi 2FA terkendala, atau akun diretas melalui facebook.com/login/identify.',
      officialProcedureNotes:
        'Verifikasi identitas pemilik sah dilakukan langsung oleh sistem resmi Meta/Facebook.',
      templateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–3 Hari Kerja',
      sortOrder: 25,
    },
    {
      slug: 'instagram-official-recovery',
      category: 'instagram',
      title: 'Instagram Account & Verification Recovery',
      description:
        'Panduan pemulihan Instagram lupa sandi, akun dibajak/username diubah, terkunci verifikasi selfie video, atau akun dinonaktifkan.',
      officialProcedureNotes:
        'Mengikuti jalur resmi instagram.com/accounts/password/reset/ dan instagram.com/hacked.',
      templateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–3 Hari Kerja',
      sortOrder: 26,
    },
    {
      slug: 'tiktok-official-recovery',
      category: 'tiktok',
      title: 'TikTok Creator & User Account Recovery',
      description:
        'Pendampingan pelaporan akun TikTok lupa akses, nomor telepon mati, suspensi akun, dan pengambilalihan akun via TikTok Support.',
      officialProcedureNotes:
        'Seluruh banding dan verifikasi diproses melalui portal resmi support.tiktok.com.',
      templateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–3 Hari Kerja',
      sortOrder: 27,
    },
    {
      slug: 'telegram-official-recovery',
      category: 'telegram',
      title: 'Telegram Account, Number & 2FA Cloud Recovery',
      description:
        'Panduan resmi Telegram terkait nomor SIM hilang, lupa Cloud Password (2-Step Verification), atau kendala sesi perangkat.',
      officialProcedureNotes:
        'Menggunakan dukungan resmi telegram.org/support dan prosedur resmi pengaturan ulang sesi.',
      templateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–2 Hari Kerja',
      sortOrder: 28,
    },
    {
      slug: 'microsoft-official-recovery',
      category: 'microsoft',
      title: 'Microsoft Account, Outlook & Windows Login Recovery',
      description:
        'Panduan pengisian Formulir Pemulihan Akun Microsoft (ACSR), Outlook/Hotmail terkunci, dan pemulihan akses akun Windows.',
      officialProcedureNotes:
        'Verifikasi otomatis dan pemulihan diproses oleh sistem resmi account.live.com.',
      templateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–3 Hari Kerja',
      sortOrder: 29,
    },
    {
      slug: 'apple-id-official-recovery',
      category: 'apple',
      title: 'Apple ID, iCloud & iPhone Account Recovery',
      description:
        'Panduan resmi reset sandi Apple ID, akun Apple terkunci/dinonaktifkan, nomor tepercaya berubah, dan proses tunggu iforgot.apple.com.',
      officialProcedureNotes:
        'Seluruh aktivasi ulang dan verifikasi perangkat tunduk pada prosedur resmi Apple Support.',
      templateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–5 Hari Kerja',
      sortOrder: 30,
    },
    {
      slug: 'x-twitter-official-recovery',
      category: 'x',
      title: 'X / Twitter Account Access & Security Recovery',
      description:
        'Panduan pelaporan akun X/Twitter lupa kata sandi, 2FA terkunci, akun ditangguhkan, atau dugaan akses tidak sah via help.x.com.',
      officialProcedureNotes:
        'Banding dan verifikasi kepemilikan diproses langsung melalui Help Center resmi X.',
      templateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–3 Hari Kerja',
      sortOrder: 31,
    },
    {
      slug: 'other-platforms-and-data-recovery',
      category: 'other',
      title: 'Akun Digital Lainnya & Layanan Pemulihan Terpadu',
      description:
        'Bantuan panduan pemulihan untuk platform digital lainnya (Discord, LinkedIn, Shopee, Tokopedia, Steam, domain email) serta alat keamanan data.',
      officialProcedureNotes:
        'Kami membimbing ke portal bantuan resmi penyedia platform tanpa meminta kredensial rahasia.',
      templateImageUrl:
        '/src/assets/images/recovery_gold_shield_hero_1795777316290.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–3 Hari Kerja',
      sortOrder: 32,
    },
    {
      slug: 'photo-video-restoration',
      category: 'photo_video',
      title: 'Photo, Video & Gallery Data Restoration',
      description:
        'Panduan pemulihan foto/video terhapus di Android, iPhone, Google Photos, folder sampah, cadangan cloud, dan evaluasi peluang pemulihan file.',
      officialProcedureNotes:
        'Peluang pemulihan bergantung pada kondisi perangkat, jenis penyimpanan, status backup, dan apakah sektor data sudah tertimpa.',
      templateImageUrl:
        '/src/assets/images/genvar_recovery_shield_1795027385279.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–3 Hari Kerja',
      sortOrder: 35,
    },
    {
      slug: 'password-security-guidance',
      category: 'password',
      title: 'Password Hygiene & Access Recovery Guidance',
      description:
        'Panduan reset kata sandi resmi, Google Password Manager, pemulihan akses email, penyusunan kata sandi kuat, dan autentikasi dua faktor.',
      officialProcedureNotes:
        'Kami tidak pernah meminta atau menyimpan kata sandi lama, kata sandi aktif, OTP, maupun recovery code Anda.',
      templateImageUrl:
        '/src/assets/images/genvar_recovery_shield_1795027385279.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1 Hari Kerja',
      sortOrder: 40,
    },
    {
      slug: 'email-provider-recovery',
      category: 'email',
      title: 'Email Recovery (Gmail, Outlook, Yahoo & Bisnis)',
      description:
        'Pusat bantuan akun Gmail, Microsoft Outlook, Yahoo Mail, serta domain email bisnis yang terkunci atau diduga mengalami akses tidak sah.',
      officialProcedureNotes:
        'Menggunakan alur resmi penyedia surat elektronik dan verifikasi kepemilikan domain MX/DNS untuk email bisnis.',
      templateImageUrl:
        '/src/assets/images/genvar_recovery_hero_1795027385000.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '1–3 Hari Kerja',
      sortOrder: 50,
    },
    {
      slug: 'file-device-restoration',
      category: 'file_device',
      title: 'File, Flashdisk, SD Card & Device Backup Recovery',
      description:
        'Panduan pemulihan dokumen PDF/Word/Excel, flashdisk, kartu memori, penyimpanan komputer, serta pencadangan resmi Android & iPhone.',
      officialProcedureNotes:
        'Menghindari penulisan ulang ke media penyimpanan agar peluang pemulihan file tetap optimal.',
      templateImageUrl:
        '/src/assets/images/genvar_recovery_shield_1795027385279.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: '2–4 Hari Kerja',
      sortOrder: 60,
    },
    {
      slug: 'digital-security-center',
      category: 'security',
      title: 'Digital Security Checkup & Phishing Defense',
      description:
        'Pemeriksaan keamanan dasar, panduan verifikasi dua langkah, perlindungan WhatsApp & Email, deteksi phishing, serta pengamanan perangkat.',
      officialProcedureNotes:
        'Edukasi preventif resmi untuk mencegah pengambilalihan akun dan kebocoran data pribadi.',
      templateImageUrl:
        '/src/assets/images/genvar_recovery_hero_1795027385000.jpg',
      isPaid: false,
      priceIdr: 0,
      estimatedSla: 'Instan / 1 Hari Kerja',
      sortOrder: 70,
    },
  ];

  for (const svc of defaultServices) {
    const existing = await db
      .select({ id: recoveryServices.id })
      .from(recoveryServices)
      .where(eq(recoveryServices.slug, svc.slug))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(recoveryServices).values(svc);
    }
  }

  const defaultArticles: Array<{
    slug: string;
    category: RecoveryCategoryId;
    title: string;
    summary: string;
    stepsJson: string[];
    officialLinksJson: Array<{ label: string; url: string }>;
    disclaimer: string;
    sortOrder: number;
  }> = [
    {
      slug: 'wa-locked-or-disabled-guide',
      category: 'whatsapp',
      title: 'Panduan Resmi Akun WhatsApp Terkunci atau Dinonaktifkan',
      summary:
        'Langkah aman mengajukan peninjauan akun WhatsApp yang diblokir sementara, dinonaktifkan, atau terkena batas keamanan tanpa aplikasi modifikasi.',
      stepsJson: [
        'Hapus aplikasi WhatsApp tidak resmi (jika pernah terpasang) dan instal WhatsApp resmi dari Google Play Store atau Apple App Store.',
        'Buka aplikasi WhatsApp resmi dan masukkan nomor telepon Anda dalam format internasional (+62 / kode negara Anda).',
        'Jika muncul pemberitahuan "Akun ini tidak diizinkan menggunakan WhatsApp", ketuk tombol "Minta Tinjauan" (Request a Review) langsung di layar aplikasi.',
        'Tuliskan kronologi singkat dan jujur bahwa Anda pemilik sah nomor tersebut dan berkomitmen mematuhi Ketentuan Layanan WhatsApp.',
        'Tunggu balasan tinjauan resmi WhatsApp (umumnya 24–72 jam) tanpa mendaftar ulang berulang kali agar antrean tidak terulang.',
      ],
      officialLinksJson: [
        { label: 'FAQ Resmi Akun Diblokir WhatsApp', url: 'https://faq.whatsapp.com/465883178708358' },
        { label: 'Kontak Dukungan Resmi WhatsApp', url: 'https://www.whatsapp.com/contact' },
      ],
      disclaimer:
        'Keputusan pengaktifan kembali akun sepenuhnya berada pada tim peninjauan resmi WhatsApp/Meta.',
      sortOrder: 10,
    },
    {
      slug: 'wa-lost-number-and-backup-guide',
      category: 'whatsapp',
      title: 'Nomor Telepon Tidak Aktif & Pemulihan Chat Google Drive / iCloud',
      summary:
        'Prosedur ketika SIM/nomor telepon tidak lagi dapat menerima SMS serta cara memulihkan riwayat percakapan dari cadangan cloud resmi.',
      stepsJson: [
        'Jika nomor lama hangus atau hilang, kunjungi gerai resmi operator seluler (Telkomsel, Indosat, XL, Tri, Smartfren, atau operator negara Anda) dengan membawa KTP asli untuk pengaktifan ulang SIM (SIM Replacement).',
        'Setelah nomor aktif kembali, verifikasi di aplikasi WhatsApp resmi menggunakan SMS atau panggilan suara resmi.',
        'Untuk Android: pastikan perangkat masuk ke akun Google yang sama dengan cadangan Google Drive sebelumnya, lalu ketuk "Pulihkan" saat diminta.',
        'Untuk iPhone: masuk ke Apple ID yang sama dengan iCloud Drive aktif sebelum membuka WhatsApp, lalu pilih "Pulihkan Riwayat Chat".',
        'Jika verifikasi dua langkah (PIN 6 digit) lupa dan alamat email pemulihan aktif, gunakan opsi "Lupa PIN" di aplikasi.',
      ],
      officialLinksJson: [
        { label: 'Panduan Backup Google Drive WhatsApp', url: 'https://faq.whatsapp.com/618575946435920' },
        { label: 'Panduan Backup iCloud WhatsApp', url: 'https://faq.whatsapp.com/481135090640375' },
      ],
      disclaimer:
        'WhatsApp tidak dapat memindahkan cadangan Google Drive langsung ke iCloud tanpa alat transfer resmi.',
      sortOrder: 20,
    },
    {
      slug: 'google-forgotten-email-and-password',
      category: 'google',
      title: 'Pemulihan Resmi Lupa Alamat Gmail, Lupa Sandi & Kode Verifikasi',
      summary:
        'Prosedur resmi Google Account Recovery untuk menemukan alamat Gmail, mengatur ulang kata sandi, dan menangani nomor/email pemulihan yang hilang.',
      stepsJson: [
        'Gunakan perangkat (HP atau laptop) dan koneksi Wi-Fi yang sebelumnya paling sering digunakan untuk login ke akun Google tersebut.',
        'Jika lupa alamat email, buka halaman resmi Find My Email Google dan masukkan nomor pemulihan atau email cadangan serta nama lengkap akun.',
        'Buka halaman Pemulihan Akun Resmi Google (accounts.google.com/signin/recovery) dan masukkan alamat Gmail yang ingin dipulihkan.',
        'Jika nomor atau email pemulihan sudah tidak dapat diakses, pilih "Coba cara lain" (Try another way) untuk menjawab pertanyaan perangkat tepercaya atau prompt Google.',
        'Setelah berhasil masuk, segera kunjungi Google Security Checkup untuk memperbarui nomor HP, email cadangan, serta mencabut akses perangkat asing.',
      ],
      officialLinksJson: [
        { label: 'Buka Google Account Recovery Resmi', url: 'https://accounts.google.com/signin/recovery' },
        { label: 'Cari Alamat Gmail yang Lupa', url: 'https://accounts.google.com/signin/usernamerecovery' },
        { label: 'Google Security Checkup', url: 'https://myaccount.google.com/security-checkup' },
      ],
      disclaimer:
        'GENVAR RECOVERY tidak pernah meminta password Gmail, kode OTP Google, maupun 8-digit backup code Anda.',
      sortOrder: 30,
    },
    {
      slug: 'google-compromised-account-guide',
      category: 'google',
      title: 'Langkah Darurat Akun Google Terkunci atau Diduga Diretas',
      summary:
        'Tindakan cepat mengamankan akun Google yang mengalami aktivitas mencurigakan, perubahan sandi tanpa izin, atau penguncian keamanan.',
      stepsJson: [
        'Segera akses accounts.google.com/signin/recovery dari perangkat terpercaya untuk memulihkan kontrol akun.',
        'Periksa bagian "Your devices" di myaccount.google.com dan keluarkan (Sign out) semua perangkat atau sesi yang tidak Anda kenali.',
        'Periksa tab "Third-party apps & services" dan cabut izin aplikasi mencurigakan.',
        'Periksa filter email dan aturan penerusan (Forwarding) di setelan Gmail agar tidak ada email yang diam-diam diteruskan ke pihak lain.',
        'Aktifkan 2-Step Verification dengan Google Prompt atau Passkey untuk mencegah pembobolan ulang.',
      ],
      officialLinksJson: [
        { label: 'Panduan Resmi Akun Google Diretas', url: 'https://support.google.com/accounts/answer/6294825' },
        { label: 'Pemulihan Resmi Google', url: 'https://accounts.google.com/signin/recovery' },
      ],
      disclaimer:
        'Pemulihan hanya dapat dilakukan oleh pemilik sah akun melalui sistem verifikasi Google.',
      sortOrder: 40,
    },
    {
      slug: 'photo-video-trash-and-cloud-recovery',
      category: 'photo_video',
      title: 'Pemulihan Foto & Video Terhapus (Galeri, Google Photos, Android & iPhone)',
      summary:
        'Cara memeriksa folder Sampah, Google Photos, iCloud Photos, serta panduan penting menjaga peluang pemulihan file agar tidak tertimpa.',
      stepsJson: [
        'Hentikan pengambilan foto/video baru dan hindari mengunduh aplikasi besar agar blok penyimpanan data yang terhapus tidak tertimpa (overwritten).',
        'Android / Google Photos: Buka Google Photos → Koleksi/Library → Sampah (Trash). Item umumnya tersimpan hingga 60 hari jika dicadangkan (30 hari jika lokal).',
        'Galeri Bawaan Samsung/Xiaomi/OPPO/Vivo: Periksa album "Baru Dihapus" (Recently Deleted) atau Recycle Bin galeri serta cloud pabrikan (Samsung Cloud/Xiaomi Cloud).',
        'iPhone / iPad: Buka aplikasi Foto → Album → Baru Dihapus (Recently Deleted), pilih foto/video yang diinginkan lalu ketuk "Pulihkan" (maksimal 30–40 hari).',
        'Jika terhapus permanen dan tidak ada di backup cloud, evaluasi kondisi perangkat melalui Pemeriksa Peluang Pemulihan di halaman ini.',
      ],
      officialLinksJson: [
        { label: 'Sampah Resmi Google Photos', url: 'https://photos.google.com/trash' },
        { label: 'Panduan Foto Baru Dihapus Apple', url: 'https://support.apple.com/en-us/104967' },
      ],
      disclaimer:
        'Peluang pemulihan sangat bergantung pada kondisi perangkat, jenis penyimpanan (flash/SSD/SD), ketersediaan backup, dan apakah data telah tertimpa oleh file baru.',
      sortOrder: 50,
    },
    {
      slug: 'password-manager-and-2fa-guide',
      category: 'password',
      title: 'Reset Kata Sandi, Google Password Manager & Keamanan 2FA',
      summary:
        'Cara melihat kata sandi tersimpan secara aman, mereset sandi resmi, membuat kata sandi kuat unik, dan mengaktifkan autentikasi dua faktor.',
      stepsJson: [
        'Buka passwords.google.com pada browser Chrome yang sudah login ke akun Google Anda untuk memeriksa sandi yang pernah tersimpan secara sah.',
        'Gunakan fitur resmi "Lupa Kata Sandi" pada layanan terkait — jangan pernah menggunakan situs pengelola kata sandi palsu.',
        'Buat kata sandi minimal 12–16 karakter yang menggabungkan huruf besar, kecil, angka, dan simbol unik untuk setiap akun.',
        'Aktifkan Autentikasi Dua Faktor (2FA) berbasis Authenticator App atau Passkey dibandingkan hanya SMS bila tersedia.',
        'JANGAN PERNAH menuliskan kata sandi lama, sandi aktif, atau recovery code ke formulir dukungan mana pun termasuk tiket bantuan.',
      ],
      officialLinksJson: [
        { label: 'Buka Google Password Manager', url: 'https://passwords.google.com/' },
        { label: 'Panduan Verifikasi 2 Langkah Google', url: 'https://myaccount.google.com/signinoptions/twosv' },
      ],
      disclaimer:
        'GENVAR RECOVERY melarang keras pengiriman password atau kode OTP dalam komunikasi pelanggan.',
      sortOrder: 60,
    },
    {
      slug: 'email-gmail-outlook-yahoo-business',
      category: 'email',
      title: 'Pemulihan Email Resmi: Gmail, Outlook, Yahoo & Email Bisnis',
      summary:
        'Panduan terpisah untuk memulihkan akun email pribadi maupun email domain perusahaan yang terkunci atau diduga diretas.',
      stepsJson: [
        'Gmail: Akses accounts.google.com/signin/recovery dan ikuti verifikasi perangkat/nomor cadangan.',
        'Microsoft Outlook / Hotmail: Gunakan Formulir Pemulihan Akun Microsoft resmi (account.live.com/acsr) dengan mencantumkan subjek email terakhir dan kontak yang sering dihubungi.',
        'Yahoo Mail: Akses login.yahoo.com/forgot untuk verifikasi via email pemulihan atau nomor telepon terdaftar.',
        'Email Bisnis (Google Workspace / Microsoft 365 / cPanel): Hubungi Administrator IT domain perusahaan untuk reset akses di Admin Console serta periksa DNS MX/SPF/DKIM.',
        'Segera ganti sandi dan audit aturan inbox forwarding setelah akses email berhasil dipulihkan.',
      ],
      officialLinksJson: [
        { label: 'Pemulihan Resmi Outlook / Microsoft', url: 'https://account.live.com/acsr' },
        { label: 'Bantuan Masuk Resmi Yahoo Mail', url: 'https://login.yahoo.com/forgot' },
        { label: 'Pemulihan Resmi Gmail', url: 'https://accounts.google.com/signin/recovery' },
      ],
      disclaimer:
        'Email domain bisnis berada di bawah kendali Administrator organisasi pemilik domain.',
      sortOrder: 70,
    },
    {
      slug: 'file-device-usb-sd-pc-backup',
      category: 'file_device',
      title: 'Pemulihan Dokumen (PDF, Word, Excel), Flashdisk, SD Card & Backup Perangkat',
      summary:
        'Prosedur aman menangani dokumen terhapus, media penyimpanan eksternal bermasalah, serta strategi backup resmi Android, iPhone, dan komputer.',
      stepsJson: [
        'Dokumen Word/Excel/PDF di PC: Periksa Recycle Bin (Windows) / Trash (macOS), fitur AutoRecover Office, atau Riwayat Versi di OneDrive & Google Drive.',
        'Flashdisk & Kartu Memori (SD Card): Segera cabut dengan aman (Safe Eject) dan JANGAN format atau menyimpan file baru ke media tersebut jika data penting hilang.',
        'Komputer Windows/Mac: Periksa File History / Previous Versions (Windows) atau Time Machine (macOS). Jika media berbunyi klik/rusak fisik, konsultasikan ke laboratorium pemulihan fisik tanpa memaksa scan berulang.',
        'Backup Android Resmi: Setelan → Google → Pencadangan (Backup by Google One) untuk aplikasi, SMS, log panggilan, dan foto.',
        'Backup iPhone Resmi: Pengaturan → [Nama Anda] → iCloud → Cadangan iCloud (iCloud Backup) atau cadangan terenkripsi via Finder/iTunes.',
      ],
      officialLinksJson: [
        { label: 'Bantuan Pencadangan Google Drive & Android', url: 'https://support.google.com/android/answer/2819582' },
        { label: 'Panduan Backup iPhone Resmi Apple', url: 'https://support.apple.com/en-us/108771' },
      ],
      disclaimer:
        'Keberhasilan pemulihan media eksternal sangat dipengaruhi kondisi fisik chip memori dan ada tidaknya penimpaan data.',
      sortOrder: 80,
    },
    {
      slug: 'facebook-account-recovery-guide',
      category: 'facebook',
      title: 'Panduan Resmi Pemulihan Akun Facebook (Meta)',
      summary:
        'Langkah resmi menemukan dan memulihkan akun Facebook yang lupa kata sandi, nomor/email hilang, atau diretas melalui portal Identify Meta.',
      stepsJson: [
        'Buka portal resmi Temukan Akun Anda (facebook.com/login/identify) dari browser dan perangkat yang biasa Anda gunakan login.',
        'Cari akun Anda menggunakan email, nomor ponsel, nama lengkap, atau username profil Facebook.',
        'Jika akun telah diubah emailnya oleh peretas, periksa kotak masuk email lama Anda untuk tautan "Bukan Saya / Secure Account" dari security@facebookmail.com.',
        'Jika kehilangan akses ke nomor/email sekaligus, pilih opsi "Tidak punya akses ke ini lagi?" di alur identifikasi resmi Meta dan unggah foto identitas resmi bila diminta Facebook.',
      ],
      officialLinksJson: [
        { label: 'Buka Facebook Login Identify Resmi', url: 'https://www.facebook.com/login/identify' },
        { label: 'Pusat Bantuan Akun Diretas Facebook', url: 'https://www.facebook.com/hacked' },
      ],
      disclaimer:
        'Keputusan verifikasi identitas dan pengaktifan akun sepenuhnya merupakan kewenangan Meta / Facebook.',
      sortOrder: 42,
    },
    {
      slug: 'instagram-account-recovery-guide',
      category: 'instagram',
      title: 'Panduan Resmi Pemulihan Akun Instagram',
      summary:
        'Prosedur aman memulihkan akun Instagram yang lupa sandi, terkendala autentikasi dua faktor, dinonaktifkan, atau diambil alih.',
      stepsJson: [
        'Buka halaman resmi Reset Kata Sandi Instagram (instagram.com/accounts/password/reset/) atau ketuk "Dapatkan bantuan untuk masuk" di aplikasi Instagram.',
        'Masukkan username, email, atau nomor telepon yang terdaftar pada akun.',
        'Untuk akun yang dibajak, kunjungi instagram.com/hacked langsung dari browser ponsel Anda untuk verifikasi Video Selfie resmi ke Meta.',
        'Jika akun dinonaktifkan, ikuti tombol banding resmi langsung dari layar notifikasi aplikasi Instagram.',
      ],
      officialLinksJson: [
        { label: 'Reset Kata Sandi Resmi Instagram', url: 'https://www.instagram.com/accounts/password/reset/' },
        { label: 'Portal Resmi Instagram Hacked', url: 'https://www.instagram.com/hacked' },
      ],
      disclaimer:
        'Video selfie atau verifikasi identitas hanya dikirim langsung ke sistem resmi Instagram, bukan ke pihak ketiga.',
      sortOrder: 43,
    },
    {
      slug: 'tiktok-account-recovery-guide',
      category: 'tiktok',
      title: 'Panduan Resmi Pemulihan Akun TikTok',
      summary:
        'Langkah memulihkan akun TikTok saat lupa metode login, nomor HP mati, terkena suspensi, atau dugaan peretasan.',
      stepsJson: [
        'Buka aplikasi TikTok → Ketuk "Masuk" → Pilih "Gunakan telepon / email / nama pengguna" → Ketuk "Lupa kata sandi?" atau ikon tanda tanya (?) di pojok kanan atas.',
        'Jika login sebelumnya memakai Google, Apple, atau Facebook, coba pulihkan penyedia login tersebut terlebih dahulu.',
        'Untuk laporan akun diretas atau nomor tidak aktif, kirim tiket resmi melalui TikTok Help Center (support.tiktok.com) dengan menyertakan username @anda dan tanggal perkiraan pembuatan akun.',
      ],
      officialLinksJson: [
        { label: 'Pusat Bantuan Resmi TikTok', url: 'https://support.tiktok.com/' },
        { label: 'Laporkan Masalah Akun TikTok', url: 'https://www.tiktok.com/legal/report/feedback' },
      ],
      disclaimer:
        'TikTok memverifikasi kepemilikan melalui bukti historis akun resmi di dalam formulir dukungan TikTok.',
      sortOrder: 44,
    },
    {
      slug: 'telegram-account-recovery-guide',
      category: 'telegram',
      title: 'Panduan Resmi Pemulihan Akun Telegram',
      summary:
        'Cara menangani SIM card hilang, kode login Telegram terkirim ke perangkat lain, dan lupa kata sandi 2-Step Verification (Cloud Password).',
      stepsJson: [
        'Kode login Telegram dikirimkan ke aplikasi Telegram di perangkat lain yang masih aktif terlebih dahulu sebelum melalui SMS.',
        'Jika nomor telepon hilang atau hangus, lakukan penggantian kartu SIM resmi di gerai operator agar dapat menerima kode verifikasi Telegram.',
        'Jika lupa Cloud Password (Verifikasi 2 Langkah), ketuk "Forgot Password?" untuk mengirim kode reset ke Email Pemulihan Anda, atau gunakan prosedur Reset Account sesuai kebijakan tunggu resmi Telegram.',
      ],
      officialLinksJson: [
        { label: 'Dukungan Resmi Telegram', url: 'https://telegram.org/support' },
        { label: 'FAQ Keamanan & Login Telegram', url: 'https://telegram.org/faq#q-why-cant-i-log-in' },
      ],
      disclaimer:
        'GENVAR RECOVERY tidak pernah meminta kode login Telegram maupun Cloud Password Anda.',
      sortOrder: 45,
    },
    {
      slug: 'microsoft-account-recovery-guide',
      category: 'microsoft',
      title: 'Panduan Resmi Pemulihan Akun Microsoft & Outlook',
      summary:
        'Langkah aman reset kata sandi, membuka akun Microsoft terkunci, dan mengisi formulir ACSR secara akurat.',
      stepsJson: [
        'Buka halaman resmi Reset Kata Sandi Microsoft (account.live.com/password/reset) dan pilih alasan kendala masuk Anda.',
        'Jika metode verifikasi email/SMS tidak lagi aktif, ajukan Formulir Pemulihan Akun Microsoft (account.live.com/acsr) dari perangkat dan lokasi yang biasa dipakai.',
        'Siapkan informasi riwayat seperti subjek email Outlook terakhir, kontak yang sering dikirimi email, serta layanan Microsoft yang pernah digunakan.',
      ],
      officialLinksJson: [
        { label: 'Reset Kata Sandi Resmi Microsoft', url: 'https://account.live.com/password/reset' },
        { label: 'Formulir Pemulihan Microsoft (ACSR)', url: 'https://account.live.com/acsr' },
      ],
      disclaimer:
        'Sistem Microsoft secara otomatis mengevaluasi kecocokan bukti histori pada formulir ACSR.',
      sortOrder: 46,
    },
    {
      slug: 'apple-id-recovery-guide',
      category: 'apple',
      title: 'Panduan Resmi Pemulihan Apple ID (iForgot)',
      summary:
        'Prosedur resmi Apple untuk reset kata sandi Apple ID, membuka akun terkunci, dan proses Account Recovery iForgot.',
      stepsJson: [
        'Jika Anda masih login di iPhone, iPad, atau Mac tepercaya: buka Pengaturan → [Nama Anda] → Masuk & Keamanan → Ubah Kata Sandi.',
        'Jika tidak ada perangkat tepercaya yang aktif, buka portal resmi Apple iForgot (iforgot.apple.com) dan masukkan email Apple ID Anda.',
        'Apabila nomor tepercaya berubah dan tidak ada perangkat aktif, ajukan proses Account Recovery di iforgot.apple.com; Apple akan mengirimkan notifikasi waktu tunggu resmi setelah verifikasi selesai.',
      ],
      officialLinksJson: [
        { label: 'Buka Apple ID iForgot Resmi', url: 'https://iforgot.apple.com/' },
        { label: 'Panduan Resmi Account Recovery Apple', url: 'https://support.apple.com/en-us/118574' },
      ],
      disclaimer:
        'Proses tunggu Account Recovery iForgot bersifat otomatis dan hanya dapat dipercepat oleh sistem resmi Apple.',
      sortOrder: 47,
    },
    {
      slug: 'x-twitter-recovery-guide',
      category: 'x',
      title: 'Panduan Resmi Pemulihan Akun X / Twitter',
      summary:
        'Langkah pemulihan akun X (Twitter) yang lupa kata sandi, kehilangan kode autentikasi 2FA, atau terkena penangguhan/pembajakan.',
      stepsJson: [
        'Buka halaman lupa sandi X resmi (x.com/i/flow/password_reset) menggunakan username @handle, email, atau nomor ponsel terdaftar.',
        'Jika akun diduga diretas atau terkendala 2FA, ajukan tiket resmi melalui Help Center X (help.x.com/forms/account-access).',
        'Balas email konfirmasi otomatis dari X Support langsung dari alamat email yang terhubung dengan akun tersebut agar tiket diproses.',
      ],
      officialLinksJson: [
        { label: 'Pusat Bantuan Resmi X / Twitter', url: 'https://help.x.com/' },
        { label: 'Formulir Akses Akun Resmi X', url: 'https://help.x.com/forms/account-access' },
      ],
      disclaimer:
        'Hanya email balasan resmi dari domain x.com/twitter.com yang sah memproses banding kepemilikan akun.',
      sortOrder: 48,
    },
    {
      slug: 'other-digital-accounts-guide',
      category: 'other',
      title: 'Panduan Umum Pemulihan Akun Digital Lainnya',
      summary:
        'Prinsip aman dan daftar langkah standar memulihkan akun marketplace, game, media sosial lain, atau layanan email bisnis.',
      stepsJson: [
        'Selalu pastikan Anda mengakses situs atau aplikasi resmi penyedia layanan — periksa ejaan domain HTTPS sebelum mengisi formulir pemulihan.',
        'Pulihkan email utama dan nomor seluler Anda terlebih dahulu karena hampir semua platform mengirimkan tautan reset ke kedua saluran tersebut.',
        'Siapkan bukti kepemilikan non-rahasia seperti ID transaksi terakhir, username, tanggal pendaftaran, atau tangkapan layar notifikasi error untuk pusat bantuan resmi penyedia.',
      ],
      officialLinksJson: [
        { label: 'Google Safety Center', url: 'https://safety.google/' },
        { label: 'Meta Privacy & Security', url: 'https://www.facebook.com/help' },
      ],
      disclaimer:
        'GENVAR RECOVERY memberikan pendampingan prosedur dan edukasi; persetujuan pemulihan sepenuhnya ditentukan penyedia platform masing-masing.',
      sortOrder: 49,
    },
    {
      slug: 'digital-security-phishing-and-protection',
      category: 'security',
      title: 'Digital Security Center: Anti-Phishing, Verifikasi 2 Langkah & Pengamanan Perangkat',
      summary:
        'Edukasi keamanan digital untuk mengenali tautan phishing, melindungi WhatsApp & Email, serta menjaga kebersihan keamanan perangkat.',
      stepsJson: [
        'Periksa alamat URL domain secara teliti sebelum login — situs resmi Google selalu berakhir di google.com dan WhatsApp resmi di whatsapp.com.',
        'Aktifkan "Verifikasi Dua Langkah" (PIN 6 digit + email pemulihan) di WhatsApp: Setelan → Akun → Verifikasi dua langkah.',
        'Jangan pernah membagikan kode OTP 6 digit kepada siapa pun, termasuk pihak yang mengaku petugas bank, kurir, atau admin layanan.',
        'Perbarui sistem operasi Android, iOS, Windows, dan browser secara rutin untuk menutup celah keamanan.',
        'Gunakan alat Pemeriksaan Keamanan Dasar di tab Pusat Keamanan GENVAR RECOVERY untuk mengevaluasi kesiapan akun Anda.',
      ],
      officialLinksJson: [
        { label: 'Keamanan Verifikasi 2 Langkah WhatsApp', url: 'https://faq.whatsapp.com/1278661612895630' },
        { label: 'Google Safety Center', url: 'https://safety.google/' },
      ],
      disclaimer:
        'Kewaspadaan pemilik akun merupakan pertahanan utama terhadap rekayasa sosial dan phishing.',
      sortOrder: 90,
    },
  ];

  for (const art of defaultArticles) {
    const existing = await db
      .select({ id: recoveryArticles.id })
      .from(recoveryArticles)
      .where(eq(recoveryArticles.slug, art.slug))
      .limit(1);
    if (existing.length === 0) {
      await db.insert(recoveryArticles).values({
        ...art,
        isPublished: true,
        updatedByEmail: 'system@genvarworld.com',
      });
    }
  }

  seededRecoveryOnce = true;
}
