import React, { useState } from 'react';
import { motion } from 'motion/react';
import { Sparkles, X } from 'lucide-react';
import type { BeautyMotionPreset, BeautyMotionSpeed, BeautySettingsItem } from '../../types/ecosystem.ts';

export function formatIdr(value: number): string {
  return `Rp ${Math.max(0, Math.round(value || 0)).toLocaleString('id-ID')}`;
}

export function getMotionDuration(speed: BeautyMotionSpeed, enabled: boolean): number {
  if (!enabled) return 0;
  if (speed === 'fast') return 0.22;
  if (speed === 'slow') return 0.65;
  return 0.4;
}

export const BeautyStudioLogo: React.FC<{
  settings: BeautySettingsItem;
  size?: number;
  lightText?: boolean;
}> = ({ settings, size = 38, lightText = false }) => {
  const animated = settings.motionEnabled;
  return (
    <div className="flex items-center gap-2.5 min-w-0">
      {settings.logoUrl ? (
        <img
          src={settings.logoUrl}
          alt={settings.brandName}
          style={{ width: size, height: size }}
          className="rounded-xl object-contain bg-white border border-slate-200 p-0.5 shrink-0 shadow-xs"
        />
      ) : (
        <motion.svg
          width={size}
          height={size}
          viewBox="0 0 64 64"
          fill="none"
          className="shrink-0"
          animate={animated ? { rotate: [0, 2, -2, 0] } : undefined}
          transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
        >
          <defs>
            <linearGradient id="beautyHeaderGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={settings.royalBlueColor || '#1D4ED8'} />
              <stop offset="55%" stopColor={settings.elegantPurpleColor || '#7C3AED'} />
              <stop offset="100%" stopColor={settings.softPinkColor || '#F472B6'} />
            </linearGradient>
          </defs>
          <rect width="64" height="64" rx="18" fill="url(#beautyHeaderGrad)" />
          <circle cx="32" cy="32" r="21" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
          <path
            d="M32 13L36.5 25.5L49 30L36.5 34.5L32 47L27.5 34.5L15 30L27.5 25.5L32 13Z"
            fill="#FFFFFF"
          />
          <circle cx="46" cy="18" r="3.2" fill={settings.softPinkColor || '#F472B6'} stroke="#FFFFFF" strokeWidth="1.3" />
        </motion.svg>
      )}
      <div className="min-w-0 leading-tight">
        <p
          className={`text-sm font-serif font-bold tracking-wide truncate ${
            lightText ? 'text-white' : 'text-slate-900'
          }`}
        >
          {settings.brandName || 'GENVAR BEAUTY STUDIO'}
        </p>
        <p
          className={`text-[10px] font-semibold uppercase tracking-[0.16em] truncate ${
            lightText ? 'text-pink-200' : 'text-blue-700'
          }`}
        >
          {settings.tagline || 'THE COMPLETE WORLD OF BEAUTY'}
        </p>
      </div>
    </div>
  );
};

export const BeautyMascotStage: React.FC<{
  settings: BeautySettingsItem;
  onConsultAi?: () => void;
}> = ({ settings, onConsultAi }) => {
  if (!settings.mascotEnabled) return null;
  const speedSec = settings.motionSpeed === 'fast' ? 2.4 : settings.motionSpeed === 'slow' ? 5.2 : 3.6;

  return (
    <motion.div
      animate={settings.motionEnabled ? { y: [0, -6, 0] } : undefined}
      transition={{ duration: speedSec, repeat: Infinity, ease: 'easeInOut' }}
      className="flex items-center gap-3 rounded-2xl border border-blue-200/80 bg-white/90 backdrop-blur-md px-3.5 py-2.5 shadow-sm"
    >
      <svg width="46" height="46" viewBox="0 0 64 64" fill="none" className="shrink-0">
        <defs>
          <linearGradient id="auraOrb" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={settings.electricBlueColor || '#2563EB'} />
            <stop offset="60%" stopColor={settings.elegantPurpleColor || '#7C3AED'} />
            <stop offset="100%" stopColor={settings.softPinkColor || '#F472B6'} />
          </linearGradient>
        </defs>
        <circle cx="32" cy="34" r="24" fill="url(#auraOrb)" />
        <ellipse cx="32" cy="34" rx="16" ry="14" fill="#FFFFFF" />
        <circle cx="26" cy="33" r="2.4" fill="#1E293B" />
        <circle cx="38" cy="33" r="2.4" fill="#1E293B" />
        <circle cx="22.5" cy="37" r="2.5" fill="#F472B6" opacity="0.7" />
        <circle cx="41.5" cy="37" r="2.5" fill="#F472B6" opacity="0.7" />
        <path d="M28 38C29.5 40 34.5 40 36 38" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        <path d="M32 6L34.2 12L40 14L34.2 16L32 22L29.8 16L24 14L29.8 12L32 6Z" fill="#FDE68A" />
      </svg>
      <div className="min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
          Maskot Digital · {settings.mascotName || 'AURA BELLA'}
        </p>
        <p className="text-xs text-slate-600 line-clamp-1">
          Siap bantu rutinitas skincare, alat salon & desain kecantikan Anda.
        </p>
      </div>
      {onConsultAi && (
        <button
          type="button"
          onClick={onConsultAi}
          className="ml-auto shrink-0 whitespace-nowrap rounded-lg bg-blue-700 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-blue-600 cursor-pointer"
        >
          Tanya Beauty AI
        </button>
      )}
    </motion.div>
  );
};

export const BeautyMotionCard: React.FC<{
  children: React.ReactNode;
  className?: string;
  motionEnabled: boolean;
  tiltEnabled: boolean;
  preset?: BeautyMotionPreset;
}> = ({ children, className = '', motionEnabled, tiltEnabled }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!motionEnabled || !tiltEnabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 5, ry: x * 5 });
  };

  const reset = () => setTilt({ rx: 0, ry: 0 });

  return (
    <motion.div
      onMouseMove={handleMove}
      onMouseLeave={reset}
      animate={
        motionEnabled
          ? { rotateX: tilt.rx, rotateY: tilt.ry }
          : { rotateX: 0, rotateY: 0 }
      }
      whileHover={motionEnabled ? { y: -3 } : undefined}
      transition={{ type: 'spring', stiffness: 260, damping: 22 }}
      style={{ transformStyle: 'preserve-3d' }}
      className={className}
    >
      {children}
    </motion.div>
  );
};

export const BeautyIntroOverlay: React.FC<{
  settings: BeautySettingsItem;
  onClose: () => void;
}> = ({ settings, onClose }) => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/90 backdrop-blur-md p-6"
    >
      <div className="relative max-w-lg w-full rounded-3xl border border-blue-400/30 bg-gradient-to-br from-[#0B1A33] via-[#1D4ED8]/90 to-[#7C3AED]/90 p-8 text-center text-white shadow-2xl space-y-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 rounded-lg bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
          aria-label="Tutup intro"
        >
          <X className="w-4 h-4" />
        </button>

        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
          className="mx-auto w-20 h-20 rounded-2xl bg-white/15 border border-white/30 flex items-center justify-center"
        >
          <Sparkles className="w-10 h-10 text-pink-200" />
        </motion.div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-pink-200">
            {settings.parentCompany}
          </p>
          <h2 className="text-3xl font-serif font-bold tracking-tight">
            {settings.brandName}
          </h2>
          <p className="text-sm font-medium text-blue-100">{settings.tagline}</p>
          <p className="text-xs italic text-pink-100/90">{settings.slogan}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center rounded-xl bg-white px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-blue-900 hover:bg-pink-50 cursor-pointer"
        >
          Masuk ke GENVAR BEAUTY STUDIO
        </button>
      </div>
    </motion.div>
  );
};
