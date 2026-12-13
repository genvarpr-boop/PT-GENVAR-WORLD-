import React from 'react';
import {
  BadgeCheck,
  Briefcase,
  CheckCircle2,
  Crown,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  MembershipTierCode,
  ProfileBadgeItem,
  VerifiedBadgeCode,
} from '../../types/ecosystem.ts';

export const BADGE_STYLE_MAP: Record<
  VerifiedBadgeCode,
  {
    label: string;
    ringClass: string;
    textClass: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  blue_verified: {
    label: 'Blue Verified',
    ringClass: 'border-blue-500/60 bg-blue-950/75 text-blue-200',
    textClass: 'text-blue-400',
    icon: BadgeCheck,
  },
  gold_premium: {
    label: 'Gold Premium',
    ringClass: 'border-amber-500/60 bg-amber-950/70 text-amber-200',
    textClass: 'text-amber-400',
    icon: Crown,
  },
  green_official: {
    label: 'Green Official',
    ringClass: 'border-emerald-500/60 bg-emerald-950/70 text-emerald-200',
    textClass: 'text-emerald-400',
    icon: CheckCircle2,
  },
  creator: {
    label: 'Creator',
    ringClass: 'border-cyan-500/60 bg-cyan-950/70 text-cyan-200',
    textClass: 'text-cyan-400',
    icon: Sparkles,
  },
  business: {
    label: 'Business',
    ringClass: 'border-indigo-500/60 bg-indigo-950/70 text-indigo-200',
    textClass: 'text-indigo-400',
    icon: Briefcase,
  },
  admin: {
    label: 'Admin',
    ringClass: 'border-rose-500/60 bg-rose-950/70 text-rose-200',
    textClass: 'text-rose-400',
    icon: ShieldCheck,
  },
};

export const AVATAR_FRAME_STYLES: Record<string, { label: string; borderClass: string }> = {
  neon_royal_blue: {
    label: 'Neon Royal Blue',
    borderClass: 'ring-4 ring-blue-500 shadow-[0_0_28px_rgba(37,99,235,0.65)]',
  },
  emerald_matrix: {
    label: 'Emerald Matrix',
    borderClass: 'ring-4 ring-emerald-400 shadow-[0_0_28px_rgba(16,185,129,0.65)]',
  },
  hologram_crown: {
    label: 'Hologram Crown',
    borderClass: 'ring-4 ring-cyan-400 shadow-[0_0_32px_rgba(34,211,238,0.7)]',
  },
  vip_gold_aurora: {
    label: 'VIP Gold Aurora',
    borderClass: 'ring-4 ring-amber-400 shadow-[0_0_32px_rgba(251,191,36,0.65)]',
  },
  corporate_platinum: {
    label: 'Corporate Platinum',
    borderClass: 'ring-4 ring-indigo-400 shadow-[0_0_28px_rgba(99,102,241,0.6)]',
  },
  creator_prism: {
    label: 'Creator Prism',
    borderClass: 'ring-4 ring-teal-400 shadow-[0_0_28px_rgba(45,212,191,0.6)]',
  },
};

export const BANNER_THEME_BG: Record<string, { label: string; gradient: string }> = {
  neon_royal_emerald: {
    label: 'Neon Royal + Emerald',
    gradient: 'radial-gradient(circle at 20% 30%, rgba(37,99,235,0.45), transparent 55%), radial-gradient(circle at 82% 70%, rgba(16,185,129,0.38), #040712 80%)',
  },
  cyber_horizon: {
    label: 'Cyber Horizon Blue',
    gradient: 'linear-gradient(135deg, #040712 0%, #0e2a66 50%, #064e3b 100%)',
  },
  obsidian_gold: {
    label: 'Obsidian Gold VIP',
    gradient: 'radial-gradient(circle at 75% 25%, rgba(245,158,11,0.35), transparent 52%), linear-gradient(135deg, #040712 0%, #172554 100%)',
  },
  emerald_aurora: {
    label: 'Emerald Aurora',
    gradient: 'radial-gradient(circle at 50% 30%, rgba(16,185,129,0.42), transparent 60%), #040712',
  },
};

export const MEMBERSHIP_TIER_DISPLAY: Record<
  MembershipTierCode,
  { name: string; colorClass: string }
> = {
  FREE_MEMBER: { name: 'FREE MEMBER', colorClass: 'text-slate-300 border-slate-700 bg-slate-900/70' },
  GENVAR_MEMBER: { name: 'GENVAR MEMBER', colorClass: 'text-blue-200 border-blue-500/50 bg-blue-950/60' },
  GENVAR_PREMIUM: { name: 'GENVAR PREMIUM', colorClass: 'text-emerald-200 border-emerald-500/50 bg-emerald-950/60' },
  GENVAR_VIP: { name: 'GENVAR VIP', colorClass: 'text-amber-200 border-amber-500/60 bg-amber-950/60' },
  GENVAR_BUSINESS: { name: 'GENVAR BUSINESS', colorClass: 'text-indigo-200 border-indigo-500/60 bg-indigo-950/60' },
  GENVAR_CREATOR: { name: 'GENVAR CREATOR', colorClass: 'text-cyan-200 border-cyan-500/60 bg-cyan-950/60' },
};

export const VerifiedBadgeStrip: React.FC<{
  badges: ProfileBadgeItem[];
  compact?: boolean;
}> = ({ badges, compact = false }) => {
  const active = badges.filter((b) => b.isActive);
  if (active.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {active.map((b) => {
        const cfg = BADGE_STYLE_MAP[b.badgeCode] || BADGE_STYLE_MAP.blue_verified;
        const Icon = cfg.icon;
        return (
          <span
            key={b.id || b.badgeCode}
            title={`${cfg.label} (Disetujui Admin: ${b.grantedByAdminEmail || 'PT GENVAR WORLD'})`}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold whitespace-nowrap ${cfg.ringClass}`}
          >
            <Icon className={`w-3 h-3 ${cfg.textClass}`} />
            {!compact && <span>{b.label || cfg.label}</span>}
          </span>
        );
      })}
    </div>
  );
};
