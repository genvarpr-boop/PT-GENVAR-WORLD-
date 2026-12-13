import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  ImagePlus,
  Lock,
  Palette,
  Plus,
  RefreshCw,
  Save,
  Settings,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import type {
  BeautyCategoryItem,
  BeautyDesignItem,
  BeautyEquipmentItem,
  BeautyMotionPreset,
  BeautyMotionSpeed,
  BeautyOrderItem,
  BeautyProductItem,
  BeautyServiceItem,
  BeautySettingsItem,
  BeautyTutorialItem,
  BeautyUserItem,
} from '../../types/ecosystem.ts';
import { formatIdr } from './BeautyVisuals.tsx';

interface DesignerAndAdminProps {
  activeTab: string;
  settings: BeautySettingsItem;
  categories: BeautyCategoryItem[];
  products: BeautyProductItem[];
  equipment: BeautyEquipmentItem[];
  services: BeautyServiceItem[];
  tutorials: BeautyTutorialItem[];
  userProfile: BeautyUserItem | null;
  onRefresh: () => Promise<void>;
  onSignIn: () => void;
  onReplayIntro: () => void;
}

export const BeautyDesignerAndAdmin: React.FC<DesignerAndAdminProps> = ({
  activeTab,
  settings,
  categories,
  products,
  equipment,
  services,
  tutorials,
  userProfile,
  onRefresh,
  onSignIn,
  onReplayIntro,
}) => {
  const { firebaseUser, getToken, isAdmin, isOwner } = useAuth();
  const canAdmin = isOwner || isAdmin;

  // ========================
  // 1. GENVAR BEAUTY DESIGNER STATE
  // ========================
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [designTitle, setDesignTitle] = useState('Poster Promo GENVAR BEAUTY');
  const [templateType, setTemplateType] = useState<'poster' | 'catalog' | 'banner' | 'logo'>('poster');
  const [headline, setHeadline] = useState('BEAUTY IS ART, CONFIDENCE IS POWER.');
  const [subheadline, setSubheadline] = useState('PT GENVAR WORLD · Skincare, Makeup & Salon Pro');
  const [primaryColor, setPrimaryColor] = useState(settings.royalBlueColor || '#1D4ED8');
  const [accentColor, setAccentColor] = useState(settings.softPinkColor || '#F472B6');
  const [bgColor, setBgColor] = useState('#F8FAFC');
  const [photoUrl, setPhotoUrl] = useState(settings.heroImageUrl);
  const [iconKey, setIconKey] = useState('sparkles');
  const [fontStyle, setFontStyle] = useState<'serif' | 'display' | 'sans'>('serif');
  const [animStyle, setAnimStyle] = useState<BeautyMotionPreset>('editorial');
  const [editingDesignId, setEditingDesignId] = useState<string>('');
  const [publishToStudio, setPublishToStudio] = useState(false);
  const [designBusy, setDesignBusy] = useState(false);
  const [designStatus, setDesignStatus] = useState('');

  const allSavedDesigns = [
    ...(userProfile?.designerProjectsJson || []),
    ...(settings.savedDesignsJson || []),
  ];

  // Draw live preview onto HTML5 Canvas
  useEffect(() => {
    if (activeTab !== 'designer') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background & Royal Gradient Accent
    ctx.fillStyle = bgColor || '#F8FAFC';
    ctx.fillRect(0, 0, w, h);

    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, primaryColor);
    grad.addColorStop(1, accentColor);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, templateType === 'banner' ? 140 : 190);

    // Decorative silver sparkle frame
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(18, 18, w - 36, h - 36);

    // Brand Header
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 13px sans-serif';
    ctx.fillText(`PT GENVAR WORLD · ${templateType.toUpperCase()}`, 34, 48);

    ctx.font =
      fontStyle === 'serif'
        ? 'bold 26px Georgia, serif'
        : fontStyle === 'display'
        ? 'bold 26px sans-serif'
        : '600 24px sans-serif';
    ctx.fillStyle = '#FFFFFF';
    const words = headline.split(' ');
    let line = '';
    let y = 88;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > w - 68) {
        ctx.fillText(line, 34, y);
        line = word;
        y += 32;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 34, y);

    // Draw Photo if loaded
    const drawFooter = () => {
      ctx.fillStyle = '#0F172A';
      ctx.font = '600 14px sans-serif';
      ctx.fillText(subheadline.slice(0, 56), 34, h - 54);
      ctx.fillStyle = primaryColor;
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(`GENVAR BEAUTY STUDIO · Icon: ${iconKey.toUpperCase()}`, 34, h - 32);
    };

    if (photoUrl) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const px = 34;
        const py = templateType === 'banner' ? 156 : 206;
        const pw = w - 68;
        const ph = h - py - 76;
        if (ph > 40) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(px, py, pw, ph, 14);
          ctx.clip();
          ctx.drawImage(img, px, py, pw, ph);
          ctx.restore();
        }
        drawFooter();
      };
      img.onerror = drawFooter;
      img.src = photoUrl;
    } else {
      drawFooter();
    }
  }, [activeTab, headline, subheadline, primaryColor, accentColor, bgColor, photoUrl, templateType, fontStyle, iconKey]);

  const handleDesignerPhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || file.size > 3_500_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveDesign = async () => {
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    setDesignBusy(true);
    setDesignStatus('');
    try {
      const token = await getToken();
      const res = await fetch('/api/beauty/designs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          publishToStudio: canAdmin && publishToStudio,
          design: {
            id: editingDesignId || undefined,
            title: designTitle,
            templateType,
            headline,
            subheadline,
            primaryColor,
            accentColor,
            bgColor,
            photoUrl,
            iconKey,
            fontStyle,
            animationStyle: animStyle,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan desain.');
      setEditingDesignId(data.design.id);
      setDesignStatus('Desain berhasil disimpan ke database & siap diedit kembali kapan saja.');
      await onRefresh();
    } catch (err: unknown) {
      setDesignStatus(err instanceof Error ? err.message : 'Gagal menyimpan.');
    } finally {
      setDesignBusy(false);
    }
  };

  const handleExportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `${designTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const loadDesignToEditor = (d: BeautyDesignItem) => {
    setEditingDesignId(d.id);
    setDesignTitle(d.title);
    setTemplateType(d.templateType);
    setHeadline(d.headline);
    setSubheadline(d.subheadline);
    setPrimaryColor(d.primaryColor);
    setAccentColor(d.accentColor);
    setBgColor(d.bgColor);
    setPhotoUrl(d.photoUrl);
    setIconKey(d.iconKey);
    setFontStyle(d.fontStyle);
    setAnimStyle(d.animationStyle);
    setDesignStatus(`Memuat desain "${d.title}" ke editor.`);
  };

  // ========================
  // 2. USER SETTINGS & MOTION CENTER STATE
  // ========================
  const [skinType, setSkinType] = useState(userProfile?.skinType || 'Normal / Kombinasi');
  const [hairType, setHairType] = useState(userProfile?.hairType || 'Normal');
  const [beautyGoals, setBeautyGoals] = useState(
    userProfile?.beautyGoals || 'Brightening & Barrier Care'
  );
  const [profileMsg, setProfileMsg] = useState('');

  // ========================
  // 3. ADMIN CONTROL CENTER STATE
  // ========================
  const [adminSubTab, setAdminSubTab] = useState<
    'branding' | 'products' | 'equipment' | 'services' | 'tutorials' | 'orders' | 'users'
  >('branding');
  const [adminOrders, setAdminOrders] = useState<BeautyOrderItem[]>([]);
  const [adminUsers, setAdminUsers] = useState<BeautyUserItem[]>([]);
  const [adminMsg, setAdminMsg] = useState('');

  // Branding editable copy
  const [brandName, setBrandName] = useState(settings.brandName);
  const [tagline, setTagline] = useState(settings.tagline);
  const [slogan, setSlogan] = useState(settings.slogan);
  const [promoText, setPromoText] = useState(settings.promoBannerText);
  const [royalBlue, setRoyalBlue] = useState(settings.royalBlueColor);
  const [electricBlue, setElectricBlue] = useState(settings.electricBlueColor);
  const [softPink, setSoftPink] = useState(settings.softPinkColor);
  const [elegantPurple, setElegantPurple] = useState(settings.elegantPurpleColor);
  const [logoUrl, setLogoUrl] = useState(settings.logoUrl);
  const [mascotName, setMascotName] = useState(settings.mascotName);
  const [mascotEnabled, setMascotEnabled] = useState(settings.mascotEnabled);
  const [motionEnabled, setMotionEnabled] = useState(settings.motionEnabled);
  const [motionSpeed, setMotionSpeed] = useState<BeautyMotionSpeed>(settings.motionSpeed);
  const [motionPreset, setMotionPreset] = useState<BeautyMotionPreset>(settings.motionPreset);
  const [tilt3dEnabled, setTilt3dEnabled] = useState(settings.tilt3dEnabled);

  // Quick Add Forms inside Admin Control Center ("TAMBAH (+)")
  const [newProdName, setNewProdName] = useState('');
  const [newProdBrand, setNewProdBrand] = useState('GENVAR ATELIER');
  const [newProdCat, setNewProdCat] = useState('serum');
  const [newProdSec, setNewProdSec] = useState('skincare');
  const [newProdPrice, setNewProdPrice] = useState('165000');
  const [newProdStock, setNewProdStock] = useState('25');

  const [newCatName, setNewCatName] = useState('');
  const [newCatSec, setNewCatSec] = useState('skincare');

  const [newEqName, setNewEqName] = useState('');
  const [newEqCat, setNewEqCat] = useState('Facial & Skin Device');
  const [newEqPrice, setNewEqPrice] = useState('450000');

  const [newSrvTitle, setNewSrvTitle] = useState('');
  const [newSrvCat, setNewSrvCat] = useState('Facial');
  const [newSrvSpec, setNewSrvSpec] = useState('Senior Esthetician');
  const [newSrvPrice, setNewSrvPrice] = useState('350000');

  const [newTutTitle, setNewTutTitle] = useState('');
  const [newTutTrack, setNewTutTrack] = useState('skincare');
  const [newTutSummary, setNewTutSummary] = useState('');

  useEffect(() => {
    if (activeTab !== 'admin' || !canAdmin || !firebaseUser) return;
    (async () => {
      try {
        const token = await getToken();
        const res = await fetch('/api/beauty/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const data = await res.json();
          setAdminOrders(data.orders || []);
          setAdminUsers(data.users || []);
        }
      } catch {
        // ignore transient
      }
    })();
  }, [activeTab, canAdmin, firebaseUser, getToken]);

  const handleSaveUserProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      onSignIn();
      return;
    }
    const token = await getToken();
    const res = await fetch('/api/beauty/user-profile', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ skinType, hairType, beautyGoals }),
    });
    if (res.ok) {
      setProfileMsg('Profil kulit & rambut berhasil diperbarui.');
      await onRefresh();
    }
  };

  const handleAdminSaveSettings = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!firebaseUser || !canAdmin) return;
    const token = await getToken();
    const res = await fetch('/api/beauty/admin/settings', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        brandName,
        tagline,
        slogan,
        promoBannerText: promoText,
        royalBlueColor: royalBlue,
        electricBlueColor: electricBlue,
        softPinkColor: softPink,
        elegantPurpleColor: elegantPurple,
        logoUrl,
        mascotName,
        mascotEnabled,
        motionEnabled,
        motionSpeed,
        motionPreset,
        tilt3dEnabled,
      }),
    });
    if (res.ok) {
      setAdminMsg('Pengaturan visual, warna, maskot & animasi studio disimpan.');
      await onRefresh();
    }
  };

  const handleDownloadBackup = async () => {
    if (!firebaseUser || !canAdmin) return;
    const token = await getToken();
    const res = await fetch('/api/beauty/admin/backup', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return;
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genvar-beauty-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const adminPost = async (url: string, body: unknown, successMsg: string) => {
    if (!firebaseUser || !canAdmin) return;
    const token = await getToken();
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(body),
    });
    if (res.ok) {
      setAdminMsg(successMsg);
      await onRefresh();
    }
  };

  const adminDelete = async (url: string, successMsg: string) => {
    if (!firebaseUser || !canAdmin) return;
    const token = await getToken();
    const res = await fetch(url, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      setAdminMsg(successMsg);
      await onRefresh();
    }
  };

  return (
    <div className="space-y-6">
      {/* SECTION 10: GENVAR BEAUTY DESIGNER */}
      {activeTab === 'designer' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-purple-700">
                SECTION 10 · GENVAR BEAUTY DESIGNER
              </p>
              <h2 className="text-2xl font-serif font-bold text-slate-900 mt-0.5">
                Studio Desain Poster, Katalog, Banner & Logo Kecantikan
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                Ubah teks, warna, ikon, foto produk, latar belakang, simpan proyek ke database, edit kembali kapan saja, dan ekspor PNG resolusi tajam.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExportPng}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:border-blue-600 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Ekspor PNG
              </button>
              <button
                type="button"
                disabled={designBusy}
                onClick={handleSaveDesign}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-700 px-4 py-2 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {designBusy ? 'Menyimpan...' : 'Simpan Desain'}
              </button>
            </div>
          </div>

          {designStatus && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 font-medium">
              {designStatus}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-800 block mb-1">Judul Proyek Desain</label>
                <input
                  type="text"
                  value={designTitle}
                  onChange={(e) => setDesignTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Template</label>
                  <select
                    value={templateType}
                    onChange={(e) =>
                      setTemplateType(e.target.value as BeautyDesignItem['templateType'])
                    }
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    <option value="poster">Poster Kecantikan</option>
                    <option value="catalog">Kartu Katalog</option>
                    <option value="banner">Banner Promo</option>
                    <option value="logo">Logo Studio</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Tipografi</label>
                  <select
                    value={fontStyle}
                    onChange={(e) => setFontStyle(e.target.value as BeautyDesignItem['fontStyle'])}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    <option value="serif">Editorial Serif</option>
                    <option value="display">Modern Display</option>
                    <option value="sans">Clean Sans</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Headline Utama</label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Sub-teks / Deskripsi</label>
                <input
                  type="text"
                  value={subheadline}
                  onChange={(e) => setSubheadline(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Warna Utama</label>
                  <input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Warna Aksen</label>
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Latar</label>
                  <input
                    type="color"
                    value={bgColor}
                    onChange={(e) => setBgColor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Ikon Ornamen</label>
                  <select
                    value={iconKey}
                    onChange={(e) => setIconKey(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    <option value="sparkles">Sparkles</option>
                    <option value="crown">Royal Crown</option>
                    <option value="lotus">Floral Lotus</option>
                    <option value="diamond">Diamond Glow</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-800 block mb-1">Preset Animasi</label>
                  <select
                    value={animStyle}
                    onChange={(e) => setAnimStyle(e.target.value as BeautyMotionPreset)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                  >
                    <option value="editorial">Editorial Smooth</option>
                    <option value="aurora">Aurora Glow</option>
                    <option value="3d-float">3D Float</option>
                    <option value="minimal">Minimal Crisp</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">
                  Foto di Kanvas (Unggah / URL)
                </label>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 font-bold text-blue-800 cursor-pointer shrink-0">
                    <ImagePlus className="w-4 h-4" />
                    Pilih Foto
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleDesignerPhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={photoUrl.startsWith('data:') ? '(Foto diunggah)' : photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                  />
                </div>
              </div>

              {canAdmin && (
                <label className="flex items-center gap-2 pt-1 font-semibold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={publishToStudio}
                    onChange={(e) => setPublishToStudio(e.target.checked)}
                  />
                  Tampilkan juga di koleksi template global studio (Admin)
                </label>
              )}
            </div>

            <div className="lg:col-span-7 space-y-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-col items-center justify-center shadow-xs">
                <canvas
                  ref={canvasRef}
                  width={560}
                  height={480}
                  className="w-full max-w-[560px] rounded-2xl border border-slate-200 shadow-sm"
                />
              </div>

              {allSavedDesigns.length > 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    Desain Tersimpan ({allSavedDesigns.length}) — Klik untuk Edit Kembali
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {allSavedDesigns.map((d) => (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() => loadDesignToEditor(d)}
                        className="rounded-xl border border-slate-200 bg-slate-50 hover:border-blue-600 p-3 text-left transition-colors cursor-pointer"
                      >
                        <p className="text-xs font-bold text-slate-900 truncate">{d.title}</p>
                        <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {d.templateType.toUpperCase()} · {d.headline}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 12 & 14: PENGATURAN & MOTION ANIMATION CENTER */}
      {activeTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <Settings className="w-5 h-5 text-blue-700" />
              <h2 className="text-lg font-serif font-bold text-slate-900">
                Profil Kecantikan Saya (Tersinkron ke Beauty AI)
              </h2>
            </div>

            {profileMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                {profileMsg}
              </div>
            )}

            <form onSubmit={handleSaveUserProfile} className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-800 block mb-1">Jenis Kulit</label>
                <input
                  type="text"
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Jenis Rambut</label>
                <input
                  type="text"
                  value={hairType}
                  onChange={(e) => setHairType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <div>
                <label className="font-bold text-slate-800 block mb-1">Target Kecantikan</label>
                <input
                  type="text"
                  value={beautyGoals}
                  onChange={(e) => setBeautyGoals(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer"
              >
                Simpan Profil Kecantikan
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Sparkles className="w-5 h-5 text-purple-700" />
                <h2 className="text-lg font-serif font-bold text-slate-900">
                  Motion Animation Center & Preferensi Tampilan
                </h2>
              </div>
              <button
                type="button"
                onClick={onReplayIntro}
                className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-800 hover:bg-blue-100 cursor-pointer"
              >
                Putar Animasi Pembukaan
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs text-slate-700">
              <p>
                <strong>Status Animasi Aktif:</strong>{' '}
                {settings.motionEnabled ? 'AKTIF (Ringan untuk Android & Desktop)' : 'NONAKTIF'}
              </p>
              <p>
                <strong>Kecepatan & Preset:</strong> {settings.motionSpeed.toUpperCase()} ·{' '}
                {settings.motionPreset.toUpperCase()}
              </p>
              <p>
                <strong>Efek Kartu 3D Interaktif:</strong>{' '}
                {settings.tilt3dEnabled ? 'Aktif' : 'Dimatikan'}
              </p>
              <p>
                <strong>Maskot Digital:</strong>{' '}
                {settings.mascotEnabled ? `${settings.mascotName} (Aktif)` : 'Disembunyikan'}
              </p>
              <p className="text-[11px] text-slate-500 pt-1">
                {canAdmin
                  ? 'Sebagai Super Admin, Anda dapat mengubah seluruh setelan animasi, warna & logo di Admin Control Center.'
                  : 'Pengaturan animasi & tema dikendalikan oleh Administrator PT GENVAR WORLD agar tetap optimal di semua perangkat.'}
              </p>
            </div>

            {/* Section 16 Permanent Core Module Lock badge */}
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 flex items-start gap-3 text-xs">
              <Lock className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-blue-950">
                  Perlindungan Modul Inti Permanen ({settings.moduleKey})
                </p>
                <p className="text-blue-900 mt-0.5 leading-relaxed">
                  GENVAR BEAUTY STUDIO terdaftar permanen dalam ekosistem PT GENVAR WORLD — GJTV TELEVISIÓN HD dan dilindungi dari penghapusan pembaruan biasa.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 13: ADMIN CONTROL CENTER (PT GENVAR WORLD SUPER ADMIN) */}
      {activeTab === 'admin' && (
        <div className="space-y-6">
          {!canAdmin ? (
            <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center space-y-2">
              <Shield className="w-8 h-8 text-rose-600 mx-auto" />
              <h3 className="text-lg font-serif font-bold text-slate-900">
                Akses Khusus Super Admin PT GENVAR WORLD
              </h3>
              <p className="text-xs text-slate-600">
                Silakan masuk dengan akun Owner atau Super Admin untuk mengelola produk, harga, stok, logo, warna, pengguna, dan cadangan database.
              </p>
            </div>
          ) : (
            <>
              <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-blue-700">
                    SECTION 13 · ADMIN CONTROL CENTER
                  </p>
                  <h2 className="text-2xl font-serif font-bold text-slate-900">
                    Panel Kendali Super Admin PT GENVAR WORLD
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadBackup}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:border-blue-600 cursor-pointer"
                  >
                    <Database className="w-4 h-4 text-blue-700" />
                    Ekspor Backup JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => onRefresh()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Sinkronkan Data
                  </button>
                </div>
              </div>

              {adminMsg && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-medium text-emerald-900 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  {adminMsg}
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'branding', label: 'Desain, Warna, Logo & Animasi', icon: Palette },
                  { id: 'products', label: `Produk & Kategori (${products.length})`, icon: Plus },
                  { id: 'equipment', label: `Alat Kecantikan (${equipment.length})`, icon: Sliders },
                  { id: 'services', label: `Layanan Salon (${services.length})`, icon: Sparkles },
                  { id: 'tutorials', label: `Tutorial & Academy (${tutorials.length})`, icon: Plus },
                  { id: 'orders', label: `Pesanan & Booking (${adminOrders.length})`, icon: Database },
                  { id: 'users', label: `Akun Pengguna (${adminUsers.length})`, icon: Shield },
                ].map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setAdminSubTab(t.id as typeof adminSubTab)}
                      className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer ${
                        adminSubTab === t.id
                          ? 'bg-blue-700 text-white'
                          : 'bg-white border border-slate-200 text-slate-700 hover:border-blue-400'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {t.label}
                    </button>
                  );
                })}
              </div>

              {adminSubTab === 'branding' && (
                <form
                  onSubmit={handleAdminSaveSettings}
                  className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 text-xs"
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Nama Modul</label>
                      <input
                        type="text"
                        value={brandName}
                        onChange={(e) => setBrandName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Tagline</label>
                      <input
                        type="text"
                        value={tagline}
                        onChange={(e) => setTagline(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Slogan</label>
                      <input
                        type="text"
                        value={slogan}
                        onChange={(e) => setSlogan(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Logo Custom URL</label>
                      <input
                        type="text"
                        value={logoUrl}
                        onChange={(e) => setLogoUrl(e.target.value)}
                        placeholder="https://... atau kosongkan untuk SVG resmi"
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="font-bold text-slate-800 block mb-1">Teks Banner Atas</label>
                    <input
                      type="text"
                      value={promoText}
                      onChange={(e) => setPromoText(e.target.value)}
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                    />
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Royal Blue</label>
                      <input
                        type="color"
                        value={royalBlue}
                        onChange={(e) => setRoyalBlue(e.target.value)}
                        className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Electric Blue</label>
                      <input
                        type="color"
                        value={electricBlue}
                        onChange={(e) => setElectricBlue(e.target.value)}
                        className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Soft Pink</label>
                      <input
                        type="color"
                        value={softPink}
                        onChange={(e) => setSoftPink(e.target.value)}
                        className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Elegant Purple</label>
                      <input
                        type="color"
                        value={elegantPurple}
                        onChange={(e) => setElegantPurple(e.target.value)}
                        className="w-full h-9 rounded-lg border border-slate-300 cursor-pointer"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Nama Maskot</label>
                      <input
                        type="text"
                        value={mascotName}
                        onChange={(e) => setMascotName(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Kecepatan Animasi</label>
                      <select
                        value={motionSpeed}
                        onChange={(e) => setMotionSpeed(e.target.value as BeautyMotionSpeed)}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      >
                        <option value="slow">Lambat (Slow)</option>
                        <option value="normal">Normal</option>
                        <option value="fast">Cepat (Fast)</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-bold text-slate-800 block mb-1">Preset Animasi</label>
                      <select
                        value={motionPreset}
                        onChange={(e) => setMotionPreset(e.target.value as BeautyMotionPreset)}
                        className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      >
                        <option value="editorial">Editorial</option>
                        <option value="aurora">Aurora Glow</option>
                        <option value="3d-float">3D Float</option>
                        <option value="minimal">Minimal</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-5 pt-1">
                    <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={motionEnabled}
                        onChange={(e) => setMotionEnabled(e.target.checked)}
                      />
                      Aktifkan Motion Animation Center
                    </label>
                    <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tilt3dEnabled}
                        onChange={(e) => setTilt3dEnabled(e.target.checked)}
                      />
                      Efek Kartu 3D Interaktif
                    </label>
                    <label className="flex items-center gap-2 font-semibold text-slate-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={mascotEnabled}
                        onChange={(e) => setMascotEnabled(e.target.checked)}
                      />
                      Tampilkan Maskot Kecantikan
                    </label>
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-blue-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-600 cursor-pointer"
                  >
                    Simpan Pengaturan Tampilan & Animasi
                  </button>
                </form>
              )}

              {adminSubTab === 'products' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Plus className="w-4 h-4 text-blue-700" />
                        TAMBAH (+) Produk Kosmetik Baru
                      </h3>
                      <div className="grid grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={newProdName}
                          onChange={(e) => setNewProdName(e.target.value)}
                          placeholder="Nama produk..."
                          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900 col-span-2"
                        />
                        <input
                          type="text"
                          value={newProdBrand}
                          onChange={(e) => setNewProdBrand(e.target.value)}
                          placeholder="Merek"
                          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                        />
                        <select
                          value={newProdSec}
                          onChange={(e) => setNewProdSec(e.target.value)}
                          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                        >
                          <option value="skincare">Skincare</option>
                          <option value="makeup">Makeup</option>
                          <option value="hair">Hair Beauty</option>
                          <option value="body">Body Beauty</option>
                          <option value="fragrance">Parfum</option>
                        </select>
                        <input
                          type="text"
                          value={newProdCat}
                          onChange={(e) => setNewProdCat(e.target.value)}
                          placeholder="Slug kategori (serum)"
                          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                        />
                        <input
                          type="number"
                          value={newProdPrice}
                          onChange={(e) => setNewProdPrice(e.target.value)}
                          placeholder="Harga IDR"
                          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          value={newProdStock}
                          onChange={(e) => setNewProdStock(e.target.value)}
                          placeholder="Stok"
                          className="w-28 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            adminPost(
                              '/api/beauty/admin/products',
                              {
                                name: newProdName,
                                brand: newProdBrand,
                                sectionGroup: newProdSec,
                                categorySlug: newProdCat,
                                priceIdr: Number(newProdPrice),
                                stock: Number(newProdStock),
                                imageUrl: settings.heroImageUrl,
                              },
                              'Produk kecantikan baru berhasil ditambahkan.'
                            );
                            setNewProdName('');
                          }}
                          className="rounded-xl bg-blue-700 px-4 py-2 font-bold text-white hover:bg-blue-600 cursor-pointer"
                        >
                          + TAMBAH PRODUK
                        </button>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                        <Plus className="w-4 h-4 text-purple-700" />
                        TAMBAH (+) Kategori Baru ({categories.length})
                      </h3>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={newCatName}
                          onChange={(e) => setNewCatName(e.target.value)}
                          placeholder="Nama kategori baru..."
                          className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                        />
                        <select
                          value={newCatSec}
                          onChange={(e) => setNewCatSec(e.target.value)}
                          className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                        >
                          <option value="skincare">skincare</option>
                          <option value="makeup">makeup</option>
                          <option value="hair">hair</option>
                          <option value="body">body</option>
                          <option value="equipment">equipment</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => {
                            adminPost(
                              '/api/beauty/admin/categories',
                              { name: newCatName, sectionGroup: newCatSec },
                              'Kategori baru ditambahkan.'
                            );
                            setNewCatName('');
                          }}
                          className="rounded-xl bg-purple-700 px-4 py-2 font-bold text-white cursor-pointer"
                        >
                          + TAMBAH
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 overflow-x-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="border-b border-slate-200 text-slate-500 uppercase">
                        <tr>
                          <th className="py-2">Produk</th>
                          <th className="py-2">Kategori</th>
                          <th className="py-2">Harga</th>
                          <th className="py-2">Stok</th>
                          <th className="py-2 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {products.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2.5 font-semibold text-slate-900">{p.name}</td>
                            <td className="py-2.5 text-slate-600">{p.categorySlug}</td>
                            <td className="py-2.5 tabular-nums">{formatIdr(p.priceIdr)}</td>
                            <td className="py-2.5 tabular-nums">{p.stock}</td>
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  adminDelete(`/api/beauty/admin/products/${p.id}`, 'Produk dihapus.')
                                }
                                className="text-rose-600 hover:text-rose-800 p-1 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {adminSubTab === 'equipment' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={newEqName}
                      onChange={(e) => setNewEqName(e.target.value)}
                      placeholder="Nama alat kecantikan baru..."
                      className="flex-1 min-w-[200px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                    />
                    <input
                      type="text"
                      value={newEqCat}
                      onChange={(e) => setNewEqCat(e.target.value)}
                      placeholder="Kategori alat"
                      className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                    />
                    <input
                      type="number"
                      value={newEqPrice}
                      onChange={(e) => setNewEqPrice(e.target.value)}
                      className="w-32 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        adminPost(
                          '/api/beauty/admin/equipment',
                          {
                            name: newEqName,
                            categoryName: newEqCat,
                            priceIdr: Number(newEqPrice),
                            imageUrl: settings.heroImageUrl,
                          },
                          'Alat kecantikan ditambahkan.'
                        );
                        setNewEqName('');
                      }}
                      className="rounded-xl bg-blue-700 px-4 py-2 font-bold text-white cursor-pointer"
                    >
                      + TAMBAH ALAT
                    </button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {equipment.map((eq) => (
                      <div key={eq.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900">{eq.name}</p>
                          <p className="text-slate-500">
                            {eq.categoryName} · Stok {eq.stock} · {formatIdr(eq.priceIdr)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            adminDelete(`/api/beauty/admin/equipment/${eq.id}`, 'Alat dihapus.')
                          }
                          className="text-rose-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {adminSubTab === 'services' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      value={newSrvTitle}
                      onChange={(e) => setNewSrvTitle(e.target.value)}
                      placeholder="Nama paket layanan salon..."
                      className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                    />
                    <input
                      type="text"
                      value={newSrvCat}
                      onChange={(e) => setNewSrvCat(e.target.value)}
                      placeholder="Kategori (Facial / Spa)"
                      className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                    />
                    <input
                      type="text"
                      value={newSrvSpec}
                      onChange={(e) => setNewSrvSpec(e.target.value)}
                      placeholder="Nama Spesialis"
                      className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                    />
                    <div className="flex gap-2">
                      <input
                        type="number"
                        value={newSrvPrice}
                        onChange={(e) => setNewSrvPrice(e.target.value)}
                        className="w-28 rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          adminPost(
                            '/api/beauty/admin/services',
                            {
                              title: newSrvTitle,
                              serviceCategory: newSrvCat,
                              specialistName: newSrvSpec,
                              priceIdr: Number(newSrvPrice),
                              imageUrl: settings.secondaryHeroImageUrl,
                            },
                            'Layanan salon ditambahkan.'
                          );
                          setNewSrvTitle('');
                        }}
                        className="rounded-xl bg-blue-700 px-3 py-2 font-bold text-white cursor-pointer"
                      >
                        + TAMBAH
                      </button>
                    </div>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {services.map((s) => (
                      <div key={s.id} className="py-2 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-900">{s.title}</p>
                          <p className="text-slate-500">
                            {s.specialistName} · {formatIdr(s.priceIdr)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            adminDelete(`/api/beauty/admin/services/${s.id}`, 'Layanan dihapus.')
                          }
                          className="text-rose-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {adminSubTab === 'tutorials' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4 text-xs">
                  <div className="space-y-2">
                    <div className="flex flex-wrap gap-2">
                      <input
                        type="text"
                        value={newTutTitle}
                        onChange={(e) => setNewTutTitle(e.target.value)}
                        placeholder="Judul tutorial / kelas academy..."
                        className="flex-1 min-w-[220px] rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      />
                      <select
                        value={newTutTrack}
                        onChange={(e) => setNewTutTrack(e.target.value)}
                        className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                      >
                        <option value="skincare">Skincare</option>
                        <option value="makeup">Makeup</option>
                        <option value="facial">Facial</option>
                        <option value="rambut">Rambut</option>
                        <option value="nail-art">Nail Art</option>
                        <option value="video-edukasi">Video Edukasi</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          adminPost(
                            '/api/beauty/admin/tutorials',
                            {
                              title: newTutTitle,
                              trackSlug: newTutTrack,
                              summary: newTutSummary,
                              thumbnailUrl: settings.heroImageUrl,
                            },
                            'Materi tutorial ditambahkan.'
                          );
                          setNewTutTitle('');
                          setNewTutSummary('');
                        }}
                        className="rounded-xl bg-blue-700 px-4 py-2 font-bold text-white cursor-pointer"
                      >
                        + TAMBAH TUTORIAL
                      </button>
                    </div>
                    <input
                      type="text"
                      value={newTutSummary}
                      onChange={(e) => setNewTutSummary(e.target.value)}
                      placeholder="Ringkasan materi edukasi..."
                      className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-slate-900"
                    />
                  </div>
                  <div className="divide-y divide-slate-100">
                    {tutorials.map((t) => (
                      <div key={t.id} className="py-2 flex items-center justify-between">
                        <div>
                          <p className="font-bold text-slate-900">{t.title}</p>
                          <p className="text-slate-500">{t.trackSlug} · {t.instructorName}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            adminDelete(`/api/beauty/admin/tutorials/${t.id}`, 'Tutorial dihapus.')
                          }
                          className="text-rose-600 p-1 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {adminSubTab === 'orders' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-xs">
                  {adminOrders.length === 0 ? (
                    <p className="text-slate-500">Belum ada pesanan atau reservasi masuk.</p>
                  ) : (
                    adminOrders.map((ord) => (
                      <div
                        key={ord.id}
                        className="rounded-xl border border-slate-200 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-bold text-slate-900 font-mono">
                            {ord.orderCode} · {ord.customerName} ({ord.customerPhone})
                          </p>
                          <p className="text-slate-600">
                            {ord.itemsJson.map((i) => `${i.name} ×${i.quantity}`).join(', ')} ·{' '}
                            <strong>{formatIdr(ord.totalAmountIdr)}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={ord.fulfillmentStatus}
                            onChange={async (e) => {
                              const token = await getToken();
                              await fetch(`/api/beauty/admin/orders/${ord.id}`, {
                                method: 'PATCH',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${token}`,
                                },
                                body: JSON.stringify({ fulfillmentStatus: e.target.value }),
                              });
                              setAdminOrders((prev) =>
                                prev.map((x) =>
                                  x.id === ord.id ? { ...x, fulfillmentStatus: e.target.value } : x
                                )
                              );
                            }}
                            className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1"
                          >
                            <option value="confirmed">confirmed</option>
                            <option value="processing">processing</option>
                            <option value="shipped">shipped</option>
                            <option value="completed">completed</option>
                            <option value="cancelled">cancelled</option>
                          </select>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {adminSubTab === 'users' && (
                <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 text-xs">
                  {adminUsers.map((u) => (
                    <div
                      key={u.id}
                      className="py-2 border-b border-slate-100 flex items-center justify-between gap-2"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {u.displayName || u.email} · {u.roleTier.toUpperCase()}
                        </p>
                        <p className="text-slate-500">
                          {u.email} · Kulit: {u.skinType} · Total Order: {u.totalOrders}
                        </p>
                      </div>
                      <span
                        className={`rounded-md px-2 py-1 font-bold ${
                          u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {u.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
