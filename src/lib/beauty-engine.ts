import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { count } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  beautyCategories,
  beautyEquipment,
  beautyGallery,
  beautyProducts,
  beautyServices,
  beautySettings,
  beautyTutorials,
} from '../db/schema.ts';
import {
  SEED_BEAUTY_CATEGORIES,
  SEED_BEAUTY_EQUIPMENT,
  SEED_BEAUTY_GALLERY,
  SEED_BEAUTY_PRODUCTS,
  SEED_BEAUTY_SERVICES,
  SEED_BEAUTY_TUTORIALS,
  SEED_HERO_SLIDES,
  SEED_SAVED_DESIGNS,
} from './beauty-seed-data.ts';
import type { BeautyPaymentGatewayStatus } from '../types/ecosystem.ts';

let bootstrapPromise: Promise<void> | null = null;

export function validateSafeBeautyUrl(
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
    /^data:(image\/(png|jpeg|jpg|webp|gif|svg\+xml)|video\/(mp4|webm));(base64|utf8|charset=utf-8),/i.test(
      trimmed
    )
  ) {
    if (trimmed.length > maxLen) {
      throw new Error('Ukuran file media terlalu besar. Maksimal sekitar 4.5 MB.');
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Format URL gambar/video tidak valid.');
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

export function getConfiguredPaymentGateways(): BeautyPaymentGatewayStatus {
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
        id: 'cod',
        label: 'Bayar di Tempat / Bayar di Salon (COD)',
        requiresGatewayConfig: false,
        availableNow: true,
        note: 'Pesanan atau reservasi langsung tercatat resmi dan dikonfirmasi tim salon/kurir.',
      },
      {
        id: 'bank_transfer_manual',
        label: 'Transfer Bank Resmi (Konfirmasi Manual Admin)',
        requiresGatewayConfig: false,
        availableNow: true,
        note: 'Status pending verifikasi hingga bukti transfer dicek administrator.',
      },
      {
        id: 'qris_va_online',
        label: 'QRIS / Virtual Account / Kartu Otomatis',
        requiresGatewayConfig: true,
        availableNow: onlineConfigured,
        note: onlineConfigured
          ? `Terhubung dengan provider: ${providers.join(', ')}.`
          : 'Gateway pembayaran online otomatis belum dikonfigurasi pada Secrets server. Gunakan COD atau konfirmasi admin sementara waktu.',
      },
    ],
  };
}

export async function ensureBeautyBootstrap(): Promise<void> {
  if (bootstrapPromise) return bootstrapPromise;
  bootstrapPromise = (async () => {
    try {
      const regRes = await pool.query<{ tbl: string | null }>(
        "SELECT to_regclass('public.beauty_settings') AS tbl"
      );
      if (!regRes.rows[0]?.tbl) {
        const migrationPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261123_008_genvar_beauty_studio.sql'
        );
        if (fs.existsSync(migrationPath)) {
          const migrationSql = fs.readFileSync(migrationPath, 'utf8');
          await pool.query(migrationSql);
        }
      }

      const [{ total: settingsCount }] = await db.select({ total: count() }).from(beautySettings);
      if (settingsCount === 0) {
        await db
          .insert(beautySettings)
          .values({
            moduleKey: 'genvar_beauty',
            isPermanentCore: true,
            heroSlidesJson: SEED_HERO_SLIDES,
            savedDesignsJson: SEED_SAVED_DESIGNS,
            updatedByEmail: 'system@ptgenvarworld.id',
          })
          .onConflictDoNothing();
      }

      const [{ total: catCount }] = await db.select({ total: count() }).from(beautyCategories);
      if (catCount === 0) {
        for (const cat of SEED_BEAUTY_CATEGORIES) {
          await db.insert(beautyCategories).values(cat).onConflictDoNothing();
        }
      }

      const [{ total: prodCount }] = await db.select({ total: count() }).from(beautyProducts);
      if (prodCount === 0) {
        for (const prod of SEED_BEAUTY_PRODUCTS) {
          await db.insert(beautyProducts).values(prod).onConflictDoNothing();
        }
      }

      const [{ total: eqCount }] = await db.select({ total: count() }).from(beautyEquipment);
      if (eqCount === 0) {
        for (const eqItem of SEED_BEAUTY_EQUIPMENT) {
          await db.insert(beautyEquipment).values(eqItem).onConflictDoNothing();
        }
      }

      const [{ total: srvCount }] = await db.select({ total: count() }).from(beautyServices);
      if (srvCount === 0) {
        for (const srv of SEED_BEAUTY_SERVICES) {
          await db.insert(beautyServices).values(srv).onConflictDoNothing();
        }
      }

      const [{ total: tutCount }] = await db.select({ total: count() }).from(beautyTutorials);
      if (tutCount === 0) {
        for (const tut of SEED_BEAUTY_TUTORIALS) {
          await db.insert(beautyTutorials).values(tut).onConflictDoNothing();
        }
      }

      const [{ total: galCount }] = await db.select({ total: count() }).from(beautyGallery);
      if (galCount === 0) {
        for (const gal of SEED_BEAUTY_GALLERY) {
          await db.insert(beautyGallery).values(gal).onConflictDoNothing();
        }
      }
    } catch (err) {
      bootstrapPromise = null;
      throw err;
    }
  })();

  return bootstrapPromise;
}

export async function runBeautyAiConsult(input: {
  focus: string;
  skinType: string;
  hairType: string;
  concern: string;
  question: string;
}): Promise<{ answer: string; disclaimer: string }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    const err = new Error(
      'GEMINI_API_KEY belum dikonfigurasi pada Secrets server. Beauty AI Assistant membutuhkan GEMINI_API_KEY yang aktif.'
    ) as Error & { statusCode?: number };
    err.statusCode = 503;
    throw err;
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const systemInstruction = [
    'Anda adalah Beauty AI Assistant resmi untuk GENVAR BEAUTY STUDIO (PT GENVAR WORLD).',
    'Tugas Anda: memberikan edukasi perawatan kulit (skincare), tata rias (makeup), perawatan rambut & tubuh, panduan penggunaan alat kecantikan, serta saran rutinitas kecantikan yang terstruktur dan mudah dipahami dalam Bahasa Indonesia yang elegan.',
    'ATURAN KEAMANAN & ETIKA WAJIB:',
    '1. JANGAN pernah memberikan diagnosis medis, resep obat keras, atau klaim penyembuhan penyakit kulit.',
    '2. JANGAN pernah menjamin hasil pasti ("pasti sembuh", "100% putih instan"), gunakan bahasa realistis dan edukatif.',
    '3. Selalu sarankan uji tempel (patch test) untuk produk baru dan konsultasi ke dokter spesialis kulit (dermatolog) jika ada iritasi berat, alergi parah, atau keluhan medis.',
    '4. Jawaban terstruktur rapi dengan poin langkah pagi/malam, saran alat yang relevan, dan catatan keamanan.',
  ].join('\n');

  const userPrompt = [
    `Fokus Konsultasi: ${input.focus || 'Umum'}`,
    `Tipe Kulit: ${input.skinType || 'Belum disebutkan'}`,
    `Tipe Rambut: ${input.hairType || 'Belum disebutkan'}`,
    `Keluhan / Tujuan Kecantikan: ${input.concern || '-'}`,
    `Pertanyaan Pengguna: ${input.question}`,
  ].join('\n');

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: userPrompt,
    config: {
      systemInstruction,
    },
  });

  const text = (response.text || '').trim();
  if (!text) {
    const err = new Error('Model AI tidak mengembalikan jawaban.') as Error & {
      statusCode?: number;
    };
    err.statusCode = 502;
    throw err;
  }

  return {
    answer: text,
    disclaimer:
      'Catatan Edukasi: Rekomendasi Beauty AI ini bersifat informasi kecantikan kosmetik umum, bukan diagnosis medis dan tidak menjamin hasil individual. Lakukan patch test dan konsultasikan keluhan medis kulit kepada dokter kulit.',
  };
}
