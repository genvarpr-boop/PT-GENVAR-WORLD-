import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  Layers,
  Pause,
  Play,
  ShieldCheck,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import { DivisionEmblem } from './BrandLogos.tsx';
import { useSiteConfig } from '../context/SiteConfigContext.tsx';
import { playInteractiveSfx } from './AudioMotionEngine.tsx';

interface WelcomeMotionProps {
  onComplete: () => void;
}

const OFFICIAL_OPENING_SCENES = [
  {
    id: 'mega_2026',
    label: 'The One World Mega Ecosystem',
    caption: 'Founder PT GENVAR WORLD · Maskot GENVA & NARA · Ekosistem Terpadu 2026',
    imageUrl: '/assets/aistudio/Ekosistem_Mega_Genvar_World_2026_6fbe26ed.png',
  },
  {
    id: 'panorama_kreativitas',
    label: 'Panorama Kreativitas Tanpa Batas',
    caption: 'GJTV TELEVISIÓN HD · GJ STUDIO · GOVA · VAR ALAM NUSANTARA · Global Tech',
    imageUrl: '/assets/aistudio/Panorama_Genvar_World__Kreativitas_Tanpa_Batas__1__c2ffb91d.png',
  },
] as const;

export const WelcomeMotion: React.FC<WelcomeMotionProps> = ({ onComplete }) => {
  const [step, setStep] = useState(0);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [isAutoCycling, setIsAutoCycling] = useState(true);
  const [missingAssets, setMissingAssets] = useState<Record<string, boolean>>({});
  const [reducedMotion, setReducedMotion] = useState(false);

  const { activeMasterStudio } = useSiteConfig();
  const w = activeMasterStudio.welcomeConfigJson;
  const theme = activeMasterStudio.colorThemeJson;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReducedMotion(mq.matches);
    }
  }, []);

  useEffect(() => {
    const t1 = setTimeout(() => setStep(1), 650);
    const t2 = setTimeout(() => setStep(2), 1600);
    const t3 = setTimeout(() => setStep(3), Math.max(2400, (w.durationSec || 4) * 850));
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [w.durationSec]);

  useEffect(() => {
    if (!isAutoCycling || reducedMotion) return;
    const interval = setInterval(() => {
      setActiveSceneIdx((prev) => (prev + 1) % OFFICIAL_OPENING_SCENES.length);
    }, 5200);
    return () => clearInterval(interval);
  }, [isAutoCycling, reducedMotion]);

  const handleEnter = () => {
    if (w.soundEnabled) {
      playInteractiveSfx(true);
    }
    onComplete();
  };

  const currentScene = OFFICIAL_OPENING_SCENES[activeSceneIdx];

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: reducedMotion ? 0.15 : w.openingAnimation === 'fade_fast' ? 0.25 : 0.5 }}
        className="fixed inset-0 z-50 flex flex-col items-center justify-between text-white px-4 sm:px-6 py-4 sm:py-6 overflow-y-auto"
        style={{
          backgroundColor: theme.backgroundColor || '#040C1C',
          backgroundImage:
            w.bgMode === 'photo' && w.bgPhotoUrl
              ? `linear-gradient(rgba(4,12,28,0.82), rgba(4,12,28,0.92)), url(${w.bgPhotoUrl})`
              : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {w.bgMode === 'video' && w.bgVideoUrl && (
          <video
            src={w.bgVideoUrl}
            autoPlay
            loop
            muted
            playsInline
            className="fixed inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
          />
        )}

        {/* Holographic Royal Blue & Emerald Ambient Grid */}
        <div
          className="fixed inset-0 pointer-events-none opacity-45"
          style={{
            background: `radial-gradient(circle at 22% 18%, ${theme.primaryColor || '#2563EB'}55, transparent 52%), radial-gradient(circle at 80% 82%, ${theme.secondaryColor || '#10B981'}40, transparent 50%)`,
          }}
        />
        <div
          className="fixed inset-0 pointer-events-none opacity-15"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(59,130,246,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.18) 1px, transparent 1px)',
            backgroundSize: '42px 42px',
          }}
        />

        {/* Top Corporate Identity Bar */}
        <div className="relative z-10 w-full max-w-6xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {w.logoUrl ? (
              <img
                src={w.logoUrl}
                alt="PT GENVAR WORLD Official Logo"
                className="h-10 w-auto object-contain rounded-lg border border-blue-500/40 bg-[#071224]/80 p-1"
              />
            ) : (
              <DivisionEmblem
                divisionId="pt_genvar_world"
                size={40}
                customUrl={
                  activeMasterStudio.logoConfigJson.loadingLogoUrl ||
                  activeMasterStudio.logoConfigJson.mainLogoUrl
                }
              />
            )}
            <div className="text-left">
              <p className="text-xs font-extrabold font-display tracking-wider text-white">
                PT GENVAR WORLD
              </p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-emerald-400">
                Global Digital Technology Ecosystem
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5" />
              Official Visual Preserved
            </span>
            {w.allowSkip !== false && (
              <button
                type="button"
                onClick={onComplete}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Lewati Intro
              </button>
            )}
          </div>
        </div>

        {/* Center Hero Stage featuring BOTH Official Untouched PT GENVAR WORLD Images */}
        <div className="relative z-10 w-full max-w-6xl my-auto py-3 space-y-4">
          <motion.div
            initial={reducedMotion ? { opacity: 1 } : { y: 14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: 0.45 }}
            className="text-center space-y-1.5"
          >
            <p
              className="text-[11px] sm:text-xs tracking-[0.26em] uppercase font-bold"
              style={{ color: theme.secondaryColor || '#10B981' }}
            >
              {w.heading || 'WELCOME TO PT GENVAR WORLD'}
            </p>
            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold font-display tracking-tight text-white">
              {w.subtitle || 'ONE WORLD. ONE VISION. UNLIMITED CREATIVITY.'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl mx-auto">
              Ekosistem Teknologi Digital Global · Media Penyiaran GJTV HD · Studio Kreatif · Keuangan · Kesehatan · Mobilitas · Alam Nusantara
            </p>
          </motion.div>

          {/* Animated Dual-Scene Untouched Showcase Frame */}
          <div className="relative rounded-2xl border border-blue-500/40 bg-[#071224]/95 shadow-[0_24px_70px_rgba(15,23,42,0.85)] overflow-hidden p-2 sm:p-3">
            <div className="relative w-full aspect-[16/9] max-h-[50vh] rounded-xl overflow-hidden bg-[#040915] flex items-center justify-center">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentScene.id}
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0, scale: 1.015 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.99 }}
                  transition={{ duration: reducedMotion ? 0.15 : 0.65, ease: [0.16, 1, 0.3, 1] }}
                  className="w-full h-full flex items-center justify-center"
                >
                  {missingAssets[currentScene.id] ? (
                    <div className="p-6 text-center space-y-2 max-w-lg">
                      <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
                      <p className="text-sm font-bold text-amber-300">
                        Aset Visual Resmi Tidak Ditemukan (Tanpa Pengganti Placeholder)
                      </p>
                      <p className="text-xs font-mono text-slate-300 break-all">
                        Path: {currentScene.imageUrl}
                      </p>
                    </div>
                  ) : (
                    <img
                      src={currentScene.imageUrl}
                      alt={currentScene.label}
                      decoding="async"
                      onError={() =>
                        setMissingAssets((prev) => ({ ...prev, [currentScene.id]: true }))
                      }
                      className="w-full h-full object-contain select-none"
                    />
                  )}
                </motion.div>
              </AnimatePresence>

              {/* Subtle Top-Right Scene Indicator */}
              <div className="absolute top-3 right-3 flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#040C1C]/85 px-2.5 py-1 text-[11px] font-semibold text-slate-200 backdrop-blur-sm">
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Scene {activeSceneIdx + 1} / {OFFICIAL_OPENING_SCENES.length}
                </span>
              </div>
            </div>

            {/* Scene Selector & Thumbnail Strip (Both Official Images Selectable) */}
            <div className="mt-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-1">
              <div className="text-left min-w-0">
                <p className="text-xs font-bold text-white truncate">{currentScene.label}</p>
                <p className="text-[11px] text-slate-400 truncate">{currentScene.caption}</p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {OFFICIAL_OPENING_SCENES.map((scene, idx) => (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => {
                      setActiveSceneIdx(idx);
                      setIsAutoCycling(false);
                    }}
                    className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                      activeSceneIdx === idx
                        ? 'border-emerald-400 bg-blue-600/30 text-white'
                        : 'border-slate-700 bg-[#040C1C] text-slate-300 hover:border-blue-500/60'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="hidden md:inline">{scene.label}</span>
                    <span className="md:hidden">Visual {idx + 1}</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setIsAutoCycling((v) => !v)}
                  aria-label={isAutoCycling ? 'Jeda rotasi visual' : 'Putar rotasi visual'}
                  className="rounded-lg border border-slate-700 bg-[#040C1C] p-1.5 text-slate-300 hover:text-white cursor-pointer"
                >
                  {isAutoCycling ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* 4 Division Pillars Reveal */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: step >= 1 ? 1 : 0 }}
            transition={{ duration: reducedMotion ? 0.15 : 0.45 }}
            className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-left"
          >
            {[
              { name: 'GJTV TELEVISIÓN HD', sub: 'Penyiaran, Berita & Film' },
              { name: 'GJ STUDIO & AI', sub: 'Desain, 3D & Master Studio' },
              { name: 'FINANCE, GOVA & GENMART', sub: 'Ekonomi, Mobilitas & Niaga' },
              { name: 'HEALTH & ALAM NUSANTARA', sub: 'Kesehatan & Konservasi Dunia' },
            ].map((item) => (
              <div
                key={item.name}
                className="rounded-xl border border-slate-800 bg-[#0B1A33]/90 px-3 py-2.5 backdrop-blur-sm"
              >
                <p className="text-[11px] font-bold text-blue-300 truncate">{item.name}</p>
                <p className="text-[11px] text-slate-400 mt-0.5 truncate">{item.sub}</p>
              </div>
            ))}
          </motion.div>
        </div>

        {/* Bottom CTA Row */}
        <motion.div
          initial={reducedMotion ? { opacity: 1 } : { y: 10, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.25, duration: 0.4 }}
          className="relative z-10 w-full max-w-6xl flex flex-col sm:flex-row items-center justify-between gap-3 pt-2 border-t border-slate-800/80"
        >
          <p className="text-[11px] text-slate-400 text-center sm:text-left">
            {step >= 2
              ? '“YOUR WORLD, YOUR STORY, YOUR TELEVISION.” — PT GENVAR WORLD International'
              : 'Memverifikasi integritas aset visual & modul ekosistem PT GENVAR WORLD...'}
          </p>

          <button
            type="button"
            onClick={handleEnter}
            style={{ backgroundColor: theme.buttonColor || '#2563EB' }}
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-bold text-white hover:opacity-95 transition-opacity cursor-pointer shadow-lg shadow-blue-600/30 whitespace-nowrap"
          >
            <Play className="w-4 h-4" />
            <span>{w.buttonText || 'Masuk ke Ekosistem PT GENVAR WORLD'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
