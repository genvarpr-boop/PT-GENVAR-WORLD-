import fs from 'fs';
import path from 'path';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  gfwAccountsAndLedger,
  gfwBanksAndPartners,
  gfwCountries,
  gfwEducationModules,
  gfwInvestments,
  gfwNews,
  gfwSettings,
  megaModuleConfigs,
} from '../db/schema.ts';
import type { GfwFxRatesPayload } from '../types/ecosystem.ts';

let gfwBootstrapPromise: Promise<void> | null = null;

export const GFW_HERO_BANNER =
  '/src/assets/images/gfw_hero_global_finance_1795784482237.jpg';
export const GFW_STUDIO_BANNER =
  '/src/assets/images/gfw_media_studio_banner_1795784482342.jpg';

const FALLBACK_FX_RATES_FROM_USD: Record<string, number> = {
  USD: 1,
  IDR: 15850,
  EUR: 0.92,
  GBP: 0.79,
  JPY: 151.5,
  CNY: 7.23,
  SGD: 1.34,
  MYR: 4.46,
  SAR: 3.75,
  AED: 3.6725,
  AUD: 1.53,
  KRW: 1385,
  CHF: 0.88,
  INR: 84.4,
};

let fxRatesCache: {
  fetchedAt: number;
  payload: GfwFxRatesPayload;
} | null = null;

let fxHistoryCache = new Map<string, { fetchedAt: number; series: Array<{ date: string; rate: number }> }>();

export function containsSensitiveCredentialPatterns(text: string): boolean {
  if (!text) return false;
  const raw = text.trim();
  if (/(password|kata\s*sandi|kode\s*otp|pin\s*atm|cvv|cvc|seed\s*phrase|private\s*key)/i.test(raw)) {
    return true;
  }
  // Detect 13-19 consecutive digits (raw payment card numbers)
  const compactDigits = raw.replace(/[\s-]/g, '');
  if (/\b\d{13,19}\b/.test(compactDigits)) {
    return true;
  }
  return false;
}

export function isValidGfwUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (/^(javascript|vbscript|data):/i.test(trimmed)) return false;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function generateGfwCode(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 7).toUpperCase();
  return `${prefix}-${Date.now().toString().slice(-6)}-${rand}`;
}

export async function fetchLiveFxRates(
  historyPair = 'USD_IDR'
): Promise<GfwFxRatesPayload> {
  const now = Date.now();
  let basePayload: GfwFxRatesPayload | null = null;

  if (fxRatesCache && now - fxRatesCache.fetchedAt < 15 * 60 * 1000) {
    basePayload = { ...fxRatesCache.payload, cached: true };
  } else {
    try {
      const resp = await fetch(
        'https://api.frankfurter.app/latest?from=USD&to=IDR,EUR,GBP,JPY,CNY,SGD,MYR,AUD,KRW,CHF,INR',
        { signal: AbortSignal.timeout(5500) }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          base: string;
          date: string;
          rates: Record<string, number>;
        };
        const rates: Record<string, number> = {
          USD: 1,
          ...(data.rates || {}),
          // Official USD pegs for GCC currencies not directly published by ECB
          SAR: 3.75,
          AED: 3.6725,
        };
        basePayload = {
          base: 'USD',
          date: data.date || new Date().toISOString().slice(0, 10),
          rates,
          source: 'Frankfurter / European Central Bank (ECB) + Official USD Peg (SAR/AED)',
          isLive: true,
          cached: false,
          fetchedAtIso: new Date(now).toISOString(),
        };
        fxRatesCache = { fetchedAt: now, payload: basePayload };
      }
    } catch {
      // Fall through to fallback
    }
  }

  if (!basePayload) {
    basePayload = {
      base: 'USD',
      date: new Date().toISOString().slice(0, 10),
      rates: fxRatesCache?.payload.rates || { ...FALLBACK_FX_RATES_FROM_USD },
      source: 'Referensi Fallback (API Kurs ECB sementara tidak terjangkau)',
      isLive: false,
      cached: false,
      fetchedAtIso: new Date(now).toISOString(),
    };
  }

  const [fromCurRaw, toCurRaw] = historyPair.split('_');
  const fromCur = /^[A-Z]{3}$/.test(fromCurRaw || '') ? fromCurRaw : 'USD';
  const toCur = /^[A-Z]{3}$/.test(toCurRaw || '') ? toCurRaw : 'IDR';
  const cacheKey = `${fromCur}_${toCur}`;
  const cachedHist = fxHistoryCache.get(cacheKey);
  if (cachedHist && now - cachedHist.fetchedAt < 30 * 60 * 1000) {
    return { ...basePayload, history: cachedHist.series };
  }

  let history: Array<{ date: string; rate: number }> = [];
  try {
    const endDate = new Date();
    const startDate = new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);
    const startStr = startDate.toISOString().slice(0, 10);
    const endStr = endDate.toISOString().slice(0, 10);
    if (fromCur !== toCur && !['SAR', 'AED'].includes(fromCur) && !['SAR', 'AED'].includes(toCur)) {
      const hResp = await fetch(
        `https://api.frankfurter.app/${startStr}..${endStr}?from=${fromCur}&to=${toCur}`,
        { signal: AbortSignal.timeout(4500) }
      );
      if (hResp.ok) {
        const hJson = (await hResp.json()) as {
          rates?: Record<string, Record<string, number>>;
        };
        const entries = Object.entries(hJson.rates || {}).sort((a, b) => a[0].localeCompare(b[0]));
        history = entries
          .map(([d, obj]) => ({ date: d, rate: Number(obj[toCur] || 0) }))
          .filter((pt) => pt.rate > 0);
      }
    }
  } catch {
    // Graceful empty or computed point
  }

  if (history.length === 0) {
    const baseRate =
      (basePayload.rates[toCur] || 1) / (basePayload.rates[fromCur] || 1);
    history = [{ date: basePayload.date, rate: Number(baseRate.toFixed(4)) }];
  }
  fxHistoryCache.set(cacheKey, { fetchedAt: now, series: history });
  return { ...basePayload, history };
}

export async function computeUserLedgerSummary(userId: number) {
  const rows = await db
    .select()
    .from(gfwAccountsAndLedger)
    .where(eq(gfwAccountsAndLedger.userId, userId));

  let totalIncomeIdr = 0;
  let totalExpenseIdr = 0;
  let pendingGatewayCount = 0;
  let simulationCount = 0;
  let verifiedSettledCount = 0;

  for (const r of rows) {
    if (r.status === 'pending_gateway') pendingGatewayCount += 1;
    if (r.status === 'simulation') simulationCount += 1;
    if (r.status === 'verified_settled') verifiedSettledCount += 1;

    // Only real recorded/settled ledger entries count toward user cashbook balance;
    // unverified gateway intents or simulations never artificially inflate cash balance.
    if (r.status === 'recorded' || r.status === 'verified_settled') {
      if (r.entryKind === 'income' || r.entryKind === 'account_open') {
        totalIncomeIdr += Number(r.amountIdrEquiv || 0);
      } else if (r.entryKind === 'expense') {
        totalExpenseIdr += Number(r.amountIdrEquiv || 0);
      }
    }
  }

  return {
    balanceIdr: Math.max(0, Number((totalIncomeIdr - totalExpenseIdr).toFixed(2))),
    totalIncomeIdr: Number(totalIncomeIdr.toFixed(2)),
    totalExpenseIdr: Number(totalExpenseIdr.toFixed(2)),
    pendingGatewayCount,
    simulationCount,
    verifiedSettledCount,
  };
}

async function runGfwMigrationIfNeeded(): Promise<void> {
  try {
    const check = await pool.query(`SELECT to_regclass('public.gfw_settings') AS t`);
    if (check.rows[0]?.t) return;
  } catch {
    // Proceed to migration check
  }

  const sqlPath = path.resolve(
    process.cwd(),
    'supabase/migrations/20261127_023_genvar_finance_world.sql'
  );
  if (!fs.existsSync(sqlPath)) return;

  const ddl = fs.readFileSync(sqlPath, 'utf8');
  const adminUser = process.env.SQL_ADMIN_USER;
  const adminPassword = process.env.SQL_ADMIN_PASSWORD;
  const sqlHost = process.env.SQL_HOST;
  const sqlDbName = process.env.SQL_DB_NAME;

  if (adminUser && adminPassword && sqlHost && sqlDbName) {
    const isUnixSocket = sqlHost.trim().startsWith('/');
    const sslEnabled =
      !isUnixSocket &&
      (/supabase\.(co|com)/i.test(sqlHost) || process.env.SQL_SSL === 'true');
    const adminPool = new Pool({
      host: sqlHost,
      port: Number(process.env.SQL_PORT) || 5432,
      user: adminUser,
      password: adminPassword,
      database: sqlDbName,
      ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
      max: 2,
      connectionTimeoutMillis: 15000,
    });
    try {
      await adminPool.query(ddl);
    } finally {
      await adminPool.end().catch(() => {});
    }
  } else {
    await pool.query(ddl);
  }
}

export async function ensureFinanceWorldBootstrap(): Promise<void> {
  if (gfwBootstrapPromise) return gfwBootstrapPromise;

  gfwBootstrapPromise = (async () => {
    try {
      await runGfwMigrationIfNeeded();

      await db
        .insert(gfwSettings)
        .values({
          moduleKey: 'genvar_finance_world',
          brandName: 'GENVAR FINANCE WORLD (GFW)',
          poweredBy: 'PT GENVAR WORLD',
          tagline: 'ONE WORLD. ONE FINANCE. ONE FUTURE.',
          defaultCurrency: 'IDR',
          defaultLanguage: 'id',
        })
        .onConflictDoNothing({ target: gfwSettings.moduleKey });

      const countriesSeed = [
        {
          countryCode: 'ID',
          countryName: 'Indonesia',
          flagEmoji: '🇮🇩',
          regionGroup: 'Asia Tenggara',
          currencyCode: 'IDR',
          currencyName: 'Rupiah Indonesia',
          currencySymbol: 'Rp',
          centralBankName: 'Bank Indonesia (BI)',
          centralBankUrl: 'https://www.bi.go.id',
          bankingSystem: 'Sistem Perbankan Ganda (Konvensional & Syariah) di bawah pengawasan OJK & BI serta penjaminan LPS.',
          paymentSystemsJson: ['QRIS', 'BI-FAST', 'SKNBI', 'RTGS', 'GPN'],
          stockExchange: 'Bursa Efek Indonesia (IDX / BEI)',
          marketIndex: 'IHSG (IDX Composite)',
          regulationsSummary: 'Regulasi jasa keuangan oleh OJK (UU P2SK No. 4/2023), sistem pembayaran oleh Bank Indonesia, serta pelindungan data oleh UU PDP.',
          taxSummary: 'PPh Badan standar 22%, PPN umum 11–12%, PPh Final UMKM 0,5% sesuai ketentuan DJP.',
          economicOverview: 'Ekonomi terbesar di Asia Tenggara dengan transformasi pembayaran digital QRIS & BI-FAST yang sangat masif.',
          tradeHubSummary: 'Pusat logistik dan perdagangan komoditas, manufaktur, serta ekonomi digital ASEAN.',
          officialServicesJson: [
            { name: 'Bank Indonesia', url: 'https://www.bi.go.id', kind: 'Central Bank' },
            { name: 'Otoritas Jasa Keuangan (OJK)', url: 'https://www.ojk.go.id', kind: 'Regulator' },
            { name: 'Bursa Efek Indonesia (IDX)', url: 'https://www.idx.co.id', kind: 'Exchange' },
            { name: 'Direktorat Jenderal Pajak', url: 'https://www.pajak.go.id', kind: 'Tax Authority' },
          ],
          lat: -6.2088,
          lng: 106.8456,
          sortOrder: 1,
        },
        {
          countryCode: 'US',
          countryName: 'Amerika Serikat',
          flagEmoji: '🇺🇸',
          regionGroup: 'Amerika Utara',
          currencyCode: 'USD',
          currencyName: 'US Dollar',
          currencySymbol: '$',
          centralBankName: 'Federal Reserve (The Fed)',
          centralBankUrl: 'https://www.federalreserve.gov',
          bankingSystem: 'Sistem perbankan nasional dan negara bagian dengan penjaminan FDIC serta pengawasan SEC & OCC.',
          paymentSystemsJson: ['FedNow', 'Fedwire', 'ACH', 'SWIFT', 'Cards'],
          stockExchange: 'NYSE & NASDAQ',
          marketIndex: 'S&P 500 · Dow Jones · NASDAQ 100',
          regulationsSummary: 'Diawasi Federal Reserve, SEC (pasar modal), CFTC, dan FinCEN (AML/KYC).',
          taxSummary: 'Federal Corporate Tax 21% ditambah pajak negara bagian bervariasi.',
          economicOverview: 'Mata uang cadangan utama dunia (USD) dengan pasar modal terbesar secara global.',
          tradeHubSummary: 'Pusat keuangan New York (Wall Street) & inovasi teknologi Silicon Valley.',
          officialServicesJson: [
            { name: 'Federal Reserve', url: 'https://www.federalreserve.gov', kind: 'Central Bank' },
            { name: 'U.S. SEC', url: 'https://www.sec.gov', kind: 'Regulator' },
          ],
          lat: 40.7128,
          lng: -74.006,
          sortOrder: 2,
        },
        {
          countryCode: 'DE',
          countryName: 'Jerman & Zona Euro',
          flagEmoji: '🇪🇺',
          regionGroup: 'Eropa',
          currencyCode: 'EUR',
          currencyName: 'Euro',
          currencySymbol: '€',
          centralBankName: 'European Central Bank (ECB) & Bundesbank',
          centralBankUrl: 'https://www.ecb.europa.eu',
          bankingSystem: 'Perbankan Zona Euro terintegrasi dengan pengawasan BaFin dan Single Supervisory Mechanism ECB.',
          paymentSystemsJson: ['SEPA', 'SEPA Instant', 'TARGET2', 'SWIFT'],
          stockExchange: 'Deutsche Börse (Frankfurt)',
          marketIndex: 'DAX 40 · EURO STOXX 50',
          regulationsSummary: 'Regulasi perbankan & pembayaran Uni Eropa (PSD2, MiCA, GDPR).',
          taxSummary: 'Corporate tax efektif ~29–30% (kombinasi federal & trade tax) dan VAT standar 19%.',
          economicOverview: 'Jangkar industri manufaktur dan ekspor utama Zona Euro.',
          tradeHubSummary: 'Pusat perbankan Frankfurt dan ekosistem perdagangan Uni Eropa.',
          officialServicesJson: [
            { name: 'European Central Bank', url: 'https://www.ecb.europa.eu', kind: 'Central Bank' },
            { name: 'BaFin Germany', url: 'https://www.bafin.de', kind: 'Regulator' },
          ],
          lat: 50.1109,
          lng: 8.6821,
          sortOrder: 3,
        },
        {
          countryCode: 'GB',
          countryName: 'Inggris (United Kingdom)',
          flagEmoji: '🇬🇧',
          regionGroup: 'Eropa',
          currencyCode: 'GBP',
          currencyName: 'Pound Sterling',
          currencySymbol: '£',
          centralBankName: 'Bank of England (BoE)',
          centralBankUrl: 'https://www.bankofengland.co.uk',
          bankingSystem: 'Perbankan global London dengan pengawasan Prudential Regulation Authority (PRA) dan FCA.',
          paymentSystemsJson: ['Faster Payments', 'CHAPS', 'BACS', 'Open Banking UK'],
          stockExchange: 'London Stock Exchange (LSE)',
          marketIndex: 'FTSE 100',
          regulationsSummary: 'Financial Conduct Authority (FCA) & Bank of England sebagai pengawas pasar dan lembaga keuangan.',
          taxSummary: 'UK Corporation Tax 19–25% dan VAT standar 20%.',
          economicOverview: 'Salah satu pusat perdagangan valuta asing (FX) dan perbankan internasional terbesar di dunia.',
          tradeHubSummary: 'London City financial hub, asuransi global, dan fintech Open Banking.',
          officialServicesJson: [
            { name: 'Bank of England', url: 'https://www.bankofengland.co.uk', kind: 'Central Bank' },
            { name: 'UK FCA', url: 'https://www.fca.org.uk', kind: 'Regulator' },
          ],
          lat: 51.5074,
          lng: -0.1278,
          sortOrder: 4,
        },
        {
          countryCode: 'JP',
          countryName: 'Jepang',
          flagEmoji: '🇯🇵',
          regionGroup: 'Asia Timur',
          currencyCode: 'JPY',
          currencyName: 'Japanese Yen',
          currencySymbol: '¥',
          centralBankName: 'Bank of Japan (BoJ)',
          centralBankUrl: 'https://www.boj.or.jp',
          bankingSystem: 'Megabank & bank regional di bawah pengawasan Financial Services Agency (JFSA).',
          paymentSystemsJson: ['Zengin System', 'BOJ-NET', 'JPQR', 'SWIFT'],
          stockExchange: 'Tokyo Stock Exchange (JPX)',
          marketIndex: 'Nikkei 225 · TOPIX',
          regulationsSummary: 'Diatur oleh FSA Japan dan Payment Services Act.',
          taxSummary: 'Corporate tax efektif ~30%, Consumption Tax 10%.',
          economicOverview: 'Ekonomi industri maju berbasis manufaktur presisi, teknologi, dan investasi global.',
          tradeHubSummary: 'Tokyo financial center & perdagangan maritim Asia Pasifik.',
          officialServicesJson: [
            { name: 'Bank of Japan', url: 'https://www.boj.or.jp', kind: 'Central Bank' },
          ],
          lat: 35.6762,
          lng: 139.6503,
          sortOrder: 5,
        },
        {
          countryCode: 'CN',
          countryName: 'Tiongkok (China)',
          flagEmoji: '🇨🇳',
          regionGroup: 'Asia Timur',
          currencyCode: 'CNY',
          currencyName: 'Chinese Yuan (Renminbi)',
          currencySymbol: '¥',
          centralBankName: "People's Bank of China (PBoC)",
          centralBankUrl: 'http://www.pbc.gov.cn',
          bankingSystem: 'Bank komersial besar & bank pembangunan di bawah NFRA dan PBoC.',
          paymentSystemsJson: ['CIPS', 'CNAPS', 'UnionPay', 'e-CNY'],
          stockExchange: 'Shanghai & Shenzhen Stock Exchange',
          marketIndex: 'SSE Composite · CSI 300',
          regulationsSummary: 'Pengawasan oleh PBoC, NFRA, dan CSRC untuk pasar modal.',
          taxSummary: 'Corporate Income Tax standar 25% (15% untuk sektor teknologi tinggi memenuhi syarat).',
          economicOverview: 'Pusat manufaktur dan ekspor barang global dengan adopsi pembayaran seluler luas.',
          tradeHubSummary: 'Shanghai, Shenzhen, dan koridor perdagangan manufaktur internasional.',
          officialServicesJson: [
            { name: "People's Bank of China", url: 'http://www.pbc.gov.cn', kind: 'Central Bank' },
          ],
          lat: 31.2304,
          lng: 121.4737,
          sortOrder: 6,
        },
        {
          countryCode: 'SG',
          countryName: 'Singapura',
          flagEmoji: '🇸🇬',
          regionGroup: 'Asia Tenggara',
          currencyCode: 'SGD',
          currencyName: 'Singapore Dollar',
          currencySymbol: 'S$',
          centralBankName: 'Monetary Authority of Singapore (MAS)',
          centralBankUrl: 'https://www.mas.gov.sg',
          bankingSystem: 'Pusat manajemen kekayaan, bank regional ASEAN, dan perbankan digital berlisensi MAS.',
          paymentSystemsJson: ['PayNow', 'FAST', 'MEPS+', 'QRIS-PayNow Cross-border'],
          stockExchange: 'Singapore Exchange (SGX)',
          marketIndex: 'Straits Times Index (STI)',
          regulationsSummary: 'Otoritas tunggal terintegrasi MAS dengan standar kepatuhan AML/CFT ketat.',
          taxSummary: 'Corporate Income Tax 17%, GST 9%.',
          economicOverview: 'Gerbang keuangan, treasury korporasi, dan perdagangan maritim utama Asia Tenggara.',
          tradeHubSummary: 'Marina Bay Financial Centre & konektivitas pembayaran lintas negara ASEAN.',
          officialServicesJson: [
            { name: 'Monetary Authority of Singapore', url: 'https://www.mas.gov.sg', kind: 'Central Bank & Regulator' },
          ],
          lat: 1.3521,
          lng: 103.8198,
          sortOrder: 7,
        },
        {
          countryCode: 'MY',
          countryName: 'Malaysia',
          flagEmoji: '🇲🇾',
          regionGroup: 'Asia Tenggara',
          currencyCode: 'MYR',
          currencyName: 'Ringgit Malaysia',
          currencySymbol: 'RM',
          centralBankName: 'Bank Negara Malaysia (BNM)',
          centralBankUrl: 'https://www.bnm.gov.my',
          bankingSystem: 'Sistem perbankan konvensional dan keuangan syariah terkemuka di dunia.',
          paymentSystemsJson: ['DuitNow', 'RENTAS', 'FPX', 'QRIS-DuitNow'],
          stockExchange: 'Bursa Malaysia',
          marketIndex: 'FTSE Bursa Malaysia KLCI',
          regulationsSummary: 'Financial Services Act & Islamic Financial Services Act di bawah BNM.',
          taxSummary: 'Corporate tax standar 24%, skema bertingkat untuk UMKM.',
          economicOverview: 'Pusat keuangan Islam global, semikonduktor, dan perdagangan ASEAN.',
          tradeHubSummary: 'Kuala Lumpur International Financial District & integrasi QR lintas negara.',
          officialServicesJson: [
            { name: 'Bank Negara Malaysia', url: 'https://www.bnm.gov.my', kind: 'Central Bank' },
          ],
          lat: 3.139,
          lng: 101.6869,
          sortOrder: 8,
        },
        {
          countryCode: 'SA',
          countryName: 'Arab Saudi',
          flagEmoji: '🇸🇦',
          regionGroup: 'Timur Tengah',
          currencyCode: 'SAR',
          currencyName: 'Saudi Riyal',
          currencySymbol: '﷼',
          centralBankName: 'Saudi Central Bank (SAMA)',
          centralBankUrl: 'https://www.sama.gov.sa',
          bankingSystem: 'Sistem perbankan modern berbasis syariah & komersial dengan patok kurs SAR-USD stabil.',
          paymentSystemsJson: ['SARIE', 'mada', 'SADAD', 'Buna'],
          stockExchange: 'Saudi Exchange (Tadawul)',
          marketIndex: 'Tadawul All Share Index (TASI)',
          regulationsSummary: 'Diawasi Saudi Central Bank (SAMA) dan Capital Market Authority (CMA).',
          taxSummary: 'Zakat / pajak penghasilan badan asing 20%, PPN (VAT) 15%.',
          economicOverview: 'Pusat transformasi Vision 2030, energi global, dan infrastruktur keuangan syariah.',
          tradeHubSummary: 'Riyadh KAFD & perdagangan energi/logistik Laut Merah.',
          officialServicesJson: [
            { name: 'Saudi Central Bank (SAMA)', url: 'https://www.sama.gov.sa', kind: 'Central Bank' },
          ],
          lat: 24.7136,
          lng: 46.6753,
          sortOrder: 9,
        },
        {
          countryCode: 'AU',
          countryName: 'Australia',
          flagEmoji: '🇦🇺',
          regionGroup: 'Oseania',
          currencyCode: 'AUD',
          currencyName: 'Australian Dollar',
          currencySymbol: 'A$',
          centralBankName: 'Reserve Bank of Australia (RBA)',
          centralBankUrl: 'https://www.rba.gov.au',
          bankingSystem: 'Empat bank utama nasional di bawah APRA dan ASIC.',
          paymentSystemsJson: ['NPP / PayID', 'BPAY', 'RITS'],
          stockExchange: 'Australian Securities Exchange (ASX)',
          marketIndex: 'S&P/ASX 200',
          regulationsSummary: 'APRA (kehati-hatian bank) dan ASIC (pasar dan perlindungan konsumen).',
          taxSummary: 'Corporate tax 25–30%, GST 10%.',
          economicOverview: 'Ekonomi berbasis komoditas mineral, pertanian, jasa pendidikan, dan dana pensiun besar.',
          tradeHubSummary: 'Sydney & Melbourne financial corridor di Pasifik Selatan.',
          officialServicesJson: [
            { name: 'Reserve Bank of Australia', url: 'https://www.rba.gov.au', kind: 'Central Bank' },
          ],
          lat: -33.8688,
          lng: 151.2093,
          sortOrder: 10,
        },
        {
          countryCode: 'KR',
          countryName: 'Korea Selatan',
          flagEmoji: '🇰🇷',
          regionGroup: 'Asia Timur',
          currencyCode: 'KRW',
          currencyName: 'South Korean Won',
          currencySymbol: '₩',
          centralBankName: 'Bank of Korea (BOK)',
          centralBankUrl: 'https://www.bok.or.kr',
          bankingSystem: 'Perbankan digital dan komersial maju di bawah FSS & FSC.',
          paymentSystemsJson: ['BOK-Wire+', 'KFTC Open Banking', 'ZeroPay'],
          stockExchange: 'Korea Exchange (KRX)',
          marketIndex: 'KOSPI · KOSDAQ',
          regulationsSummary: 'Financial Services Commission (FSC) dan Financial Supervisory Service (FSS).',
          taxSummary: 'Corporate tax progresif 9%–24%, VAT 10%.',
          economicOverview: 'Pemimpin global teknologi semikonduktor, otomotif, dan fintech konsumen.',
          tradeHubSummary: 'Seoul Yeouido financial district & pelabuhan Busan.',
          officialServicesJson: [
            { name: 'Bank of Korea', url: 'https://www.bok.or.kr', kind: 'Central Bank' },
          ],
          lat: 37.5665,
          lng: 126.978,
          sortOrder: 11,
        },
        {
          countryCode: 'CH',
          countryName: 'Swiss',
          flagEmoji: '🇨🇭',
          regionGroup: 'Eropa',
          currencyCode: 'CHF',
          currencyName: 'Swiss Franc',
          currencySymbol: 'CHF',
          centralBankName: 'Swiss National Bank (SNB)',
          centralBankUrl: 'https://www.snb.ch',
          bankingSystem: 'Pusat manajemen aset lintas negara dan stabilitas mata uang CHF di bawah FINMA.',
          paymentSystemsJson: ['SIC', 'TWINT', 'SWIFT'],
          stockExchange: 'SIX Swiss Exchange',
          marketIndex: 'SMI (Swiss Market Index)',
          regulationsSummary: 'Diawasi FINMA dan aturan ketat anti-pencucian uang internasional.',
          taxSummary: 'Tarif pajak badan gabungan federal & kanton efektif ~12–21%.',
          economicOverview: 'Yurisdiksi stabil dengan industri farmasi, teknik presisi, dan perbankan institusional.',
          tradeHubSummary: 'Zurich, Geneva, dan Basel (markas BIS).',
          officialServicesJson: [
            { name: 'Swiss National Bank', url: 'https://www.snb.ch', kind: 'Central Bank' },
          ],
          lat: 47.3769,
          lng: 8.5417,
          sortOrder: 12,
        },
        {
          countryCode: 'AE',
          countryName: 'Uni Emirat Arab',
          flagEmoji: '🇦🇪',
          regionGroup: 'Timur Tengah',
          currencyCode: 'AED',
          currencyName: 'UAE Dirham',
          currencySymbol: 'د.إ',
          centralBankName: 'Central Bank of the UAE (CBUAE)',
          centralBankUrl: 'https://www.centralbank.ae',
          bankingSystem: 'Perbankan domestik & zona bebas finansial internasional (DIFC / ADGM).',
          paymentSystemsJson: ['Aani', 'UAEFTS', 'Buna'],
          stockExchange: 'DFM & ADX',
          marketIndex: 'DFMGI · FTSE ADX',
          regulationsSummary: 'CBUAE, DFSA (Dubai), dan FSRA (Abu Dhabi).',
          taxSummary: 'Federal Corporate Tax 9% di atas ambang AED 375.000, VAT 5%.',
          economicOverview: 'Penghubung dagang & keuangan antara Asia, Timur Tengah, Eropa, dan Afrika.',
          tradeHubSummary: 'Dubai International Financial Centre (DIFC) & Abu Dhabi Global Market.',
          officialServicesJson: [
            { name: 'Central Bank of UAE', url: 'https://www.centralbank.ae', kind: 'Central Bank' },
          ],
          lat: 25.2048,
          lng: 55.2708,
          sortOrder: 13,
        },
        {
          countryCode: 'IN',
          countryName: 'India',
          flagEmoji: '🇮🇳',
          regionGroup: 'Asia Selatan',
          currencyCode: 'INR',
          currencyName: 'Indian Rupee',
          currencySymbol: '₹',
          centralBankName: 'Reserve Bank of India (RBI)',
          centralBankUrl: 'https://www.rbi.org.in',
          bankingSystem: 'Bank sektor publik, swasta, dan infrastruktur pembayaran publik UPI.',
          paymentSystemsJson: ['UPI', 'IMPS', 'NEFT', 'RTGS'],
          stockExchange: 'NSE & BSE India',
          marketIndex: 'NIFTY 50 · SENSEX',
          regulationsSummary: 'RBI (perbankan & pembayaran) dan SEBI (pasar modal).',
          taxSummary: 'Corporate tax domestik 22%–25%, sistem GST terintegrasi.',
          economicOverview: 'Pertumbuhan ekonomi cepat dengan volume transaksi real-time UPI tertinggi di dunia.',
          tradeHubSummary: 'Mumbai BKC, GIFT City, dan pusat layanan teknologi global Bengaluru.',
          officialServicesJson: [
            { name: 'Reserve Bank of India', url: 'https://www.rbi.org.in', kind: 'Central Bank' },
          ],
          lat: 19.076,
          lng: 72.8777,
          sortOrder: 14,
        },
      ];

      for (const c of countriesSeed) {
        await db
          .insert(gfwCountries)
          .values(c)
          .onConflictDoNothing({ target: gfwCountries.countryCode });
      }

      const banksSeed = [
        {
          slug: 'bank-mandiri-id',
          name: 'PT Bank Mandiri (Persero) Tbk',
          partnerType: 'bank',
          countryCode: 'ID',
          regulatorName: 'OJK, Bank Indonesia & LPS',
          licenseStatus: 'Bank Umum BUMN Berizin Resmi',
          officialUrl: 'https://www.bankmandiri.co.id',
          servicesJson: ['Personal Banking', 'Corporate Banking', 'BI-FAST', 'Trade Finance'],
          savingsRateInfo: 'Referensi tabungan & deposito mengikuti ketentuan suku bunga penjaminan LPS.',
          feeSummary: 'Transfer BI-FAST standar Rp 2.500 (mengikuti kebijakan bank).',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
        {
          slug: 'bank-bca-id',
          name: 'PT Bank Central Asia Tbk (BCA)',
          partnerType: 'bank',
          countryCode: 'ID',
          regulatorName: 'OJK, Bank Indonesia & LPS',
          licenseStatus: 'Bank Umum Swasta Berizin Resmi',
          officialUrl: 'https://www.bca.co.id',
          servicesJson: ['Personal Banking', 'Business Banking', 'QRIS', 'Virtual Account'],
          savingsRateInfo: 'Mengikuti struktur suku bunga simpanan resmi bank & batas penjaminan LPS.',
          feeSummary: 'BI-FAST & manajemen kas bisnis terintegrasi.',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
        {
          slug: 'bank-bri-id',
          name: 'PT Bank Rakyat Indonesia (Persero) Tbk (BRI)',
          partnerType: 'bank',
          countryCode: 'ID',
          regulatorName: 'OJK, Bank Indonesia & LPS',
          licenseStatus: 'Bank Umum BUMN Berizin Resmi',
          officialUrl: 'https://www.bri.co.id',
          servicesJson: ['UMKM & Mikro', 'Personal Banking', 'International Remittance', 'QRIS'],
          savingsRateInfo: 'Mendukung pembiayaan produktif UMKM dan tabungan nasional.',
          feeSummary: 'Jaringan luas hingga pelosok Indonesia.',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
        {
          slug: 'bank-bni-id',
          name: 'PT Bank Negara Indonesia (Persero) Tbk (BNI)',
          partnerType: 'bank',
          countryCode: 'ID',
          regulatorName: 'OJK, Bank Indonesia & LPS',
          licenseStatus: 'Bank Umum BUMN Berizin Resmi',
          officialUrl: 'https://www.bni.co.id',
          servicesJson: ['International Banking', 'Corporate Treasury', 'Trade Export-Import', 'Digital Banking'],
          savingsRateInfo: 'Layanan devisa dan cabang internasional untuk perdagangan luar negeri.',
          feeSummary: 'Mendukung SWIFT, LC Ekspor-Impor, dan BI-FAST.',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
        {
          slug: 'bank-bsi-id',
          name: 'PT Bank Syariah Indonesia Tbk (BSI)',
          partnerType: 'bank',
          countryCode: 'ID',
          regulatorName: 'OJK, Bank Indonesia, DSN-MUI & LPS',
          licenseStatus: 'Bank Umum Syariah Berizin Resmi',
          officialUrl: 'https://www.bankbsi.co.id',
          servicesJson: ['Perbankan Syariah', 'Tabungan Haji', 'Pembiayaan Emas & Bisnis', 'QRIS'],
          savingsRateInfo: 'Menggunakan akad Wadiah & Mudharabah sesuai fatwa DSN-MUI.',
          feeSummary: 'Bebas riba sesuai prinsip syariah dan diawasi OJK.',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
        {
          slug: 'bank-jago-digital-id',
          name: 'Bank Digital Berizin OJK (Referensi Digital Banking)',
          partnerType: 'digital_bank',
          countryCode: 'ID',
          regulatorName: 'OJK & LPS',
          licenseStatus: 'Bank Digital Berizin Resmi',
          officialUrl: 'https://www.ojk.go.id',
          servicesJson: ['Digital Banking', 'Multi-Pocket Budgeting', 'QRIS', 'API Partner'],
          savingsRateInfo: 'Pembukaan rekening digital wajib KYC resmi di aplikasi bank mitra.',
          feeSummary: 'Transparan sesuai tarif resmi bank mitra.',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
        {
          slug: 'dbs-singapore-sg',
          name: 'DBS Bank Ltd (Singapore)',
          partnerType: 'bank',
          countryCode: 'SG',
          regulatorName: 'Monetary Authority of Singapore (MAS)',
          licenseStatus: 'Licensed Full Bank (MAS)',
          officialUrl: 'https://www.dbs.com',
          servicesJson: ['International Banking', 'Corporate Cash Management', 'PayNow', 'FX Treasury'],
          savingsRateInfo: 'Regulated under MAS Singapore banking framework.',
          feeSummary: 'Cross-border remittance and corporate treasury rates.',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
        {
          slug: 'hsbc-global-gb',
          name: 'HSBC Holdings (Global Commercial Banking)',
          partnerType: 'bank',
          countryCode: 'GB',
          regulatorName: 'PRA & FCA (UK) / Local Regulators',
          licenseStatus: 'Global Systemically Important Bank',
          officialUrl: 'https://www.hsbc.com',
          servicesJson: ['International Transfer', 'Global Trade Finance', 'Multi-Currency Accounts'],
          savingsRateInfo: 'Multi-jurisdiction institutional and commercial services.',
          feeSummary: 'SWIFT & corridor FX rates apply per jurisdiction.',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
        {
          slug: 'gateway-qris-pg-partner',
          name: 'Mitra Payment Gateway Resmi (Midtrans / Xendit / Stripe Adapter)',
          partnerType: 'payment_gateway',
          countryCode: 'ID',
          regulatorName: 'Bank Indonesia (PJP) / Regulator Lokal',
          licenseStatus: 'Integrasi Memerlukan Kredensial Server Resmi',
          officialUrl: 'https://www.bi.go.id',
          servicesJson: ['QR Payment', 'Virtual Account', 'Online Checkout', 'Webhook Settlement'],
          savingsRateInfo: 'Tanpa API key gateway aktif, status transaksi berlabel Menunggu Konfirmasi Gateway.',
          feeSummary: 'Mengikuti skema MDR resmi penyedia berizin.',
          isOfficial: true,
          verificationStatus: 'verified_directory',
        },
      ];

      for (const b of banksSeed) {
        await db
          .insert(gfwBanksAndPartners)
          .values(b)
          .onConflictDoNothing({ target: gfwBanksAndPartners.slug });
      }

      const investSeed = [
        {
          symbol: 'IHSG-IDX',
          name: 'Indeks Harga Saham Gabungan (IHSG / IDX Composite)',
          assetClass: 'world_index',
          countryCode: 'ID',
          exchangeName: 'Bursa Efek Indonesia (IDX)',
          currency: 'IDR',
          referencePrice: 7240,
          dailyChangePct: 0.42,
          riskLevel: 'Menengah–Tinggi',
          description: 'Indeks acuan pasar saham Indonesia yang mencerminkan pergerakan perusahaan tercatat di BEI.',
          chartSeriesJson: [7080, 7115, 7090, 7145, 7180, 7165, 7210, 7240],
        },
        {
          symbol: 'BBCA-IDX',
          name: 'PT Bank Central Asia Tbk (Perusahaan Terbuka)',
          assetClass: 'stock',
          countryCode: 'ID',
          exchangeName: 'IDX',
          currency: 'IDR',
          referencePrice: 9850,
          dailyChangePct: 0.51,
          riskLevel: 'Menengah–Tinggi',
          description: 'Contoh informasi emiten perbankan publik tercatat di BEI untuk edukasi analisis fundamental.',
          chartSeriesJson: [9600, 9650, 9700, 9625, 9750, 9800, 9825, 9850],
        },
        {
          symbol: 'TLKM-IDX',
          name: 'PT Telkom Indonesia (Persero) Tbk',
          assetClass: 'public_company',
          countryCode: 'ID',
          exchangeName: 'IDX & NYSE',
          currency: 'IDR',
          referencePrice: 2890,
          dailyChangePct: -0.34,
          riskLevel: 'Menengah',
          description: 'Informasi profil perusahaan terbuka infrastruktur telekomunikasi dan digital nasional.',
          chartSeriesJson: [2940, 2930, 2910, 2925, 2905, 2880, 2900, 2890],
        },
        {
          symbol: 'SBN-ORI',
          name: 'Surat Berharga Negara Ritel (ORI / SBR Referensi)',
          assetClass: 'bond',
          countryCode: 'ID',
          exchangeName: 'Kemenkeu RI / Mitra Distribusi Resmi',
          currency: 'IDR',
          referencePrice: 1000000,
          dailyChangePct: 0.02,
          riskLevel: 'Rendah',
          description: 'Instrumen obligasi negara ritel dengan kupon berkala untuk investor domestik melalui mitra distribusi resmi.',
          chartSeriesJson: [1000000, 1000500, 1001000, 1001500, 1002000, 1002500, 1003000, 1003500],
        },
        {
          symbol: 'RDPU-IDX',
          name: 'Reksa Dana Pasar Uang (Referensi Edukasi OJK)',
          assetClass: 'mutual_fund',
          countryCode: 'ID',
          exchangeName: 'Manajer Investasi Berizin OJK',
          currency: 'IDR',
          referencePrice: 1685,
          dailyChangePct: 0.03,
          riskLevel: 'Rendah',
          description: 'Portofolio instrumen pasar uang dan obligasi jangka pendek (<1 tahun) yang dikelola Manajer Investasi berizin OJK.',
          chartSeriesJson: [1670, 1672, 1674, 1676, 1678, 1680, 1683, 1685],
        },
        {
          symbol: 'XAU-GOLD',
          name: 'Emas Batangan / Spot Global (Referensi Lindung Nilai)',
          assetClass: 'gold',
          countryCode: 'GLOBAL',
          exchangeName: 'LBMA / Pasar Emas Domestik',
          currency: 'USD',
          referencePrice: 2640,
          dailyChangePct: 0.65,
          riskLevel: 'Menengah',
          description: 'Aset komoditas emas per troy ounce yang sering dipelajari sebagai instrumen diversifikasi dan lindung nilai inflasi.',
          chartSeriesJson: [2560, 2585, 2575, 2602, 2615, 2608, 2628, 2640],
        },
        {
          symbol: 'WTI-COMM',
          name: 'Komoditas Energi & Pertanian Global (Benchmark)',
          assetClass: 'commodity',
          countryCode: 'GLOBAL',
          exchangeName: 'CME / ICE Global Commodities',
          currency: 'USD',
          referencePrice: 71.4,
          dailyChangePct: -0.48,
          riskLevel: 'Tinggi',
          description: 'Referensi pergerakan harga komoditas global untuk analisis makroekonomi dan biaya rantai pasok bisnis.',
          chartSeriesJson: [73.2, 72.8, 72.1, 71.9, 72.4, 71.8, 71.6, 71.4],
        },
        {
          symbol: 'SP500-US',
          name: 'S&P 500 Global Equity Index',
          assetClass: 'world_index',
          countryCode: 'US',
          exchangeName: 'NYSE / NASDAQ',
          currency: 'USD',
          referencePrice: 5890,
          dailyChangePct: 0.38,
          riskLevel: 'Menengah–Tinggi',
          description: 'Indeks 500 perusahaan berkapitalisasi besar di pasar modal Amerika Serikat.',
          chartSeriesJson: [5760, 5785, 5810, 5798, 5835, 5852, 5874, 5890],
        },
      ];

      for (const inv of investSeed) {
        await db
          .insert(gfwInvestments)
          .values(inv)
          .onConflictDoNothing({ target: gfwInvestments.symbol });
      }

      const newsSeed = [
        {
          slug: 'bi-fast-qris-asean-connectivity-2026',
          title: 'Interkoneksi Pembayaran QR Lintas Negara ASEAN Mempercepat Transaksi UMKM',
          category: 'fintech',
          countryCode: 'ID',
          summary: 'Konektivitas QRIS dengan Singapura, Malaysia, dan Thailand memudahkan transaksi ritel tanpa penukaran uang tunai manual.',
          body: 'Bank Indonesia bersama bank sentral mitra ASEAN terus memperluas interkoneksi pembayaran berbasis QR serta sistem transfer ritel cepat. Pelaku usaha UMKM dapat menerima pembayaran wisatawan internasional secara transparan dengan penyelesaian melalui bank peserta berizin.',
          sourceName: 'Referensi Kebijakan Sistem Pembayaran (Bank Indonesia)',
          sourceUrl: 'https://www.bi.go.id',
          publishedAt: '2026-11-20',
          isFeatured: true,
        },
        {
          slug: 'global-central-banks-liquidity-outlook',
          title: 'Prospek Suku Bunga Bank Sentral Dunia & Stabilitas Nilai Tukar Global',
          category: 'currencies',
          countryCode: 'GLOBAL',
          summary: 'Kebijakan moneter The Fed, ECB, BoJ, dan BI menjadi fokus pelaku bisnis internasional dalam mengelola risiko kurs.',
          body: 'Perbedaan arah kebijakan suku bunga antar bank sentral utama memengaruhi arus modal dan volatilitas nilai tukar USD, EUR, JPY, serta IDR. Perusahaan ekspor-impor dianjurkan memanfaatkan lindung nilai alami dan pemantauan kurs real-time.',
          sourceName: 'European Central Bank & Ringkasan Moneter Global',
          sourceUrl: 'https://www.ecb.europa.eu',
          publishedAt: '2026-11-22',
          isFeatured: true,
        },
        {
          slug: 'ojk-literasi-keamanan-keuangan-digital',
          title: 'OJK Tekankan Perlindungan Konsumen, Verifikasi Legalitas & Anti-Penipuan Fintech',
          category: 'banking',
          countryCode: 'ID',
          summary: 'Masyarakat diimbau selalu memverifikasi izin lembaga keuangan serta menjaga kerahasiaan PIN, kata sandi, dan OTP.',
          body: 'Otoritas Jasa Keuangan mengingatkan bahwa bank dan penyelenggara jasa pembayaran resmi tidak pernah meminta kode OTP, PIN, atau password melalui tautan mencurigakan ataupun file APK.',
          sourceName: 'Otoritas Jasa Keuangan (OJK)',
          sourceUrl: 'https://www.ojk.go.id',
          publishedAt: '2026-11-24',
          isFeatured: false,
        },
        {
          slug: 'global-equity-market-diversification-edu',
          title: 'Analisis Pasar Modal Dunia: Pentingnya Diversifikasi & Manajemen Risiko',
          category: 'stock_markets',
          countryCode: 'US',
          summary: 'Memahami keseimbangan antara instrumen pasar uang, obligasi pemerintah, saham berfundamental kuat, dan cadangan kas.',
          body: 'Dalam literasi pasar modal, investor ritel maupun korporasi perlu menilai profil risiko, horizon waktu, serta likuiditas sebelum mengalokasikan dana. Tidak ada instrumen pasar modal yang bebas risiko atau menjamin imbal hasil tetap.',
          sourceName: 'GENVAR Financial Research Desk',
          sourceUrl: 'https://www.idx.co.id',
          publishedAt: '2026-11-25',
          isFeatured: false,
        },
        {
          slug: 'corporate-treasury-cashflow-discipline',
          title: 'Tata Kelola Arus Kas Korporasi: Kunci Ketahanan Perusahaan di Era Digital',
          category: 'corporate',
          countryCode: 'GLOBAL',
          summary: 'Integrasi jurnal akuntansi, neraca, dan pengawasan biaya operasional membantu bisnis menjaga rasio likuiditas sehat.',
          body: 'Manajemen keuangan perusahaan modern menempatkan arus kas operasional, pengendalian piutang B2B, serta kepatuhan pajak sebagai pilar utama keberlanjutan usaha.',
          sourceName: 'GENVAR Business Finance Brief',
          sourceUrl: 'https://www.pajak.go.id',
          publishedAt: '2026-11-26',
          isFeatured: false,
        },
        {
          slug: 'indonesia-gdp-trade-resilience',
          title: 'Ekonomi Domestik & Hilirisasi Menopang Neraca Perdagangan Indonesia',
          category: 'country_economy',
          countryCode: 'ID',
          summary: 'Konsumsi rumah tangga dan ekspor bernilai tambah tetap menjadi motor stabilitas makroekonomi nasional.',
          body: 'Sinergi kebijakan fiskal, penguatan ekosistem logistik, dan digitalisasi sektor keuangan inklusif memperkuat daya saing pelaku usaha dari skala UMKM hingga korporasi besar.',
          sourceName: 'Portal Ekonomi Nasional',
          sourceUrl: 'https://www.bi.go.id',
          publishedAt: '2026-11-26',
          isFeatured: false,
        },
      ];

      for (const n of newsSeed) {
        await db
          .insert(gfwNews)
          .values(n)
          .onConflictDoNothing({ target: gfwNews.slug });
      }

      const eduSeed = [
        {
          slug: 'literasi-menabung-dana-darurat',
          title: 'Fondasi Menabung & Dana Darurat',
          topic: 'saving',
          level: 'Pemula',
          durationMinutes: 12,
          summary: 'Cara membangun anggaran 50/30/20, dana darurat 3–6 bulan pengeluaran, dan memisahkan kas pribadi serta usaha.',
          lessonsJson: [
            { title: '1. Memisahkan Rekening Kebutuhan & Tabungan', content: 'Atur rekening khusus arus kas harian agar dana tabungan tidak tercampur belanja impulsif.' },
            { title: '2. Target Dana Darurat Terukur', content: 'Hitung pengeluaran wajib bulanan dikalikan 3–6 bulan untuk lajang atau 6–12 bulan untuk keluarga.' },
            { title: '3. Perlindungan Inflasi & Keamanan Bank', content: 'Simpan dana darurat di rekening tabungan/deposito bank resmi peserta penjaminan LPS/regulator lokal.' },
          ],
          quizJson: [
            { question: 'Berapa kisaran ideal dana darurat untuk individu lajang?', options: ['3 hingga 6 bulan pengeluaran pokok', '1 hari pengeluaran', 'Seluruhnya diaset berisiko tinggi'], answerIndex: 0 },
            { question: 'Mengapa rekening tabungan perlu berada di bank berizin resmi?', options: ['Agar diawasi OJK/BI dan dijamin LPS sesuai batas berlaku', 'Agar bebas pajak selamanya', 'Supaya pasti untung 50% per bulan'], answerIndex: 0 },
            { question: 'Langkah awal sebelum menyisihkan tabungan bulanan adalah?', options: ['Mencatat pemasukan dan pos pengeluaran wajib secara jujur', 'Mengambil pinjaman konsumtif', 'Membagikan OTP ke orang lain'], answerIndex: 0 },
          ],
          sortOrder: 1,
        },
        {
          slug: 'sistem-perbankan-regulasi-ojk-bi',
          title: 'Mengenal Sistem Perbankan & Regulasi Resmi',
          topic: 'banking',
          level: 'Pemula',
          durationMinutes: 15,
          summary: 'Peran Bank Sentral, OJK, LPS, BI-FAST, QRIS, serta membedakan lembaga keuangan berizin dengan entitas ilegal.',
          lessonsJson: [
            { title: '1. Peran Bank Sentral vs Otoritas Pengawas', content: 'Bank Indonesia menjaga stabilitas moneter dan sistem pembayaran, sedangkan OJK mengawasi operasional lembaga jasa keuangan.' },
            { title: '2. Cara Verifikasi Legalitas', content: 'Selalu cek daftar entitas berizin di portal resmi regulator (ojk.go.id / MAS / FCA / SEC) sebelum menaruh dana.' },
            { title: '3. Keamanan Transaksi Digital', content: 'PIN, kata sandi, CVV, dan OTP bersifat sangat rahasia dan tidak boleh dimasukkan di luar kanal bank resmi.' },
          ],
          quizJson: [
            { question: 'Lembaga yang mengatur kebijakan moneter dan sistem pembayaran nasional Indonesia adalah?', options: ['Bank Indonesia (BI)', 'Komisi Pemilihan Umum', 'Bursa Komoditas Asing'], answerIndex: 0 },
            { question: 'Jika ada pihak yang meminta kode OTP lewat chat untuk mengklaim hadiah, sikap yang benar adalah?', options: ['Tolak segera karena itu indikasi penipuan/phishing', 'Berikan secepatnya', 'Kirim bersama foto KTP dan PIN'], answerIndex: 0 },
            { question: 'Apa fungsi BI-FAST dalam ekosistem perbankan Indonesia?', options: ['Infrastruktur transfer antarbank real-time 24/7 yang efisien', 'Aplikasi permainan daring', 'Jaminan keuntungan investasi'], answerIndex: 0 },
          ],
          sortOrder: 2,
        },
        {
          slug: 'dasar-investasi-risiko-diversifikasi',
          title: 'Dasar Investasi, Profil Risiko & Diversifikasi',
          topic: 'investing',
          level: 'Menengah',
          durationMinutes: 20,
          summary: 'Memahami saham, obligasi negara, reksa dana, emas, serta prinsip High Risk High Return tanpa janji palsu.',
          lessonsJson: [
            { title: '1. Tidak Ada Imbal Hasil Pasti di Pasar Saham', content: 'Harga saham dan komoditas bergerak dinamis mengikuti kinerja fundamental dan kondisi ekonomi makro.' },
            { title: '2. Diversifikasi Lintas Kelas Aset', content: 'Sebarkan portofolio ke instrumen likuid (pasar uang/obligasi) dan pertumbuhan (saham/indeks) sesuai profil risiko.' },
            { title: '3. Waspada Investasi Bodong (2L: Legal & Logis)', content: 'Jika suatu tawaran menjanjikan profit tinggi tetap tanpa risiko, patut diwaspadai sebagai skema ilegal.' },
          ],
          quizJson: [
            { question: 'Prinsip 2L dalam memilih produk investasi resmi di Indonesia berarti?', options: ['Legal (berizin regulator) dan Logis (imbal hasil wajar)', 'Lancar dan Langsung', 'Lupa dan Lepas'], answerIndex: 0 },
            { question: 'Tujuan utama diversifikasi portofolio adalah?', options: ['Mengelola dan menyeimbangkan risiko antar instrumen', 'Menjamin tidak pernah rugi 100%', 'Menghindari pencatatan pajak'], answerIndex: 0 },
            { question: 'Instrumen manakah yang diterbitkan pemerintah untuk pembiayaan negara ritel?', options: ['Surat Berharga Negara (ORI/SBR)', 'Undian berhadiah', 'Token anonim tanpa izin'], answerIndex: 0 },
          ],
          sortOrder: 3,
        },
        {
          slug: 'akuntansi-keuangan-bisnis-praktis',
          title: 'Akuntansi, Neraca, Laba Rugi & Arus Kas Bisnis',
          topic: 'accounting',
          level: 'Menengah',
          durationMinutes: 18,
          summary: 'Membaca laporan Laba Rugi, Neraca (Aset = Liabilitas + Ekuitas), dan pentingnya Arus Kas operasional.',
          lessonsJson: [
            { title: '1. Persamaan Dasar Akuntansi', content: 'Aset = Liabilitas (Utang) + Ekuitas (Modal). Setiap transaksi dicatat seimbang.' },
            { title: '2. Laba di Kertas vs Kas Nyata', content: 'Bisnis yang untung secara akuntansi tetap bisa kesulitan jika piutang pelanggan menunggak dan kas habis.' },
            { title: '3. Invoice & Rekonsiliasi Berkala', content: 'Gunakan nomor invoice terstruktur dan rekonsiliasi mutasi bank setiap minggu.' },
          ],
          quizJson: [
            { question: 'Apa persamaan dasar Neraca akuntansi?', options: ['Aset = Liabilitas + Ekuitas', 'Laba = Pajak + Utang', 'Modal = Biaya x Harga'], answerIndex: 0 },
            { question: 'Laporan yang menunjukkan posisi pemasukan kas dan pengeluaran kas nyata dalam satu periode adalah?', options: ['Laporan Arus Kas (Cash Flow)', 'Daftar Karyawan', 'Katalog Produk'], answerIndex: 0 },
            { question: 'Mengapa bisnis harus memisahkan kas pribadi pemilik dan kas perusahaan?', options: ['Agar kesehatan keuangan bisnis akurat dan kepatuhan pajak terjaga', 'Agar saldo pribadi tidak terlihat', 'Supaya tidak perlu membuat laporan'], answerIndex: 0 },
          ],
          sortOrder: 4,
        },
        {
          slug: 'manajemen-keuangan-pajak-ekonomi-global',
          title: 'Manajemen Pajak, Keuangan Bisnis & Ekonomi Global',
          topic: 'global_economy',
          level: 'Lanjutan',
          durationMinutes: 20,
          summary: 'Memahami pengaruh nilai tukar FX, inflasi, suku bunga global, serta kepatuhan pajak korporasi.',
          lessonsJson: [
            { title: '1. Dampak Kurs Asing pada Bisnis Ekspor-Impor', content: 'Perubahan kurs USD/IDR langsung memengaruhi biaya bahan baku impor maupun margin penerimaan ekspor.' },
            { title: '2. Kepatuhan Pajak Berkelanjutan', content: 'Pencatatan PPN, PPh, dan bukti potong yang rapi melindungi perusahaan dari sanksi administrasi.' },
            { title: '3. Rasio Keuangan Kunci (Current Ratio & Net Margin)', content: 'Pantau kemampuan bayar utang jangka pendek dan margin laba bersih tiap kuartal.' },
          ],
          quizJson: [
            { question: 'Current Ratio (Rasio Lancar) dihitung dengan membagi?', options: ['Aset Lancar dibagi Liabilitas Lancar', 'Total Pajak dibagi Penjualan', 'Utang Jangka Panjang dibagi Modal'], answerIndex: 0 },
            { question: 'Jika rupiah melemah terhadap USD, dampak umumnya bagi importir bahan baku berdenominasi USD adalah?', options: ['Biaya pengadaan dalam rupiah cenderung meningkat', 'Biaya impor otomatis menjadi nol', 'Tidak berpengaruh sama sekali'], answerIndex: 0 },
            { question: 'Kurs acuan internasional di ekosistem GFW bersumber secara transparan dari?', options: ['European Central Bank / Frankfurter & bank sentral resmi', 'Angka acak tanpa sumber', 'Tebakan pengguna'], answerIndex: 0 },
          ],
          sortOrder: 5,
        },
      ];

      for (const edu of eduSeed) {
        await db
          .insert(gfwEducationModules)
          .values(edu)
          .onConflictDoNothing({ target: gfwEducationModules.slug });
      }

      try {
        await db
          .insert(megaModuleConfigs)
          .values({
            slug: 'genvar_finance_world',
            name: 'GENVAR FINANCE WORLD (GFW)',
            tagline: 'ONE WORLD. ONE FINANCE. ONE FUTURE.',
            description:
              'Global Digital Financial Ecosystem — Dashboard Keuangan, Perbankan Global, Kurs Mata Uang Live, Payment Center, Investasi Edukatif, Keuangan Bisnis (Akuntansi/Laba Rugi/Neraca/Pajak), Peta Keuangan Dunia 3D, Studio Media Keuangan, Berita, Edukasi & Sertifikat, Pusat Keamanan, Direktori Negara Dunia & Admin Control.',
            categoryGroup: 'Keuangan & Ekonomi Global',
            iconKey: 'landmark',
            primaryColor: '#1D4ED8',
            accentColor: '#10B981',
            sortOrder: 82,
            isEnabled: true,
            isCorePermanent: true,
            subcategoriesJson: [
              'Global Financial Dashboard & Ledger (Rp 0)',
              'Global Banking Center & International FX',
              'Global Payment & Business Finance (Akuntansi/Pajak)',
              '3D Global Financial Globe & World Countries',
              'Financial Media Studio, News, Education & AI Assistant',
              'Security Center, Customer Center & Admin Control',
            ],
          })
          .onConflictDoNothing({ target: megaModuleConfigs.slug });
      } catch (cfgErr) {
        console.warn('[GFW] Skipping megaModuleConfigs seed:', cfgErr);
      }
    } catch (err) {
      console.error('[GFW] Bootstrap error:', err);
    }
  })();

  return gfwBootstrapPromise;
}
