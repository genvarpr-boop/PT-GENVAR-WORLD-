import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Baby,
  BookOpen,
  Calendar,
  Camera,
  Heart,
  HeartHandshake,
  Lock,
  Plus,
  ShieldCheck,
  Smile,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import type {
  PtgwLifeRecordItem,
  UltimateEcosystemBootstrapPayload,
} from '../../types/ecosystem.ts';

interface GenvarLifePageProps {
  onBackHome: () => void;
}

const LIFE_STAGES = [
  {
    id: 'baby',
    title: '1. BABY WORLD (0–1 Tahun)',
    icon: Baby,
    color: 'text-blue-700',
    bg: 'bg-blue-50',
    education: 'Stimulasi sensorik lembut, nutrisi seimbang, imunisasi sesuai buku KIA/dokter anak, dan ikatan kasih sayang orang tua.',
    lifeSkill: 'Membangun rutinitas tidur tenang, komunikasi responsif & catatan tumbuh kembang awal.',
  },
  {
    id: 'toddler',
    title: '2. TODDLER WORLD (1–3 Tahun)',
    icon: Smile,
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    education: 'Motorik kasar & halus, pengenalan kosakata pertama, rasa aman, serta kebiasaan makan sehat.',
    lifeSkill: 'Belajar kemandirian sederhana seperti merapikan mainan dan mengenal emosi.',
  },
  {
    id: 'childhood',
    title: '3. CHILDHOOD WORLD (4–12 Tahun)',
    icon: Sparkles,
    color: 'text-sky-700',
    bg: 'bg-sky-50',
    education: 'Pendidikan karakter jujur, literasi membaca, numerasi, bermain kreatif & adab terhadap orang tua.',
    lifeSkill: 'Manajemen waktu belajar-bermain, menabung sederhana, dan empati sosial.',
  },
  {
    id: 'teenager',
    title: '4. TEENAGER WORLD (13–18 Tahun)',
    icon: BookOpen,
    color: 'text-indigo-700',
    bg: 'bg-indigo-50',
    education: 'Eksplorasi minat bakat, literasi digital aman, kesehatan mental & persiapan studi lanjut.',
    lifeSkill: 'Komunikasi asertif, kepemimpinan organisasi, dan tanggung jawab pribadi.',
  },
  {
    id: 'adult',
    title: '5. ADULT WORLD (19–35 Tahun)',
    icon: UserCheck,
    color: 'text-blue-800',
    bg: 'bg-blue-50',
    education: 'Kemandirian karier, manajemen keuangan & karier profesional, serta kesiapan membangun masa depan.',
    lifeSkill: 'Perencanaan anggaran, kolaborasi lintas tim, dan pengembangan keahlian seumur hidup.',
  },
  {
    id: 'family',
    title: '6. FAMILY WORLD',
    icon: Users,
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    education: 'Membangun rumah tangga harmonis, komunikasi saling menghargai, dan tradisi keluarga hangat.',
    lifeSkill: 'Pengelolaan keuangan keluarga, kalender kebersamaan, dan dokumentasi album privat.',
  },
  {
    id: 'parent',
    title: '7. PARENT WORLD',
    icon: HeartHandshake,
    color: 'text-blue-700',
    bg: 'bg-slate-100',
    education: 'Pengasuhan positif tanpa kekerasan, pendampingan pendidikan anak & keseimbangan kerja-keluarga.',
    lifeSkill: 'Mendengar aktif, keteladanan akhlak, dan membangun kenangan keluarga lintas generasi.',
  },
  {
    id: 'elderly',
    title: '8. ELDERLY WORLD (Lansia Mulia)',
    icon: Heart,
    color: 'text-amber-700',
    bg: 'bg-amber-50',
    education: 'Memuliakan orang tua, aktivitas ringan ramah lansia, nutrisi seimbang, dan menjaga silaturahmi cucu.',
    lifeSkill: 'Dokumentasi sejarah hidup keluarga, hobi tenang, dan pemantauan kesehatan berkala ke dokter.',
  },
];

export const GenvarLifePage: React.FC<GenvarLifePageProps> = ({ onBackHome }) => {
  const { dbUser, signInWithGoogle } = useAuth();
  const [selectedStageId, setSelectedStageId] = useState<string>('baby');
  const [activeSubTab, setActiveSubTab] = useState<'stages' | 'album' | 'birthdays' | 'stories'>('stages');
  const [records, setRecords] = useState<PtgwLifeRecordItem[]>([]);
  const [statusMsg, setStatusMsg] = useState('');

  const [form, setForm] = useState({
    recordKind: 'milestone',
    stageId: 'family',
    memberName: '',
    relationLabel: '',
    title: '',
    description: '',
    eventDate: new Date().toISOString().slice(0, 10),
    mediaUrl: '',
  });

  const loadRecords = async () => {
    try {
      const res = await megaApiFetch<UltimateEcosystemBootstrapPayload>(
        '/api/ultimate-ecosystem/bootstrap'
      );
      setRecords(res.lifeMyRecords || []);
    } catch {
      // Handled gracefully
    }
  };

  useEffect(() => {
    loadRecords();
  }, [dbUser?.id]);

  const activeStage = useMemo(
    () => LIFE_STAGES.find((s) => s.id === selectedStageId) || LIFE_STAGES[0],
    [selectedStageId]
  );

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm((prev) => ({ ...prev, mediaUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCreateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dbUser) {
      signInWithGoogle();
      return;
    }
    try {
      await megaApiFetch('/api/ultimate-ecosystem/life/records', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          isPrivate: true,
        }),
      });
      setForm({
        recordKind: form.recordKind,
        stageId: selectedStageId,
        memberName: '',
        relationLabel: '',
        title: '',
        description: '',
        eventDate: new Date().toISOString().slice(0, 10),
        mediaUrl: '',
      });
      setStatusMsg('Catatan keluarga tersimpan privat khusus akun Anda.');
      await loadRecords();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan catatan keluarga.');
    }
  };

  const handleDeleteRecord = async (id: number) => {
    try {
      await megaApiFetch(`/api/ultimate-ecosystem/life/records/${id}`, {
        method: 'DELETE',
      });
      await loadRecords();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menghapus catatan.');
    }
  };

  const albumRecords = records.filter((r) => r.recordKind === 'album_photo' || r.mediaUrl);
  const birthdayRecords = records.filter((r) => r.recordKind === 'birthday');
  const storyRecords = records.filter((r) => r.recordKind === 'family_story' || r.recordKind === 'milestone');

  return (
    <div className="rounded-3xl bg-white text-slate-900 border border-slate-200 shadow-2xl overflow-hidden">
      {/* Header Royal Blue + Emerald */}
      <div className="bg-gradient-to-r from-[#1D4ED8] via-[#1E40AF] to-[#059669] text-white px-5 sm:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2.5">
              <button
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Beranda
              </button>
              <span className="text-[11px] font-bold uppercase tracking-widest text-emerald-200">
                PT GENVAR WORLD · HUMAN LIFE JOURNEY
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight">
              GENVAR LIFE — BAYI SAMPAI TUA
            </h1>
            <p className="text-xs sm:text-sm text-blue-100">
              Pendampingan 8 Tahap Kehidupan, Album Keluarga Privat, Kalender Ulang Tahun & Kesejahteraan Lintas Generasi
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-bold">
            <Lock className="w-4 h-4 text-emerald-200" />
            Privasi Keluarga Terisolasi
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {(
            [
              { id: 'stages', label: '8 Tahap Kehidupan', icon: Sparkles },
              { id: 'album', label: `Album Keluarga Privat (${albumRecords.length})`, icon: Camera },
              { id: 'birthdays', label: `Kalender Ulang Tahun (${birthdayRecords.length})`, icon: Calendar },
              { id: 'stories', label: `Kisah & Milestone (${storyRecords.length})`, icon: BookOpen },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                  activeSubTab === tab.id
                    ? 'bg-white text-blue-800 shadow-md'
                    : 'bg-white/15 text-white hover:bg-white/25'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusMsg && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-xs font-medium text-emerald-900 flex items-center justify-between">
          <span>{statusMsg}</span>
          <button onClick={() => setStatusMsg('')} className="font-bold underline cursor-pointer">
            Tutup
          </button>
        </div>
      )}

      <div className="p-5 sm:p-8 space-y-6">
        {/* Privacy & Medical Educational Disclaimer */}
        <div className="rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-950 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
          <p>
            <strong>Privasi & Edukasi Kesehatan:</strong> Seluruh foto, milestone, dan catatan keluarga disimpan privat dengan isolasi akun pengguna (<code className="font-mono">userId</code>). Panduan tumbuh kembang dan kesejahteraan lansia bersifat edukatif serta tidak menggantikan konsultasi tenaga medis profesional.
          </p>
        </div>

        {/* 8 STAGES */}
        {activeSubTab === 'stages' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200">
                <img
                  src="/src/assets/images/pt_genvar_legacy_parents_1795788603196.jpg"
                  alt="GENVAR LIFE Multi-generational Family & Parents"
                  className="w-full h-full min-h-[220px] object-cover"
                />
              </div>
              <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-slate-50 p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                    Tahap Aktif
                  </span>
                  <h2 className="text-xl font-extrabold font-display text-slate-900">
                    {activeStage.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    <strong>Edukasi & Karakter:</strong> {activeStage.education}
                  </p>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    <strong>Kecakapan Hidup:</strong> {activeStage.lifeSkill}
                  </p>
                </div>
                <button
                  onClick={() => {
                    setForm((prev) => ({ ...prev, stageId: activeStage.id, recordKind: 'milestone' }));
                    setActiveSubTab('stories');
                  }}
                  className="self-start rounded-xl bg-blue-700 hover:bg-blue-600 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Catat Milestone Tahap Ini
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {LIFE_STAGES.map((st) => {
                const Icon = st.icon;
                const selected = st.id === selectedStageId;
                return (
                  <button
                    key={st.id}
                    onClick={() => setSelectedStageId(st.id)}
                    className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-blue-600 bg-blue-50/70 shadow-md'
                        : 'border-slate-200 bg-white hover:border-emerald-400'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-xl ${st.bg} flex items-center justify-center mb-2.5`}>
                      <Icon className={`w-5 h-5 ${st.color}`} />
                    </div>
                    <h3 className="text-xs font-extrabold text-slate-900">{st.title}</h3>
                    <p className="text-[11px] text-slate-600 mt-1 line-clamp-2">{st.education}</p>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* PRIVATE FAMILY RECORDS (ALBUM / BIRTHDAYS / STORIES) */}
        {activeSubTab !== 'stages' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form
              onSubmit={handleCreateRecord}
              className="lg:col-span-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 space-y-3"
            >
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-emerald-700" />
                Tambah Catatan Keluarga Privat
              </h3>
              <select
                value={form.recordKind}
                onChange={(e) => setForm({ ...form, recordKind: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                <option value="milestone">Milestone Tumbuh Kembang</option>
                <option value="album_photo">Foto Album Keluarga Privat</option>
                <option value="birthday">Kalender Ulang Tahun</option>
                <option value="family_story">Kisah Lintas Generasi / Sejarah Keluarga</option>
              </select>
              <select
                value={form.stageId}
                onChange={(e) => setForm({ ...form, stageId: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              >
                {LIFE_STAGES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={form.memberName}
                  onChange={(e) => setForm({ ...form, memberName: e.target.value })}
                  placeholder="Nama anggota keluarga"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
                <input
                  type="text"
                  value={form.relationLabel}
                  onChange={(e) => setForm({ ...form, relationLabel: e.target.value })}
                  placeholder="Hubungan (Anak/Ibu/Kakek)"
                  className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                />
              </div>
              <input
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Judul kenangan / milestone / ulang tahun"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <input
                type="date"
                value={form.eventDate}
                onChange={(e) => setForm({ ...form, eventDate: e.target.value })}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <textarea
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Cerita, doa, atau catatan penting keluarga"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
              />
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-white px-3 py-2 text-xs font-bold text-blue-700 cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                Unggah Foto Keluarga (Privat)
                <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
              </label>
              {form.mediaUrl && (
                <img src={form.mediaUrl} alt="Preview" className="w-full h-32 object-cover rounded-xl border border-slate-200" />
              )}
              <button
                type="submit"
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-500 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                {dbUser ? 'Simpan ke Ruang Keluarga Privat' : 'Masuk Google untuk Simpan Privat'}
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Arsip Keluarga Privat Anda ({records.length})
              </h3>
              {!dbUser ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center space-y-3">
                  <p className="text-xs text-slate-600">
                    Masuk ke akun Anda untuk mengakses dan menyimpan Album Keluarga, Kalender Ulang Tahun, serta Milestone pribadi secara terisolasi.
                  </p>
                  <button
                    onClick={signInWithGoogle}
                    className="rounded-xl bg-blue-700 text-white px-4 py-2 text-xs font-bold cursor-pointer"
                  >
                    Masuk Sekarang
                  </button>
                </div>
              ) : records.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                  Belum ada catatan keluarga tersimpan. Tambahkan momen berharga pertama Anda melalui formulir di samping.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {records
                    .filter((r) =>
                      activeSubTab === 'album'
                        ? Boolean(r.mediaUrl) || r.recordKind === 'album_photo'
                        : activeSubTab === 'birthdays'
                        ? r.recordKind === 'birthday'
                        : true
                    )
                    .map((r) => (
                      <div key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
                        {r.mediaUrl && (
                          <img src={r.mediaUrl} alt={r.title} className="w-full h-36 object-cover rounded-xl" />
                        )}
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-700">
                          <span>{r.stageId.toUpperCase()} · {r.eventDate}</span>
                          <button
                            onClick={() => handleDeleteRecord(r.id)}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <h4 className="text-sm font-extrabold text-slate-900">{r.title}</h4>
                        {(r.memberName || r.relationLabel) && (
                          <p className="text-[11px] font-semibold text-blue-700">
                            {r.memberName} {r.relationLabel ? `(${r.relationLabel})` : ''}
                          </p>
                        )}
                        <p className="text-xs text-slate-600">{r.description}</p>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
