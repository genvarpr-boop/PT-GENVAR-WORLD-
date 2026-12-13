import React from 'react';
import {
  ArrowLeftRight,
  Atom,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Bot,
  Box,
  Briefcase,
  Building2,
  Calculator,
  Car,
  Cloud,
  CloudSun,
  Cpu,
  Crown,
  Factory,
  FileText,
  Gavel,
  Globe,
  GraduationCap,
  HandHeart,
  Handshake,
  HardHat,
  Landmark,
  Languages,
  Lightbulb,
  MessageSquare,
  Orbit,
  PawPrint,
  Plane,
  ScrollText,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Siren,
  Sparkles,
  Sprout,
  Stethoscope,
  Store,
  Ticket,
  Trees,
  TrendingUp,
  Trophy,
  Truck,
  Users,
  UsersRound,
  Utensils,
  Wallet,
  Wheat,
  Zap,
} from 'lucide-react';
import { auth } from '../../lib/firebase.ts';

export async function megaApiFetch<T = unknown>(
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body && typeof options.body === 'string') {
    headers.set('Content-Type', 'application/json');
  }
  const user = auth?.currentUser;
  if (user) {
    try {
      const token = await user.getIdToken();
      if (token) headers.set('Authorization', `Bearer ${token}`);
    } catch {
      // Optional auth fallback
    }
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request error (${res.status})`);
  }
  return data as T;
}

export function formatIdr(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export const MEGA_ROLE_LABELS: Record<string, string> = {
  super_admin: '1. Super Admin (Pemilik Utama)',
  direktur: '2. Direktur PT GENVAR WORLD',
  admin_genvar_world: '3. Admin PT GENVAR WORLD',
  admin_gjtv: '3b. Admin GJTV TELEVISIÓN HD',
  admin_modul: '3c. Admin Modul',
  manager: '4. Manager Divisi',
  staff: '5. Staff Operasional',
  partner: '6. Partner Strategis',
  mitra: '7. Mitra / Penjual / Kreator',
  member: '8. Member Terdaftar',
  moderator: 'Moderator Konten',
  editor: 'Editor Redaksi',
  user: '9. Pengguna Standar',
  pengunjung: '9b. Pengunjung',
};

export function MegaModuleIcon({
  iconKey,
  customIconUrl,
  className = 'w-5 h-5',
}: {
  iconKey: string;
  customIconUrl?: string;
  className?: string;
}) {
  if (customIconUrl) {
    return React.createElement('img', {
      src: customIconUrl,
      alt: iconKey,
      className: `${className} rounded object-cover`,
    });
  }
  const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
    graduation_cap: GraduationCap,
    stethoscope: Stethoscope,
    plane: Plane,
    utensils: Utensils,
    store: Store,
    briefcase: Briefcase,
    landmark: Landmark,
    building_2: Building2,
    car: Car,
    paw_print: PawPrint,
    sprout: Sprout,
    cpu: Cpu,
    trophy: Trophy,
    ticket: Ticket,
    users: Users,
    cloud: Cloud,
    bot: Bot,
    shield_check: ShieldCheck,
    scroll_text: ScrollText,
    orbit: Orbit,
    crown: Crown,
    cloud_sun: CloudSun,
    zap: Zap,
    lightbulb: Lightbulb,
    hard_hat: HardHat,
    factory: Factory,
    truck: Truck,
    wheat: Wheat,
    users_round: UsersRound,
    trees: Trees,
    hand_heart: HandHeart,
    wallet: Wallet,
    trending_up: TrendingUp,
    gavel: Gavel,
    handshake: Handshake,
    globe: Globe,
    box: Box,
    message_square: MessageSquare,
    bar_chart_3: BarChart3,
    book_open: BookOpen,
    calculator: Calculator,
    search: Search,
    languages: Languages,
    shield_alert: ShieldAlert,
    atom: Atom,
    arrow_left_right: ArrowLeftRight,
    ship: Ship,
    file_text: FileText,
    siren: Siren,
    badge_check: BadgeCheck,
  };
  const IconComp = iconMap[iconKey] || Sparkles;
  return React.createElement(IconComp, { className });
}
