import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Plus,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import type {
  MasterStudioColorTheme,
  MasterStudioConfigItem,
  MasterStudioPageSectionItem,
} from '../../types/ecosystem.ts';
import { playInteractiveSfx } from '../../components/AudioMotionEngine.tsx';

interface ThemeFontPagePanelProps {
  section: 'theme' | 'page_designer' | 'fonts' | 'buttons' | 'effects_3d';
  draft: MasterStudioConfigItem;
  onChange: (updater: (prev: MasterStudioConfigItem) => MasterStudioConfigItem) => void;
}

const THEME_PRESETS: Array<{
  id: MasterStudioColorTheme['preset'];
  label: string;
  colors: Partial<MasterStudioColorTheme>;
}> = [
  {
    id: 'futuristic_3d',
    label: 'Futuristic 3D Royal (Resmi)',
    colors: {
      primaryColor: '#2563EB',
      secondaryColor: '#10B981',
      buttonColor: '#2563EB',
      textColor: '#F1F5F9',
      backgroundColor: '#071224',
      navColor: '#071224',
      sidebarColor: '#071224',
      footerColor: '#071224',
      glowColor: '#38BDF8',
    },
  },
  {
    id: 'dark',
    label: 'Dark Obsidian Pro',
    colors: {
      primaryColor: '#3B82F6',
      secondaryColor: '#22C55E',
      buttonColor: '#1D4ED8',
      textColor: '#F8FAFC',
      backgroundColor: '#05080F',
      navColor: '#090E1A',
      sidebarColor: '#090E1A',
      footerColor: '#05080F',
      glowColor: '#60A5FA',
    },
  },
  {
    id: 'light',
    label: 'Light Executive Crisp',
    colors: {
      primaryColor: '#1D4ED8',
      secondaryColor: '#059669',
      buttonColor: '#1D4ED8',
      textColor: '#E2E8F0',
      backgroundColor: '#0F172A',
      navColor: '#1E293B',
      sidebarColor: '#0F172A',
      footerColor: '#0F172A',
      glowColor: '#38BDF8',
    },
  },
  {
    id: 'neon',
    label: 'Cyber Neon Pulse',
    colors: {
      primaryColor: '#06B6D4',
      secondaryColor: '#A855F7',
      buttonColor: '#06B6D4',
      textColor: '#ECFEFF',
      backgroundColor: '#050816',
      navColor: '#090D24',
      sidebarColor: '#070B1E',
      footerColor: '#050816',
      glowColor: '#22D3EE',
    },
  },
  {
    id: 'luxury_gold',
    label: 'Luxury Gold Sovereign',
    colors: {
      primaryColor: '#D97706',
      secondaryColor: '#FBBF24',
      buttonColor: '#B45309',
      textColor: '#FEF3C7',
      backgroundColor: '#0B101D',
      navColor: '#111827',
      sidebarColor: '#0D1322',
      footerColor: '#0B101D',
      glowColor: '#F59E0B',
    },
  },
  {
    id: 'cyber_tech',
    label: 'Cyber Technology Emerald',
    colors: {
      primaryColor: '#10B981',
      secondaryColor: '#3B82F6',
      buttonColor: '#059669',
      textColor: '#ECFDF5',
      backgroundColor: '#041218',
      navColor: '#071B24',
      sidebarColor: '#061720',
      footerColor: '#041218',
      glowColor: '#34D399',
    },
  },
  {
    id: 'glassmorphism',
    label: 'Glassmorphism Ice',
    colors: {
      primaryColor: '#38BDF8',
      secondaryColor: '#818CF8',
      buttonColor: '#0284C7',
      textColor: '#F8FAFC',
      backgroundColor: '#09152B',
      navColor: '#0D1E3A',
      sidebarColor: '#0A1830',
      footerColor: '#09152B',
      glowColor: '#7DD3FC',
    },
  },
];

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16) || 0;
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360 / 360;
  const sn = Math.max(0, Math.min(100, s)) / 100;
  const ln = Math.max(0, Math.min(100, l)) / 100;
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return rgbToHex(v, v, v);
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const hue2rgb = (t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  return rgbToHex(
    Math.round(hue2rgb(hn + 1 / 3) * 255),
    Math.round(hue2rgb(hn) * 255),
    Math.round(hue2rgb(hn - 1 / 3) * 255)
  );
}

export const ThemeFontPagePanel: React.FC<ThemeFontPagePanelProps> = ({
  section,
  draft,
  onChange,
}) => {
  const theme = draft.colorThemeJson;
  const typo = draft.typographyJson;
  const btn = draft.buttonIconJson;
  const fx = draft.effects3dJson;
  const pages = draft.pageSectionsJson || {};

  const [selectedColorKey, setSelectedColorKey] = useState<
    keyof Omit<MasterStudioColorTheme, 'preset'>
  >('primaryColor');
  const [selectedPageName, setSelectedPageName] = useState('Homepage');
  const [newSectionLabel, setNewSectionLabel] = useState('');

  if (section === 'theme') {
    const currentHex = theme[selectedColorKey] || '#2563EB';
    const rgb = hexToRgb(currentHex);
    const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

    const setHex = (nextHex: string) => {
      onChange((prev) => ({
        ...prev,
        colorThemeJson: {
          ...prev.colorThemeJson,
          preset: 'custom',
          [selectedColorKey]: nextHex,
        },
      }));
    };

    const colorSlots: Array<{ key: keyof Omit<MasterStudioColorTheme, 'preset'>; label: string }> = [
      { key: 'primaryColor', label: 'Warna Utama' },
      { key: 'secondaryColor', label: 'Warna Sekunder' },
      { key: 'buttonColor', label: 'Warna Tombol' },
      { key: 'textColor', label: 'Warna Teks' },
      { key: 'menuColor', label: 'Warna Menu' },
      { key: 'navColor', label: 'Warna Navigasi' },
      { key: 'sidebarColor', label: 'Warna Sidebar' },
      { key: 'footerColor', label: 'Warna Footer' },
      { key: 'backgroundColor', label: 'Warna Background' },
      { key: 'iconColor', label: 'Warna Ikon' },
      { key: 'borderColor', label: 'Warna Border' },
      { key: 'glowColor', label: 'Warna Glow' },
      { key: 'animationColor', label: 'Warna Animasi' },
    ];

    return (
      <div className="space-y-5 text-xs">
        <div>
          <h2 className="text-base font-bold text-white">4. Master Color & Theme Editor (HEX · RGB · HSL)</h2>
          <p className="text-xs text-slate-400">
            Pilih preset tema global atau atur 13 slot warna secara presisi menggunakan HEX, RGB, dan HSL.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {THEME_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() =>
                onChange((prev) => ({
                  ...prev,
                  colorThemeJson: {
                    ...prev.colorThemeJson,
                    ...p.colors,
                    preset: p.id,
                  },
                }))
              }
              className={`px-3 py-2 rounded-xl border font-semibold cursor-pointer ${
                theme.preset === p.id
                  ? 'border-blue-500 bg-blue-600 text-white'
                  : 'border-slate-700 bg-[#071224] text-slate-300 hover:border-slate-500'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#071224] p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {colorSlots.map((slot) => (
              <button
                key={slot.key}
                onClick={() => setSelectedColorKey(slot.key)}
                className={`rounded-xl border p-2.5 text-left flex items-center gap-2.5 cursor-pointer ${
                  selectedColorKey === slot.key
                    ? 'border-cyan-400 bg-slate-900'
                    : 'border-slate-800 bg-[#0B1A33]/70'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-lg border border-white/20 shrink-0"
                  style={{ backgroundColor: theme[slot.key] }}
                />
                <div className="min-w-0">
                  <p className="font-semibold text-white truncate">{slot.label}</p>
                  <p className="text-[10px] font-mono-tabular text-slate-400 uppercase">
                    {theme[slot.key]}
                  </p>
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-bold text-white">
                Inspektor Warna: {colorSlots.find((s) => s.key === selectedColorKey)?.label}
              </p>
              <input
                type="color"
                value={currentHex}
                onChange={(e) => setHex(e.target.value)}
                className="w-10 h-8 rounded border border-slate-700 bg-transparent cursor-pointer"
              />
            </div>

            <div>
              <label className="block text-[10px] text-slate-400 mb-1">HEX</label>
              <input
                type="text"
                value={currentHex}
                onChange={(e) => {
                  if (/^#[0-9a-fA-F]{0,6}$/.test(e.target.value)) {
                    setHex(e.target.value);
                  }
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2.5 py-1.5 font-mono-tabular text-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(['r', 'g', 'b'] as const).map((ch) => (
                <div key={ch}>
                  <label className="block text-[10px] text-slate-400 uppercase">RGB {ch}</label>
                  <input
                    type="number"
                    min={0}
                    max={255}
                    value={rgb[ch]}
                    onChange={(e) => {
                      const next = { ...rgb, [ch]: Number(e.target.value) };
                      setHex(rgbToHex(next.r, next.g, next.b));
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2 py-1 font-mono-tabular text-white"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-slate-400">HSL H (°)</label>
                <input
                  type="number"
                  min={0}
                  max={360}
                  value={hsl.h}
                  onChange={(e) => setHex(hslToHex(Number(e.target.value), hsl.s, hsl.l))}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2 py-1 font-mono-tabular text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400">HSL S (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={hsl.s}
                  onChange={(e) => setHex(hslToHex(hsl.h, Number(e.target.value), hsl.l))}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2 py-1 font-mono-tabular text-white"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-400">HSL L (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={hsl.l}
                  onChange={(e) => setHex(hslToHex(hsl.h, hsl.s, Number(e.target.value)))}
                  className="w-full rounded-lg border border-slate-700 bg-[#0B1A33] px-2 py-1 font-mono-tabular text-white"
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'page_designer') {
    const allPages = [
      'Homepage',
      'Login',
      'Register',
      'Dashboard',
      'Company Profile',
      'Services',
      'Products',
      'Promo',
      'Drama & Movie',
      'GENVAR CONNECT',
      'GENVAR STUDIO',
      'Contact',
      'Help',
      'Footer',
    ];
    const currentSections: MasterStudioPageSectionItem[] = pages[selectedPageName] || [
      { id: `${selectedPageName.toLowerCase()}_main`, label: `Bagian Utama ${selectedPageName}`, visible: true, layoutMode: 'grid', spacingPx: 20 },
    ];

    const updateSections = (nextList: MasterStudioPageSectionItem[]) => {
      onChange((prev) => ({
        ...prev,
        pageSectionsJson: {
          ...(prev.pageSectionsJson || {}),
          [selectedPageName]: nextList,
        },
      }));
    };

    const moveSec = (idx: number, dir: -1 | 1) => {
      const next = [...currentSections];
      const tgt = idx + dir;
      if (tgt < 0 || tgt >= next.length) return;
      [next[idx], next[tgt]] = [next[tgt], next[idx]];
      updateSections(next);
    };

    return (
      <div className="space-y-4 text-xs">
        <div>
          <h2 className="text-base font-bold text-white">9. Page Designer (14 Halaman Resmi Ekosistem)</h2>
          <p className="text-xs text-slate-400">
            Atur urutan section, tampil/sembunyikan blok, mode tata letak, jarak, serta tambah atau hapus bagian per halaman.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {allPages.map((p) => (
            <button
              key={p}
              onClick={() => setSelectedPageName(p)}
              className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
                selectedPageName === p ? 'bg-blue-600 text-white' : 'bg-[#071224] text-slate-300'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="space-y-2.5">
          {currentSections.map((sec, idx) => (
            <div
              key={sec.id}
              className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-[200px]">
                <button
                  onClick={() =>
                    updateSections(
                      currentSections.map((s) => (s.id === sec.id ? { ...s, visible: !s.visible } : s))
                    )
                  }
                  className={`p-1.5 rounded-lg border cursor-pointer ${
                    sec.visible ? 'border-emerald-600 text-emerald-300' : 'border-slate-700 text-slate-500'
                  }`}
                >
                  {sec.visible ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
                <div>
                  <p className="font-bold text-white">{sec.label}</p>
                  <p className="text-[10px] text-slate-400">
                    Layout: {sec.layoutMode} · Jarak: {sec.spacingPx}px
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={sec.layoutMode}
                  onChange={(e) =>
                    updateSections(
                      currentSections.map((s) =>
                        s.id === sec.id
                          ? { ...s, layoutMode: e.target.value as MasterStudioPageSectionItem['layoutMode'] }
                          : s
                      )
                    )
                  }
                  className="rounded-lg border border-slate-700 bg-[#0B1A33] px-2 py-1 text-white"
                >
                  <option value="grid">Grid</option>
                  <option value="banner">Banner Penuh</option>
                  <option value="split">Split 2 Kolom</option>
                  <option value="compact">Compact</option>
                </select>
                <input
                  type="number"
                  min={8}
                  max={64}
                  value={sec.spacingPx}
                  onChange={(e) =>
                    updateSections(
                      currentSections.map((s) =>
                        s.id === sec.id ? { ...s, spacingPx: Number(e.target.value) || 16 } : s
                      )
                    )
                  }
                  className="w-16 rounded-lg border border-slate-700 bg-[#0B1A33] px-2 py-1 text-white"
                />
                <button
                  onClick={() => moveSec(idx, -1)}
                  className="p-1.5 rounded-lg border border-slate-700 text-slate-300 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => moveSec(idx, 1)}
                  className="p-1.5 rounded-lg border border-slate-700 text-slate-300 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => updateSections(currentSections.filter((s) => s.id !== sec.id))}
                  className="p-1.5 rounded-lg border border-red-800/60 text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            value={newSectionLabel}
            onChange={(e) => setNewSectionLabel(e.target.value)}
            placeholder={`Tambah section baru di ${selectedPageName}...`}
            className="flex-1 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-white"
          />
          <button
            onClick={() => {
              if (!newSectionLabel.trim()) return;
              updateSections([
                ...currentSections,
                {
                  id: `sec_${Date.now()}`,
                  label: newSectionLabel.trim(),
                  visible: true,
                  layoutMode: 'grid',
                  spacingPx: 20,
                },
              ]);
              setNewSectionLabel('');
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 font-bold text-white cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Tambah Bagian
          </button>
        </div>
      </div>
    );
  }

  if (section === 'fonts') {
    return (
      <div className="space-y-4 text-xs">
        <div>
          <h2 className="text-base font-bold text-white">10. Master Font & Typography Editor</h2>
          <p className="text-xs text-slate-400">
            Atur jenis font global, ukuran, ketebalan, spasi huruf, tinggi baris, warna, neon glow, dan gradien teks.
          </p>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-4 space-y-3">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Keluarga Font</label>
              <select
                value={typo.fontFamily}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    typographyJson: { ...prev.typographyJson, fontFamily: e.target.value },
                  }))
                }
                className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
              >
                <option value="Inter, system-ui, sans-serif">Inter Modern Sans (Default)</option>
                <option value="'Space Grotesk', sans-serif">Space Grotesk Futuristic</option>
                <option value="'Plus Jakarta Sans', sans-serif">Plus Jakarta Sans</option>
                <option value="'JetBrains Mono', monospace">JetBrains Tech Mono</option>
                <option value="'Playfair Display', serif">Playfair Luxury Editorial</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400">
                  Ukuran Dasar: {typo.baseSizePx}px
                </label>
                <input
                  type="range"
                  min={12}
                  max={20}
                  value={typo.baseSizePx}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      typographyJson: { ...prev.typographyJson, baseSizePx: Number(e.target.value) },
                    }))
                  }
                  className="w-full accent-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400">
                  Spasi Huruf: {typo.letterSpacingEm}em
                </label>
                <input
                  type="range"
                  min={-0.04}
                  max={0.2}
                  step={0.01}
                  value={typo.letterSpacingEm}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      typographyJson: {
                        ...prev.typographyJson,
                        letterSpacingEm: Number(e.target.value),
                      },
                    }))
                  }
                  className="w-full accent-emerald-500"
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-4 pt-2">
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={typo.textShadowEnabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      typographyJson: {
                        ...prev.typographyJson,
                        textShadowEnabled: e.target.checked,
                      },
                    }))
                  }
                />
                Bayangan Teks
              </label>
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={typo.neonTextEnabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      typographyJson: {
                        ...prev.typographyJson,
                        neonTextEnabled: e.target.checked,
                      },
                    }))
                  }
                />
                Teks Neon Glow
              </label>
              <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={typo.gradientTextEnabled}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      typographyJson: {
                        ...prev.typographyJson,
                        gradientTextEnabled: e.target.checked,
                      },
                    }))
                  }
                />
                Teks Gradien Biru-Emerald
              </label>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#071224] p-5 flex flex-col justify-center">
            <p className="text-[10px] uppercase tracking-widest text-slate-400 mb-2">Pratinjau Tipografi</p>
            <h3
              style={{
                fontFamily: typo.fontFamily,
                letterSpacing: `${typo.letterSpacingEm}em`,
                textShadow: typo.neonTextEnabled ? `0 0 18px ${theme.glowColor}` : undefined,
              }}
              className={`text-2xl font-extrabold ${
                typo.gradientTextEnabled
                  ? 'bg-gradient-to-r from-blue-400 to-emerald-400 bg-clip-text text-transparent'
                  : 'text-white'
              }`}
            >
              PT GENVAR WORLD — ONE WORLD. ONE VISION.
            </h3>
            <p
              style={{
                fontFamily: typo.fontFamily,
                fontSize: `${typo.baseSizePx}px`,
                lineHeight: typo.lineHeight,
              }}
              className="text-slate-300 mt-2"
            >
              Tampilan profesional & futuristik yang nyaman dibaca di Android, iPhone, Tablet, maupun Komputer.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'buttons') {
    return (
      <div className="space-y-4 text-xs">
        <div>
          <h2 className="text-base font-bold text-white">11. Button & Icon Customizer + Click Audio</h2>
          <p className="text-xs text-slate-400">
            Atur bentuk tombol, radius sudut, warna tombol, efek hover/klik, dan aktifkan suara interaksi.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-2xl border border-slate-800 bg-[#071224] p-4">
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Bentuk Tombol</label>
            <select
              value={btn.buttonShape}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  buttonIconJson: {
                    ...prev.buttonIconJson,
                    buttonShape: e.target.value as typeof btn.buttonShape,
                  },
                }))
              }
              className="w-full rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-white"
            >
              <option value="rounded">Rounded Modern</option>
              <option value="square">Sharp Tech Bevel</option>
              <option value="glass_bevel">Glassmorphism Bevel</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">
              Sudut Radius: {btn.borderRadiusPx}px
            </label>
            <input
              type="range"
              min={0}
              max={24}
              value={btn.borderRadiusPx}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  buttonIconJson: { ...prev.buttonIconJson, borderRadiusPx: Number(e.target.value) },
                }))
              }
              className="w-full accent-blue-500"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Warna Tombol Utama</label>
            <input
              type="color"
              value={btn.buttonColor}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  buttonIconJson: { ...prev.buttonIconJson, buttonColor: e.target.value },
                  colorThemeJson: { ...prev.colorThemeJson, buttonColor: e.target.value },
                }))
              }
              className="w-full h-9 rounded-lg border border-slate-700 bg-transparent cursor-pointer"
            />
          </div>
          <div className="flex items-center justify-between gap-2 pt-3">
            <label className="inline-flex items-center gap-2 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={btn.clickSoundEnabled}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    buttonIconJson: {
                      ...prev.buttonIconJson,
                      clickSoundEnabled: e.target.checked,
                    },
                  }))
                }
              />
              Efek Suara Klik Tombol
            </label>
            <button
              onClick={() => playInteractiveSfx(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 px-3 py-1.5 font-semibold text-cyan-300 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Tes Suara
            </button>
          </div>
        </div>
      </div>
    );
  }

  // effects_3d
  const toggleFx = (key: keyof typeof fx, label: string) => (
    <label
      key={key}
      className="rounded-xl border border-slate-800 bg-[#071224] p-3 flex items-center justify-between gap-2 cursor-pointer hover:border-blue-500/50"
    >
      <span className="text-slate-200 font-medium">{label}</span>
      <input
        type="checkbox"
        checked={Boolean(fx[key])}
        onChange={(e) =>
          onChange((prev) => ({
            ...prev,
            effects3dJson: { ...prev.effects3dJson, [key]: e.target.checked },
          }))
        }
        className="accent-cyan-400"
      />
    </label>
  );

  return (
    <div className="space-y-4 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-white">12. 3D Animation & Visual Effects Controller</h2>
          <p className="text-xs text-slate-400">
            Aktifkan / nonaktifkan efek 3D, partikel, pencahayaan neon, hologram, glassmorphism, & transisi sinematik.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-xl bg-blue-950/60 border border-blue-500/40 px-3 py-1.5 text-cyan-300 font-semibold">
          <Sparkles className="w-3.5 h-3.5" />
          Intensitas Efek: {fx.intensityPct}%
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={100}
        value={fx.intensityPct}
        onChange={(e) =>
          onChange((prev) => ({
            ...prev,
            effects3dJson: { ...prev.effects3dJson, intensityPct: Number(e.target.value) },
          }))
        }
        className="w-full accent-cyan-400"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {toggleFx('effects3dEnabled', 'Efek Transformasi 3D')}
        {toggleFx('particlesEnabled', 'Efek Partikel Futuristik')}
        {toggleFx('lightingGlowEnabled', 'Efek Cahaya & Glow')}
        {toggleFx('neonAccentEnabled', 'Aksen Neon Border')}
        {toggleFx('hologramGridEnabled', 'Grid Hologram')}
        {toggleFx('glassmorphismEnabled', 'Efek Glassmorphism')}
        {toggleFx('rotate3dCards', 'Elevasi Kartu 3D Interaktif')}
        {toggleFx('floatingMotionEnabled', 'Gerakan Melayang Halus')}
        {toggleFx('cinematicTransitions', 'Transisi Halaman Sinematik')}
        {toggleFx('loading3dEnabled', 'Loading Animasi 3D')}
        {toggleFx('scrollRevealEnabled', 'Animasi Scroll Reveal')}
      </div>
    </div>
  );
};
