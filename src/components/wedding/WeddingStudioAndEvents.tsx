import React, { useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  Map as GoogleMap,
  Pin,
} from '@vis.gl/react-google-maps';
import {
  Calendar,
  CheckCircle2,
  CheckSquare,
  Copy,
  Eye,
  Heart,
  MapPin,
  MessageCircle,
  Palette,
  Plus,
  QrCode,
  ScanLine,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import type {
  WeddingEventItem,
  WeddingGuestItem,
  WeddingInvitationItem,
  WeddingProfileItem,
  WeddingTemplateItem,
} from '../../types/ecosystem.ts';
import { WEDDING_MUSIC_TRACKS } from '../../lib/wedding-i18n.ts';
import { useAuth } from '../../context/AuthContext.tsx';

interface StudioProps {
  templates: WeddingTemplateItem[];
  eventTypes: string[];
  myProfiles: WeddingProfileItem[];
  myInvitations: WeddingInvitationItem[];
  myEvents: WeddingEventItem[];
  mapsApiKey: string;
  onRefresh: () => Promise<void>;
  onPreviewInvitation: (slug: string) => void;
}

export const WeddingStudioAndEvents: React.FC<StudioProps> = ({
  templates,
  eventTypes,
  myProfiles,
  myInvitations,
  myEvents,
  mapsApiKey,
  onRefresh,
  onPreviewInvitation,
}) => {
  const { firebaseUser, authFetch, signInWithGoogle } = useAuth();
  const [subTab, setSubTab] = useState<'studio' | 'events' | 'guests'>('studio');

  // Couple + Invitation Form State
  const firstProf = myProfiles[0];
  const firstInv = myInvitations[0];

  const [editingInvId, setEditingInvId] = useState<number | null>(firstInv?.id || null);
  const [editingProfId, setEditingProfId] = useState<number | null>(firstProf?.id || null);
  const [groomName, setGroomName] = useState(firstProf?.groomName || '');
  const [groomParents, setGroomParents] = useState(firstProf?.groomParents || '');
  const [brideName, setBrideName] = useState(firstProf?.brideName || '');
  const [brideParents, setBrideParents] = useState(firstProf?.brideParents || '');
  const [groomPhotoUrl, setGroomPhotoUrl] = useState(firstProf?.groomPhotoUrl || '');
  const [bridePhotoUrl, setBridePhotoUrl] = useState(firstProf?.bridePhotoUrl || '');
  const [couplePhotoUrl, setCouplePhotoUrl] = useState(firstProf?.couplePhotoUrl || '');
  const [preweddingVideoUrl, setPreweddingVideoUrl] = useState(firstProf?.preweddingVideoUrl || '');
  const [templateSlug, setTemplateSlug] = useState(firstInv?.templateSlug || templates[0]?.slug || 'elegant-gold-wedding');
  const [customPrimary, setCustomPrimary] = useState('#1D4ED8');
  const [customGold, setCustomGold] = useState('#D4AF37');
  const [akadDate, setAkadDate] = useState(firstInv?.akadDate || '2027-08-22');
  const [akadTime, setAkadTime] = useState(firstInv?.akadTime || '08:00 - 10:00 WIB');
  const [akadVenue, setAkadVenue] = useState(firstInv?.akadVenue || 'Grand Ballroom PT GENVAR WORLD');
  const [akadAddress, setAkadAddress] = useState(firstInv?.akadAddress || 'Jakarta Pusat, Indonesia');
  const [resepsiDate, setResepsiDate] = useState(firstInv?.resepsiDate || '2027-08-22');
  const [resepsiTime, setResepsiTime] = useState(firstInv?.resepsiTime || '11:00 - 14:30 WIB');
  const [resepsiVenue, setResepsiVenue] = useState(firstInv?.resepsiVenue || 'Grand Ballroom PT GENVAR WORLD');
  const [latitude, setLatitude] = useState(firstInv?.latitude || -6.2088);
  const [longitude, setLongitude] = useState(firstInv?.longitude || 106.8456);
  const [musicTrackKey, setMusicTrackKey] = useState(firstInv?.musicTrackKey || 'romantic_piano_waltz');
  const [bankName, setBankName] = useState('BCA');
  const [bankNumber, setBankNumber] = useState('');
  const [studioMsg, setStudioMsg] = useState<string | null>(null);
  const [savingInv, setSavingInv] = useState(false);

  // Event Management State
  const [evType, setEvType] = useState(eventTypes[0] || 'Lamaran');
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState('2027-06-15');
  const [evVenue, setEvVenue] = useState('');
  const [evBudget, setEvBudget] = useState(25000000);
  const [evSpent, setEvSpent] = useState(5000000);

  // Guest Management & QR Check-In State
  const [selectedInvId, setSelectedInvId] = useState<number>(firstInv?.id || 0);
  const [guests, setGuests] = useState<WeddingGuestItem[]>([]);
  const [guestName, setGuestName] = useState('');
  const [guestGroup, setGuestGroup] = useState('Keluarga');
  const [guestPhone, setGuestPhone] = useState('');
  const [bulkCsvText, setBulkCsvText] = useState('');
  const [checkinCode, setCheckinCode] = useState('');
  const [checkinMsg, setCheckinMsg] = useState<string | null>(null);
  const [qrModal, setQrModal] = useState<{ name: string; dataUrl: string; link: string } | null>(null);

  const readFileAsDataUrl = (file: File, cb: (url: string) => void) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') cb(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveInvitation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      await signInWithGoogle();
      return;
    }
    if (!groomName.trim() || !brideName.trim()) {
      setStudioMsg('Nama mempelai pria & wanita wajib diisi.');
      return;
    }
    setSavingInv(true);
    setStudioMsg(null);
    try {
      const res = await authFetch('/api/wedding/invitations', {
        method: 'POST',
        body: JSON.stringify({
          invitationId: editingInvId,
          profileId: editingProfId,
          groomName: groomName.trim(),
          groomParents: groomParents.trim(),
          brideName: brideName.trim(),
          brideParents: brideParents.trim(),
          groomPhotoUrl,
          bridePhotoUrl,
          couplePhotoUrl,
          preweddingVideoUrl,
          templateSlug,
          customColorsJson: { primary: customPrimary, gold: customGold },
          akadDate,
          akadTime,
          akadVenue,
          akadAddress,
          resepsiDate,
          resepsiTime,
          resepsiVenue,
          resepsiAddress: akadAddress,
          latitude,
          longitude,
          musicTrackKey,
          giftAccountsJson: bankNumber.trim()
            ? [{ bankName, accountName: `${groomName} & ${brideName}`, accountNumber: bankNumber.trim() }]
            : [],
          isPublished: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Gagal menyimpan undangan');
      setEditingInvId(data.invitation.id);
      setEditingProfId(data.profileId);
      setSelectedInvId(data.invitation.id);
      setStudioMsg(`Undangan berhasil disimpan! Link publik: /?wedding=${data.invitation.slug}`);
      await onRefresh();
    } catch (err: unknown) {
      setStudioMsg(err instanceof Error ? err.message : 'Gagal menyimpan undangan');
    } finally {
      setSavingInv(false);
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return signInWithGoogle();
    if (!evTitle.trim()) return;
    const res = await authFetch('/api/wedding/events', {
      method: 'POST',
      body: JSON.stringify({
        eventType: evType,
        title: evTitle.trim(),
        eventDate: evDate,
        venueName: evVenue.trim() || 'Venue Pernikahan',
        budgetLimitIdr: evBudget,
        budgetSpentIdr: evSpent,
        checklistJson: [
          { id: 'c1', label: 'Konfirmasi Venue & Tanggal', done: true },
          { id: 'c2', label: 'Koordinasi Tim WO & Katering', done: false },
          { id: 'c3', label: 'Finalisasi Rundown Acara', done: false },
        ],
      }),
    });
    if (res.ok) {
      setEvTitle('');
      await onRefresh();
    }
  };

  const toggleChecklist = async (ev: WeddingEventItem, itemId: string) => {
    const nextList = ev.checklistJson.map((c) => (c.id === itemId ? { ...c, done: !c.done } : c));
    await authFetch(`/api/wedding/events/${ev.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ checklistJson: nextList }),
    });
    await onRefresh();
  };

  const loadGuests = async (invId: number) => {
    if (!firebaseUser || !invId) return;
    const res = await authFetch(`/api/wedding/guests?invitationId=${invId}`);
    if (res.ok) {
      const data = await res.json();
      setGuests(data.guests || []);
    }
  };

  const handleAddGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return signInWithGoogle();
    const targetInvId = selectedInvId || myInvitations[0]?.id;
    if (!targetInvId) {
      setCheckinMsg('Buat & simpan undangan terlebih dahulu di tab Invitation Studio.');
      return;
    }
    const res = await authFetch('/api/wedding/guests', {
      method: 'POST',
      body: JSON.stringify({
        invitationId: targetInvId,
        guestName: guestName.trim(),
        familyGroup: guestGroup,
        phoneNumber: guestPhone.trim(),
      }),
    });
    if (res.ok) {
      setGuestName('');
      setGuestPhone('');
      await loadGuests(targetInvId);
    }
  };

  const handleBulkImport = async () => {
    if (!firebaseUser) return signInWithGoogle();
    const targetInvId = selectedInvId || myInvitations[0]?.id;
    if (!targetInvId || !bulkCsvText.trim()) return;
    const lines = bulkCsvText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const bulkGuests = lines.map((line) => {
      const [name, group, phone] = line.split(',').map((s) => s.trim());
      return { guestName: name, familyGroup: group || 'Tamu Undangan', phoneNumber: phone || '' };
    });
    const res = await authFetch('/api/wedding/guests', {
      method: 'POST',
      body: JSON.stringify({ invitationId: targetInvId, bulkGuests }),
    });
    if (res.ok) {
      setBulkCsvText('');
      await loadGuests(targetInvId);
    }
  };

  const handleQrCheckin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) return signInWithGoogle();
    setCheckinMsg(null);
    const res = await authFetch('/api/wedding/guests/check-in', {
      method: 'POST',
      body: JSON.stringify({ inviteToken: checkinCode.trim() }),
    });
    const data = await res.json();
    if (!res.ok) {
      setCheckinMsg(data.error || 'Token tidak valid.');
      return;
    }
    setCheckinMsg(`Check-in berhasil untuk ${data.guest.guestName} (${data.guest.familyGroup})!`);
    setCheckinCode('');
    if (selectedInvId) await loadGuests(selectedInvId);
  };

  const openGuestQr = async (g: WeddingGuestItem) => {
    const inv = myInvitations.find((i) => i.id === g.invitationId);
    const link = `${window.location.origin}/?wedding=${inv?.slug || ''}&guest=${encodeURIComponent(g.guestName)}&token=${g.inviteToken}`;
    const res = await fetch(`/api/wedding/qrcode?text=${encodeURIComponent(g.inviteToken)}`);
    const data = await res.json();
    setQrModal({ name: g.guestName, dataUrl: data.dataUrl || '', link });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'studio', label: 'Digital Invitation Studio', icon: Sparkles },
          { id: 'events', label: 'Wedding Event & Budget (9 Jenis)', icon: Calendar },
          { id: 'guests', label: 'Private Guest & QR Check-In', icon: Users },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => {
                setSubTab(t.id as typeof subTab);
                if (t.id === 'guests' && (selectedInvId || myInvitations[0]?.id)) {
                  const id = selectedInvId || myInvitations[0].id;
                  setSelectedInvId(id);
                  loadGuests(id);
                }
              }}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold border cursor-pointer ${
                active
                  ? 'bg-gradient-to-r from-blue-700 to-amber-500 text-white border-amber-400'
                  : 'bg-[#0B1A33] text-slate-300 border-slate-700'
              }`}
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DIGITAL INVITATION STUDIO */}
      {subTab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSaveInvitation} className="lg:col-span-7 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-4 text-xs">
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Heart className="w-4 h-4 text-pink-400" /> Studio Pembuat Undangan Pernikahan Otomatis
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-300 block mb-1">Nama Mempelai Pria *</label>
                <input
                  value={groomName}
                  onChange={(e) => setGroomName(e.target.value)}
                  placeholder="Contoh: Ahmad Novriyandi"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Nama Orang Tua Pria</label>
                <input
                  value={groomParents}
                  onChange={(e) => setGroomParents(e.target.value)}
                  placeholder="Putra dari Bpk... & Ibu..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Nama Mempelai Wanita *</label>
                <input
                  value={brideName}
                  onChange={(e) => setBrideName(e.target.value)}
                  placeholder="Contoh: Silvia Angreini"
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Nama Orang Tua Wanita</label>
                <input
                  value={brideParents}
                  onChange={(e) => setBrideParents(e.target.value)}
                  placeholder="Putri dari Bpk... & Ibu..."
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-slate-300 block mb-1">Foto Mempelai Pria</label>
                <div className="flex gap-1.5">
                  <input
                    value={groomPhotoUrl}
                    onChange={(e) => setGroomPhotoUrl(e.target.value)}
                    placeholder="URL / Upload"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
                  />
                  <label className="rounded-lg bg-slate-800 px-2 py-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && readFileAsDataUrl(e.target.files[0], setGroomPhotoUrl)} />
                  </label>
                </div>
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Foto Mempelai Wanita</label>
                <div className="flex gap-1.5">
                  <input
                    value={bridePhotoUrl}
                    onChange={(e) => setBridePhotoUrl(e.target.value)}
                    placeholder="URL / Upload"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
                  />
                  <label className="rounded-lg bg-slate-800 px-2 py-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 text-amber-400" />
                    <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && readFileAsDataUrl(e.target.files[0], setBridePhotoUrl)} />
                  </label>
                </div>
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Video Prewedding</label>
                <div className="flex gap-1.5">
                  <input
                    value={preweddingVideoUrl}
                    onChange={(e) => setPreweddingVideoUrl(e.target.value)}
                    placeholder="URL Video MP4"
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white"
                  />
                  <label className="rounded-lg bg-slate-800 px-2 py-1.5 cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 text-blue-400" />
                    <input type="file" accept="video/mp4,video/webm" className="hidden" onChange={(e) => e.target.files?.[0] && readFileAsDataUrl(e.target.files[0], setPreweddingVideoUrl)} />
                  </label>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-300 block mb-1">Tema & Template Undangan (16+ Pilihan)</label>
                <select
                  value={templateSlug}
                  onChange={(e) => setTemplateSlug(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  {templates.map((tpl) => (
                    <option key={tpl.slug} value={tpl.slug}>
                      {tpl.name} ({tpl.cultureOrigin})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Musik Romantis Latar</label>
                <select
                  value={musicTrackKey}
                  onChange={(e) => setMusicTrackKey(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                >
                  {WEDDING_MUSIC_TRACKS.map((tr) => (
                    <option key={tr.key} value={tr.key}>
                      {tr.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="text-slate-300 block mb-1">Tanggal Akad</label>
                <input type="date" value={akadDate} onChange={(e) => setAkadDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Jam Akad</label>
                <input value={akadTime} onChange={(e) => setAkadTime(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Tanggal Resepsi</label>
                <input type="date" value={resepsiDate} onChange={(e) => setResepsiDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Jam Resepsi</label>
                <input value={resepsiTime} onChange={(e) => setResepsiTime(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-slate-300 block mb-1">Gedung / Lokasi Akad & Resepsi</label>
                <input value={akadVenue} onChange={(e) => { setAkadVenue(e.target.value); setResepsiVenue(e.target.value); }} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">Alamat Lengkap</label>
                <input value={akadAddress} onChange={(e) => setAkadAddress(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              </div>
            </div>

            {/* Interactive Google Maps Venue Pin Selector */}
            <div className="space-y-1.5">
              <label className="text-slate-300 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-400" /> Pilih Titik Koordinat Lokasi di Google Maps ({latitude.toFixed(4)}, {longitude.toFixed(4)})
              </label>
              <div className="h-44 rounded-xl overflow-hidden border border-slate-700">
                {mapsApiKey ? (
                  <APIProvider apiKey={mapsApiKey} language="id" region="ID">
                    <GoogleMap
                      mapId="DEMO_MAP_ID"
                      defaultCenter={{ lat: latitude, lng: longitude }}
                      defaultZoom={12}
                      gestureHandling="greedy"
                      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                      onClick={(ev) => {
                        if (ev.detail.latLng) {
                          setLatitude(ev.detail.latLng.lat);
                          setLongitude(ev.detail.latLng.lng);
                        }
                      }}
                      style={{ width: '100%', height: '100%' }}
                    >
                      <AdvancedMarker position={{ lat: latitude, lng: longitude }}>
                        <Pin background="#1D4ED8" borderColor="#D4AF37" glyphColor="#FFFFFF" />
                      </AdvancedMarker>
                    </GoogleMap>
                  </APIProvider>
                ) : (
                  <div className="h-full bg-slate-900 flex items-center justify-center gap-3 p-3">
                    <input type="number" step="0.0001" value={latitude} onChange={(e) => setLatitude(Number(e.target.value))} className="w-32 rounded bg-slate-800 px-2 py-1 text-white" />
                    <input type="number" step="0.0001" value={longitude} onChange={(e) => setLongitude(Number(e.target.value))} className="w-32 rounded bg-slate-800 px-2 py-1 text-white" />
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="space-y-1 text-slate-300">
                <span className="flex items-center gap-1"><Palette className="w-3 h-3" /> Warna Utama</span>
                <input type="color" value={customPrimary} onChange={(e) => setCustomPrimary(e.target.value)} className="w-full h-8 rounded bg-transparent cursor-pointer" />
              </label>
              <label className="space-y-1 text-slate-300">
                <span className="block">Warna Emas</span>
                <input type="color" value={customGold} onChange={(e) => setCustomGold(e.target.value)} className="w-full h-8 rounded bg-transparent cursor-pointer" />
              </label>
              <div>
                <label className="text-slate-300 block mb-1">Bank Amplop</label>
                <input value={bankName} onChange={(e) => setBankName(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
              </div>
              <div>
                <label className="text-slate-300 block mb-1">No. Rekening</label>
                <input value={bankNumber} onChange={(e) => setBankNumber(e.target.value)} placeholder="Opsional" className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white" />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingInv}
              className="w-full rounded-xl bg-gradient-to-r from-blue-600 via-blue-700 to-amber-500 py-3 font-extrabold text-white cursor-pointer"
            >
              {savingInv ? 'Menyimpan ke Database...' : firebaseUser ? 'Terbitkan & Hasilkan Link Undangan Otomatis' : 'Masuk Google untuk Membuat Undangan'}
            </button>
            {studioMsg && <p className="text-emerald-300 font-semibold">{studioMsg}</p>}
          </form>

          {/* My Saved Invitations List */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3">
            <h4 className="text-sm font-extrabold text-white">Undangan Digital Saya ({myInvitations.length})</h4>
            {myInvitations.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada undangan tersimpan atas akun Anda. Isi formulir di samping untuk menerbitkan link `/wedding/nama-pasangan`.</p>
            ) : (
              myInvitations.map((inv) => {
                const url = `${window.location.origin}/?wedding=${inv.slug}`;
                return (
                  <div key={inv.id} className="rounded-xl border border-slate-700 bg-[#071224] p-3.5 space-y-2 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-bold text-white">{inv.title}</p>
                        <p className="text-[11px] text-amber-300 font-mono">/?wedding={inv.slug}</p>
                      </div>
                      <span className="rounded-full bg-emerald-950 border border-emerald-700 px-2 py-0.5 text-[10px] text-emerald-300">
                        {inv.viewsCount} views
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => onPreviewInvitation(inv.slug)}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 font-semibold text-white cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" /> Buka & Geser Slide
                      </button>
                      <button
                        onClick={() => navigator.clipboard?.writeText(url)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-600 px-2.5 py-1.5 text-slate-200 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> Salin Link
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 2: EVENT MANAGEMENT (9 EVENT TYPES) */}
      {subTab === 'events' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleCreateEvent} className="lg:col-span-5 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3 text-xs">
            <h3 className="text-base font-extrabold text-white">Tambah Rangkaian Acara & Anggaran</h3>
            <div>
              <label className="text-slate-300 block mb-1">Jenis Acara (9 Kategori Resmi)</label>
              <select value={evType} onChange={(e) => setEvType(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white">
                {eventTypes.map((et) => (
                  <option key={et} value={et}>{et}</option>
                ))}
              </select>
            </div>
            <input value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Judul Acara (misal: Lamaran Keluarga Bandung)" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
            <div className="grid grid-cols-2 gap-2">
              <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
              <input value={evVenue} onChange={(e) => setEvVenue(e.target.value)} placeholder="Lokasi / Gedung" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-slate-400 block mb-1">Anggaran Maks (Rp)</label>
                <input type="number" value={evBudget} onChange={(e) => setEvBudget(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white tabular-nums" />
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Terpakai (Rp)</label>
                <input type="number" value={evSpent} onChange={(e) => setEvSpent(Number(e.target.value))} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white tabular-nums" />
              </div>
            </div>
            <button type="submit" className="w-full rounded-xl bg-emerald-600 py-2.5 font-bold text-white cursor-pointer">
              <Plus className="w-4 h-4 inline mr-1" /> Tambah Acara ke Kalender
            </button>
          </form>

          <div className="lg:col-span-7 space-y-3">
            {myEvents.length === 0 ? (
              <div className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-6 text-xs text-slate-400">
                Belum ada acara tercatat. Tambahkan Lamaran, Pengajian, Siraman, Akad Nikah, atau Resepsi untuk melacak checklist & anggaran.
              </div>
            ) : (
              myEvents.map((ev) => {
                const pct = ev.budgetLimitIdr > 0 ? Math.min(100, Math.round((ev.budgetSpentIdr / ev.budgetLimitIdr) * 100)) : 0;
                return (
                  <div key={ev.id} className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-4 space-y-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="rounded-full bg-blue-950 border border-blue-700 px-2.5 py-0.5 text-[10px] text-blue-200 font-bold">{ev.eventType}</span>
                        <h4 className="text-sm font-bold text-white mt-1">{ev.title}</h4>
                        <p className="text-slate-400">{ev.eventDate} · {ev.venueName}</p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-amber-300 font-bold">Rp {ev.budgetSpentIdr.toLocaleString('id-ID')} / Rp {ev.budgetLimitIdr.toLocaleString('id-ID')}</p>
                        <p className="text-[10px] text-slate-400">{pct}% Anggaran Terpakai</p>
                      </div>
                    </div>
                    <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div className="h-full bg-gradient-to-r from-emerald-500 to-amber-400" style={{ width: `${pct}%` }} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ev.checklistJson.map((c) => (
                        <button
                          key={c.id}
                          onClick={() => toggleChecklist(ev, c.id)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] cursor-pointer ${
                            c.done ? 'border-emerald-600 bg-emerald-950/60 text-emerald-200' : 'border-slate-700 bg-slate-900 text-slate-300'
                          }`}
                        >
                          <CheckSquare className="w-3 h-3" /> {c.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PRIVATE GUEST MANAGEMENT & QR CHECK-IN */}
      {subTab === 'guests' && (
        <div className="space-y-5">
          {!firebaseUser ? (
            <div className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-6 text-center space-y-3">
              <p className="text-sm font-bold text-white">Daftar Tamu Pribadi Dilindungi Privasi</p>
              <p className="text-xs text-slate-300">Masuk dengan akun pemilik undangan untuk mengelola kontak tamu, kirim WhatsApp pribadi, dan verifikasi QR Check-In.</p>
              <button onClick={signInWithGoogle} className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white cursor-pointer">
                Masuk dengan Google
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 space-y-4">
                <form onSubmit={handleAddGuest} className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3 text-xs">
                  <h4 className="text-sm font-extrabold text-white">Tambah Tamu Undangan Privat</h4>
                  <select
                    value={selectedInvId}
                    onChange={(e) => {
                      const id = Number(e.target.value);
                      setSelectedInvId(id);
                      loadGuests(id);
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white"
                  >
                    {myInvitations.map((inv) => (
                      <option key={inv.id} value={inv.id}>{inv.title}</option>
                    ))}
                  </select>
                  <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Nama Tamu *" className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                  <div className="grid grid-cols-2 gap-2">
                    <input value={guestGroup} onChange={(e) => setGuestGroup(e.target.value)} placeholder="Grup (Keluarga / Kantor)" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                    <input value={guestPhone} onChange={(e) => setGuestPhone(e.target.value)} placeholder="No. WhatsApp (628...)" className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                  </div>
                  <button type="submit" className="w-full rounded-xl bg-blue-600 py-2.5 font-bold text-white cursor-pointer">
                    + Simpan Tamu & Buat Token QR
                  </button>
                </form>

                <div className="rounded-2xl border border-slate-700 bg-[#0B1A33] p-4 space-y-2 text-xs">
                  <p className="font-bold text-white">Impor Massal (Format: Nama, Grup, No.WA per baris)</p>
                  <textarea rows={3} value={bulkCsvText} onChange={(e) => setBulkCsvText(e.target.value)} placeholder={'Budi Santoso, Keluarga, 628123456789\nSiti Aminah, Sahabat, 628198765432'} className="w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white" />
                  <button onClick={handleBulkImport} className="w-full rounded-xl bg-slate-800 border border-slate-600 py-2 font-bold text-white cursor-pointer">
                    Impor Tamu Massal
                  </button>
                </div>

                <form onSubmit={handleQrCheckin} className="rounded-2xl border border-amber-500/40 bg-[#0B1A33] p-4 space-y-2 text-xs">
                  <h4 className="font-bold text-amber-300 flex items-center gap-1.5">
                    <ScanLine className="w-4 h-4" /> Konsol Check-In QR Tamu (Resepsi)
                  </h4>
                  <div className="flex gap-2">
                    <input value={checkinCode} onChange={(e) => setCheckinCode(e.target.value)} placeholder="Masukkan Token QR Tamu (GW-...)" className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-white font-mono" />
                    <button type="submit" className="rounded-xl bg-emerald-600 px-4 py-2 font-bold text-white cursor-pointer">
                      Check-In
                    </button>
                  </div>
                  {checkinMsg && <p className="text-emerald-300 font-semibold">{checkinMsg}</p>}
                </form>
              </div>

              <div className="lg:col-span-7 rounded-2xl border border-slate-700 bg-[#0B1A33] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-sm font-extrabold text-white">Daftar Tamu Privat ({guests.length})</h4>
                  <span className="text-xs text-emerald-300 tabular-nums">
                    Checked-In: {guests.filter((g) => g.checkedIn).length} / {guests.length}
                  </span>
                </div>
                <div className="space-y-2 max-h-[500px] overflow-y-auto">
                  {guests.map((g) => {
                    const inv = myInvitations.find((i) => i.id === g.invitationId);
                    const personalLink = `${window.location.origin}/?wedding=${inv?.slug || ''}&guest=${encodeURIComponent(g.guestName)}&token=${g.inviteToken}`;
                    return (
                      <div key={g.id} className="rounded-xl border border-slate-700 bg-[#071224] p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <p className="font-bold text-white flex items-center gap-1.5">
                            {g.guestName}
                            {g.checkedIn && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {g.familyGroup} · Status: {g.rsvpStatus} · Token: <span className="font-mono text-amber-300">{g.inviteToken}</span>
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button onClick={() => openGuestQr(g)} className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-white cursor-pointer">
                            <QrCode className="w-3.5 h-3.5 inline mr-1" /> QR
                          </button>
                          <a
                            href={`https://wa.me/${g.phoneNumber.replace(/[^0-9]/g, '')}?text=${encodeURIComponent(`Assalamu'alaikum ${g.guestName}, kami mengundang Anda menghadiri acara pernikahan kami. Buka undangan personal Anda: ${personalLink}`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="rounded-lg bg-emerald-600 px-2.5 py-1.5 font-semibold text-white"
                          >
                            <MessageCircle className="w-3.5 h-3.5 inline mr-1" /> Kirim WA
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {qrModal && (
            <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
              <div className="rounded-2xl bg-white text-slate-900 p-6 max-w-sm w-full text-center space-y-3">
                <h4 className="font-extrabold text-base">QR Undangan: {qrModal.name}</h4>
                <img src={qrModal.dataUrl} alt="QR Tamu" className="w-48 h-48 mx-auto border rounded-xl p-1" />
                <p className="text-[10px] font-mono break-all text-slate-500">{qrModal.link}</p>
                <button onClick={() => setQrModal(null)} className="w-full rounded-xl bg-slate-900 py-2 text-xs font-bold text-white cursor-pointer">
                  Tutup
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
