import fs from 'fs';
import path from 'path';
import QRCode from 'qrcode';
import { count, eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  users,
  weddingGalleries,
  weddingInvitations,
  weddingMessages,
  weddingProfiles,
  weddingServices,
  weddingSettings,
  weddingTemplates,
  weddingVendors,
} from '../db/schema.ts';
import {
  SEED_WEDDING_TEMPLATES,
  SEED_WEDDING_VENDORS,
} from './wedding-seed-data.ts';
import type { BeautyPaymentGatewayStatus } from '../types/ecosystem.ts';

let weddingBootstrapPromise: Promise<void> | null = null;

export function validateSafeWeddingUrl(
  rawUrl: string,
  options: { allowDataMedia?: boolean; maxDataLength?: number } = {}
): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/assets/') || trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  const maxLen = options.maxDataLength ?? 6_500_000;
  if (
    options.allowDataMedia &&
    /^data:(image\/(png|jpeg|jpg|webp|gif|svg\+xml)|video\/(mp4|webm)|audio\/(mpeg|mp3|wav|ogg|webm));(base64|utf8|charset=utf-8),/i.test(
      trimmed
    )
  ) {
    if (trimmed.length > maxLen) {
      throw new Error('Ukuran file terlalu besar. Maksimal sekitar 4.5 MB.');
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format URL tidak valid.');
  }
  if (!['https:', 'http:'].includes(parsed.protocol)) {
    throw new Error('Protokol URL harus HTTP atau HTTPS.');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error('Host jaringan lokal atau privat tidak diizinkan.');
  }
  return parsed.toString();
}

export function getWeddingPaymentGateways(): BeautyPaymentGatewayStatus {
  const providers: string[] = [];
  if (process.env.MIDTRANS_SERVER_KEY) providers.push('Midtrans');
  if (process.env.XENDIT_SECRET_KEY) providers.push('Xendit');
  if (process.env.STRIPE_SECRET_KEY) providers.push('Stripe');
  if (process.env.PAYMENT_GATEWAY_SERVER_KEY) providers.push('PT GENVAR Gateway');

  const onlineConfigured = providers.length > 0;
  return {
    onlineGatewayConfigured: onlineConfigured,
    configuredProviders: providers,
    availableMethods: [
      {
        id: 'bank_transfer_manual',
        label: 'Transfer Bank Resmi / Rekening Pasangan (Verifikasi Manual)',
        requiresGatewayConfig: false,
        availableNow: true,
        note: 'Pembayaran atau amplop digital tercatat menunggu konfirmasi bukti transfer oleh pengantin/admin.',
      },
      {
        id: 'cod_venue',
        label: 'Pembayaran Langsung di Venue / Kontrak WO',
        requiresGatewayConfig: false,
        availableNow: true,
        note: 'Cocok untuk tanda jadi jasa WO, gedung, dekorasi, dan katering dengan konfirmasi admin/vendor.',
      },
      {
        id: 'qris_va_online',
        label: 'QRIS / Virtual Account Otomatis',
        requiresGatewayConfig: true,
        availableNow: onlineConfigured,
        note: onlineConfigured
          ? `Terhubung dengan provider: ${providers.join(', ')}.`
          : 'Gateway pembayaran otomatis belum dikonfigurasi pada Secrets server. Gunakan Transfer Bank Manual / Konfirmasi Admin sementara waktu.',
      },
    ],
  };
}

export async function generateRealQrDataUrl(targetUrl: string): Promise<string> {
  return QRCode.toDataURL(targetUrl, {
    width: 320,
    margin: 2,
    color: {
      dark: '#071224',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'M',
  });
}

export async function ensureWeddingBootstrap(): Promise<void> {
  if (weddingBootstrapPromise) return weddingBootstrapPromise;
  weddingBootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.wedding_profiles')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261124_009_genvar_wedding.sql'
        );
        if (fs.existsSync(sqlPath)) {
          const sql = fs.readFileSync(sqlPath, 'utf8');
          await pool.query(sql);
        }
      }

      const [existingSettings] = await db.select().from(weddingSettings).limit(1);
      if (!existingSettings) {
        await db.insert(weddingSettings).values({
          moduleKey: 'genvar_wedding',
          brandName: 'GENVAR WEDDING',
          slogan: 'YOUR LOVE, YOUR STORY, YOUR FOREVER.',
          parentCompany: 'PT GENVAR WORLD — GJTV TELEVISIÓN HD',
          heroBannerUrl: '/assets/aistudio/Screenshot_20261125-092841_bfd23eb7.png',
          royalBlueColor: '#1D4ED8',
          champagneGoldColor: '#D4AF37',
          emeraldColor: '#059669',
          softPinkColor: '#F472B6',
          motionEnabled: true,
          floatingPetalsEnabled: true,
        });
      }

      const [tplCount] = await db.select({ value: count() }).from(weddingTemplates);
      if ((tplCount?.value ?? 0) === 0) {
        for (const tpl of SEED_WEDDING_TEMPLATES) {
          await db.insert(weddingTemplates).values(tpl).onConflictDoNothing();
        }
      }

      const [vendorCount] = await db.select({ value: count() }).from(weddingVendors);
      if ((vendorCount?.value ?? 0) === 0) {
        for (const v of SEED_WEDDING_VENDORS) {
          const [insertedVendor] = await db
            .insert(weddingVendors)
            .values({
              slug: v.slug,
              categorySlug: v.categorySlug,
              businessName: v.businessName,
              city: v.city,
              tagline: v.tagline,
              description: v.description,
              priceStartIdr: v.priceStartIdr,
              rating: 4.9,
              reviewCount: 18,
              portfolioJson: [v.coverImageUrl],
              contactPhone: '+628111999888',
              contactEmail: 'wedding@genvarworld.com',
              coverImageUrl: v.coverImageUrl,
              isVerifiedPartner: true,
              isActive: true,
            })
            .onConflictDoNothing()
            .returning();

          if (insertedVendor) {
            for (const svc of v.services) {
              await db
                .insert(weddingServices)
                .values({
                  vendorId: insertedVendor.id,
                  slug: svc.slug,
                  title: svc.title,
                  categorySlug: v.categorySlug,
                  description: v.description,
                  priceIdr: svc.priceIdr,
                  durationLabel: svc.durationLabel,
                  inclusionsJson: svc.inclusions,
                  isActive: true,
                })
                .onConflictDoNothing();
            }
          }
        }
      }

      // Seed clearly labeled Editable Showcase Invitation Samples (if none exist)
      const [invCount] = await db.select({ value: count() }).from(weddingInvitations);
      if ((invCount?.value ?? 0) === 0) {
        let [ownerRow] = await db
          .select()
          .from(users)
          .where(eq(users.email, 'genvarpr@gmail.com'))
          .limit(1);
        if (!ownerRow) {
          [ownerRow] = await db.select().from(users).limit(1);
        }
        if (ownerRow) {
          const [sampleProfile] = await db
            .insert(weddingProfiles)
            .values({
              userId: ownerRow.id,
              groomName: 'Raka Pratama',
              groomParents: 'Putra Bpk. Hendra Wijaya & Ibu Ratna Sari',
              groomInstagram: '@rakapratama',
              brideName: 'Dinda Putri Mahardika',
              brideParents: 'Putri Bpk. Surya Kusuma & Ibu Melati Putri',
              brideInstagram: '@dindamahardika',
              coupleTagline: 'Contoh Template Showcase — Siap Diedit untuk Pernikahan Anda',
              loveStoryJson: [
                { year: '2022', title: 'Pertemuan Pertama', story: 'Berawal dari kolaborasi proyek desain di Jakarta, perjalanan cerita penuh doa pun dimulai.' },
                { year: '2025', title: 'Momen Lamaran', story: 'Dikelilingi doa kedua keluarga besar dengan penuh kehangatan.' },
                { year: '2027', title: 'Menuju Hari Bahagia', story: 'Melangkah bersama membangun rumah tangga penuh cinta dan keberkahan.' },
              ],
              couplePhotoUrl: '/assets/aistudio/Screenshot_20261125-093033_6e0cc925.png',
              groomPhotoUrl: '/assets/aistudio/Screenshot_20261125-092949_1c60be6a.png',
              bridePhotoUrl: '/assets/aistudio/Screenshot_20261125-093003_936a72d2.png',
              preferredLanguage: 'id',
            })
            .returning();

          const [sampleInv] = await db
            .insert(weddingInvitations)
            .values({
              userId: ownerRow.id,
              profileId: sampleProfile.id,
              templateSlug: 'elegant-gold-wedding',
              slug: 'raka-dinda-showcase',
              title: 'The Wedding of Raka & Dinda (Editable Showcase)',
              openingGreeting: 'Assalamu’alaikum Warahmatullahi Wabarakatuh. Dengan memohon rahmat dan ridho Allah SWT, kami mengundang Bapak/Ibu/Saudara/i pada acara pernikahan kami.',
              akadDate: '2027-08-22',
              akadTime: '08:00 - 10:00 WIB',
              akadVenue: 'Grand Ballroom PT GENVAR WORLD',
              akadAddress: 'Jl. Jenderal Sudirman Kav. 10, Jakarta Pusat, Indonesia',
              resepsiDate: '2027-08-22',
              resepsiTime: '11:00 - 14:30 WIB',
              resepsiVenue: 'Grand Ballroom PT GENVAR WORLD',
              resepsiAddress: 'Jl. Jenderal Sudirman Kav. 10, Jakarta Pusat, Indonesia',
              latitude: -6.2088,
              longitude: 106.8456,
              dressCodeJson: ['#FFFFFF', '#D4AF37', '#1D4ED8', '#059669'],
              rundownJson: [
                { time: '08:00 WIB', title: 'Akad Nikah & Ijab Kabul', iconKey: 'rings', notes: 'Khidmat bersama keluarga inti' },
                { time: '10:00 WIB', title: 'Sesi Foto Keluarga', iconKey: 'camera', notes: 'Pelaminan Utama Ballroom' },
                { time: '11:30 WIB', title: 'Kirab Pengantin & Resepsi', iconKey: 'sparkles', notes: 'Musik akustik romantis' },
                { time: '13:30 WIB', title: 'Ramah Tamah & Foto Bersama', iconKey: 'heart', notes: 'Tamu undangan & sahabat' },
              ],
              musicTrackKey: 'romantic_piano_waltz',
              giftAccountsJson: [
                { bankName: 'BCA', accountName: 'Raka Pratama & Dinda Putri (Contoh Showcase)', accountNumber: '000-1234-5678' },
              ],
              isPublished: true,
              isSampleDemo: true,
            })
            .returning();

          if (sampleInv) {
            await db.insert(weddingMessages).values([
              {
                invitationId: sampleInv.id,
                senderName: 'Keluarga Besar PT GENVAR WORLD',
                relationship: 'Official Showcase',
                message: 'Selamat menempuh hidup baru! Contoh ucapan buku tamu digital ini otomatis terhubung ke database.',
                isApproved: true,
              },
            ]);
            await db.insert(weddingGalleries).values([
              {
                userId: ownerRow.id,
                invitationId: sampleInv.id,
                mediaKind: 'photo',
                title: 'Showcase Champagne Floral',
                caption: 'Template Showcase Gold & White Floral',
                mediaUrl: '/assets/aistudio/Screenshot_20261125-093033_6e0cc925.png',
                isPublic: true,
              },
              {
                userId: ownerRow.id,
                invitationId: sampleInv.id,
                mediaKind: 'photo',
                title: 'Showcase Royal Blue Javanese',
                caption: 'Template Showcase Biru Kerajaan & Batik',
                mediaUrl: '/assets/aistudio/Screenshot_20261125-093003_936a72d2.png',
                isPublic: true,
              },
              {
                userId: ownerRow.id,
                invitationId: sampleInv.id,
                mediaKind: 'photo',
                title: 'Showcase White Arch Islami',
                caption: 'Template Showcase Arch Bunga Putih & Kaligrafi',
                mediaUrl: '/assets/aistudio/Screenshot_20261125-092847_855f0c70.png',
                isPublic: true,
              },
              {
                userId: ownerRow.id,
                invitationId: sampleInv.id,
                mediaKind: 'photo',
                title: 'Showcase Pasundan Garden',
                caption: 'Template Showcase Taman Nusantara',
                mediaUrl: '/assets/aistudio/Screenshot_20261125-092957_3a9533f5.png',
                isPublic: true,
              },
            ]);
          }
        }
      }
    } catch (err) {
      weddingBootstrapPromise = null;
      throw err;
    }
  })();
  return weddingBootstrapPromise;
}
