import React, { useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  Globe,
  Languages,
  Phone,
  ShieldCheck,
  Tv,
} from 'lucide-react';
import { DivisionEmblem } from '../components/BrandLogos.tsx';
import type { ModuleId } from '../types/ecosystem.ts';

interface WorldCopy {
  code: string;
  label: string;
  dir?: 'rtl' | 'ltr';
  kicker: string;
  headline: string;
  subtitle: string;
  ctaAi: string;
  ctaRecovery: string;
  servicesHeading: string;
}

const WORLD_COPY_BY_LANG: Record<string, WorldCopy> = {
  id: {
    code: 'id',
    label: 'Bahasa Indonesia',
    kicker: 'PT GENVAR WORLD · PORTAL EKOSISTEM INTERNASIONAL',
    headline: 'Menghubungkan Layanan Digital Global dari Nusantara ke Seluruh Dunia.',
    subtitle:
      'PT GENVAR WORLD mengintegrasikan penyiaran televisi digital GJTV TELEVISIÓN HD, marketplace nomor virtual GENVAR CONNECT, pusat pemulihan akun & data GENVAR RECOVERY, dan asisten AI multibahasa 24 jam GENVAR AI GLOBAL.',
    ctaAi: 'Buka GENVAR AI GLOBAL',
    ctaRecovery: 'Buka GENVAR RECOVERY',
    servicesHeading: 'Ekosistem Resmi PT GENVAR WORLD',
  },
  en: {
    code: 'en',
    label: 'English (Global)',
    kicker: 'PT GENVAR WORLD · INTERNATIONAL DIGITAL HOLDING',
    headline: 'Connecting Global Digital Media, Recovery & AI Beyond Borders.',
    subtitle:
      'PT GENVAR WORLD unites GJTV TELEVISIÓN HD international digital broadcasting, GENVAR CONNECT virtual numbers, GENVAR RECOVERY official account & data restoration, and 24/7 multilingual GENVAR AI GLOBAL.',
    ctaAi: 'Launch GENVAR AI GLOBAL',
    ctaRecovery: 'Open GENVAR RECOVERY',
    servicesHeading: 'Official PT GENVAR WORLD Ecosystem',
  },
  ar: {
    code: 'ar',
    label: 'العربية (Arabic)',
    dir: 'rtl',
    kicker: 'PT GENVAR WORLD · المنصة الرقمية الدولية',
    headline: 'منظومة رقمية عالمية متكاملة للإعلام والأمن السيبراني والذكاء الاصطناعي.',
    subtitle:
      'تجمع شركة PT GENVAR WORLD بين البث الرقمي GJTV TELEVISIÓN HD، ومنصة الأرقام الافتراضية GENVAR CONNECT، ومركز استعادة الحسابات والبيانات GENVAR RECOVERY، والمساعد الذكي متعدد اللغات على مدار 24 ساعة.',
    ctaAi: 'افتح GENVAR AI GLOBAL',
    ctaRecovery: 'افتح GENVAR RECOVERY',
    servicesHeading: 'المنظومة الرسمية لشركة PT GENVAR WORLD',
  },
  zh: {
    code: 'zh',
    label: '中文 (Mandarin)',
    kicker: 'PT GENVAR WORLD · 国际数字生态中心',
    headline: '连接全球数字媒体、账户安全恢复与全天候多语言人工智能。',
    subtitle:
      'PT GENVAR WORLD 整合 GJTV TELEVISIÓN HD 数字电视、GENVAR CONNECT 国际虚拟号码、GENVAR RECOVERY 官方账户与数据恢复中心，以及 24 小时多语言 GENVAR AI GLOBAL。',
    ctaAi: '打开 GENVAR AI GLOBAL',
    ctaRecovery: '进入 GENVAR RECOVERY',
    servicesHeading: 'PT GENVAR WORLD 官方生态系统',
  },
  ja: {
    code: 'ja',
    label: '日本語 (Japanese)',
    kicker: 'PT GENVAR WORLD · 国際デジタルプラットフォーム',
    headline: 'デジタル放送、アカウント復旧、24時間多言語AIを世界へ。',
    subtitle:
      'PT GENVAR WORLD は GJTV TELEVISIÓN HD、仮想番号プラットフォーム GENVAR CONNECT、公式アカウント・データ復旧センター GENVAR RECOVERY、多言語AIアシスタントを統合しています。',
    ctaAi: 'GENVAR AI GLOBAL を開く',
    ctaRecovery: 'GENVAR RECOVERY を開く',
    servicesHeading: 'PT GENVAR WORLD 公式エコシステム',
  },
  ko: {
    code: 'ko',
    label: '한국어 (Korean)',
    kicker: 'PT GENVAR WORLD · 글로벌 디지털 에코시스템',
    headline: '디지털 방송, 계정 및 데이터 복구, 24시간 다국어 AI를 하나로.',
    subtitle:
      'PT GENVAR WORLD는 GJTV TELEVISIÓN HD 방송, 가상번호 GENVAR CONNECT, 공식 복구 센터 GENVAR RECOVERY, 그리고 24시간 다국어 GENVAR AI GLOBAL을 제공합니다.',
    ctaAi: 'GENVAR AI GLOBAL 열기',
    ctaRecovery: 'GENVAR RECOVERY 열기',
    servicesHeading: 'PT GENVAR WORLD 공식 서비스',
  },
  es: {
    code: 'es',
    label: 'Español (Spanish)',
    kicker: 'PT GENVAR WORLD · PLATAFORMA DIGITAL INTERNACIONAL',
    headline: 'Medios Digitales, Recuperación Oficial e Inteligencia Artificial Global 24/7.',
    subtitle:
      'PT GENVAR WORLD integra televisión digital GJTV TELEVISIÓN HD, números virtuales GENVAR CONNECT, centro oficial de recuperación GENVAR RECOVERY y asistencia multilingüe GENVAR AI GLOBAL.',
    ctaAi: 'Abrir GENVAR AI GLOBAL',
    ctaRecovery: 'Abrir GENVAR RECOVERY',
    servicesHeading: 'Ecosistema Oficial de PT GENVAR WORLD',
  },
  fr: {
    code: 'fr',
    label: 'Français (French)',
    kicker: 'PT GENVAR WORLD · PLATEFORME NUMÉRIQUE INTERNATIONALE',
    headline: 'Médias Numériques, Récupération Officielle et IA Multilingue 24/7.',
    subtitle:
      'PT GENVAR WORLD réunit la télévision numérique GJTV TELEVISIÓN HD, les numéros virtuels GENVAR CONNECT, le centre GENVAR RECOVERY et l’assistant multilingue GENVAR AI GLOBAL.',
    ctaAi: 'Ouvrir GENVAR AI GLOBAL',
    ctaRecovery: 'Ouvrir GENVAR RECOVERY',
    servicesHeading: 'Écosystème Officiel PT GENVAR WORLD',
  },
};

export const GlobalWorldHub: React.FC<{
  onNavigate: (mod: ModuleId) => void;
  onLaunchAiWithLanguage: (langCode: string) => void;
}> = ({ onNavigate, onLaunchAiWithLanguage }) => {
  const [worldLang, setWorldLang] = useState<string>('id');
  const activeCopy = WORLD_COPY_BY_LANG[worldLang] || WORLD_COPY_BY_LANG.id;

  const pillars: Array<{
    num: string;
    moduleId: ModuleId;
    divisionId: string;
    name: string;
    role: string;
    summary: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      num: '01',
      moduleId: 'home',
      divisionId: 'pt_genvar_world',
      name: 'PT GENVAR WORLD',
      role: 'Perusahaan Induk & Infrastruktur Global',
      summary:
        'Pusat tata kelola perusahaan, identitas resmi internasional, manajemen hak akses RBAC, serta arsitektur cloud lintas kawasan.',
      icon: Globe,
    },
    {
      num: '02',
      moduleId: 'television',
      divisionId: 'gjtv_hd',
      name: 'GJTV TELEVISIÓN HD',
      role: 'Platform Televisi Digital & Studio Kreatif',
      summary:
        'Penyiaran HD, studio produksi film, animasi 2D/3D, portal berita terverifikasi, pemetaan 3D, serta jaringan kreator.',
      icon: Tv,
    },
    {
      num: '03',
      moduleId: 'genvar_connect',
      divisionId: 'genvar_connect',
      name: 'GENVAR CONNECT',
      role: 'Marketplace Nomor Virtual Internasional',
      summary:
        'Layanan nomor virtual 195+ negara, integrasi resmi provider, penerimaan OTP terenkripsi, dan kontrol akun terpisah.',
      icon: Phone,
    },
    {
      num: '04',
      moduleId: 'genvar_recovery',
      divisionId: 'genvar_recovery',
      name: 'GENVAR RECOVERY',
      role: 'Digital Account & Data Recovery Center',
      summary:
        'Pusat panduan resmi WhatsApp, Google, Email, Foto/Video, File/Perangkat, Keamanan Digital, serta dashboard tiket aman.',
      icon: ShieldCheck,
    },
    {
      num: '05',
      moduleId: 'genvar_ai',
      divisionId: 'genvar_ai_global',
      name: 'GENVAR AI GLOBAL',
      role: 'Asisten AI Multibahasa 24 Jam',
      summary:
        'Percakapan cerdas lintas bahasa dunia (Indonesia, Inggris, Arab, Mandarin, Jepang, Korea, Spanyol, Prancis) dengan riwayat aman.',
      icon: Bot,
    },
  ];

  return (
    <div className="space-y-8" dir={activeCopy.dir || 'ltr'}>
      {/* Hero Banner */}
      <section className="relative rounded-2xl border border-slate-800 bg-[#050B18] overflow-hidden shadow-2xl">
        <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch">
          <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] font-semibold tracking-wider text-blue-400">
                  {activeCopy.kicker}
                </span>

                <div className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-1.5 text-xs">
                  <Languages className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  <select
                    value={worldLang}
                    onChange={(e) => setWorldLang(e.target.value)}
                    aria-label="Global Language Selector"
                    className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
                  >
                    {Object.values(WORLD_COPY_BY_LANG).map((l) => (
                      <option key={l.code} value={l.code} className="bg-[#0B1A33] text-white">
                        {l.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <h1 className="text-2xl sm:text-4xl font-extrabold font-display text-white tracking-tight text-balance">
                {activeCopy.headline}
              </h1>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                {activeCopy.subtitle}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onLaunchAiWithLanguage(worldLang)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Bot className="w-4 h-4" />
                {activeCopy.ctaAi}
              </button>
              <button
                type="button"
                onClick={() => onNavigate('genvar_recovery')}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1A33] px-5 py-2.5 text-sm font-semibold text-white hover:border-blue-500 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                {activeCopy.ctaRecovery}
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 relative min-h-[260px] bg-slate-900">
            <img
              src="/src/assets/images/genvar_global_world_hero_1795027386192.jpg"
              alt="PT GENVAR WORLD Global Network Infrastructure"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050B18] via-[#050B18]/25 to-transparent" />
            <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
              <span>Jakarta · Singapore · Global Edge</span>
              <span className="font-mono-tabular text-blue-300">PT GENVAR WORLD</span>
            </div>
          </div>
        </div>
      </section>

      {/* Multilingual Quick Jump Strip */}
      <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold font-display text-white">
              Akses Bahasa Dunia & Asisten AI 24 Jam
            </h2>
            <p className="text-xs text-slate-300">
              Pilih bahasa pilihan Anda untuk langsung berkomunikasi dengan GENVAR AI GLOBAL.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          {Object.values(WORLD_COPY_BY_LANG).map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => {
                setWorldLang(lang.code);
                onLaunchAiWithLanguage(lang.code);
              }}
              className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                worldLang === lang.code
                  ? 'border-blue-500 bg-blue-950/50 text-white'
                  : 'border-slate-800 bg-[#050B18] text-slate-200 hover:border-blue-500/60'
              }`}
            >
              <p className="text-[11px] font-mono-tabular uppercase text-blue-400">
                {lang.code}
              </p>
              <p className="text-xs font-semibold truncate mt-0.5">{lang.label}</p>
            </button>
          ))}
        </div>
      </section>

      {/* Official Ecosystem Pillars */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-bold font-display text-white">
            {activeCopy.servicesHeading}
          </h2>
          <p className="text-xs text-slate-400">
            Setiap unit bisnis mempertahankan identitas, hak akses, dan isolasi data pelanggan secara terpisah.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pillars.map((p) => (
            <div
              key={p.num}
              className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 flex flex-col justify-between gap-4 hover:border-blue-500/60 transition-colors"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <DivisionEmblem divisionId={p.divisionId} size={40} className="shrink-0" />
                    <div className="min-w-0">
                      <p className="text-[11px] font-mono-tabular text-blue-400">
                        {p.num}. {p.role}
                      </p>
                      <h3 className="text-sm font-bold font-display text-white truncate">
                        {p.name}
                      </h3>
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{p.summary}</p>
              </div>

              <button
                type="button"
                onClick={() => onNavigate(p.moduleId)}
                className="inline-flex items-center justify-between rounded-xl border border-slate-700 bg-[#050B18] px-3.5 py-2 text-xs font-semibold text-white hover:border-blue-500 transition-colors cursor-pointer"
              >
                <span>Buka Layanan {p.name}</span>
                <ArrowUpRight className="w-4 h-4 text-blue-400" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
