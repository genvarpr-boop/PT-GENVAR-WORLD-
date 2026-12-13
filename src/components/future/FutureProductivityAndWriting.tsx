import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bot,
  CheckCircle2,
  Copy,
  Download,
  FileEdit,
  Plus,
  Printer,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  futureApiFetch,
  type FutureDocument,
  type FutureOverviewResponse,
  type FutureProductivityEntry,
} from './future-types.ts';
import { FUTURE_DOC_TYPES } from '../../lib/future-seed-data.ts';
import type { ModuleId } from '../../types/ecosystem.ts';

interface Props {
  activeSection: 'productivity' | 'ai_writing';
  overview: FutureOverviewResponse | null;
  aiConfigured: boolean;
  isAuthenticated: boolean;
  onRequireLogin: () => void;
  onRefresh: () => Promise<void>;
  onNavigateEcosystem: (mod: ModuleId) => void;
}

const AI_PRESET_TASKS = [
  'Buat rencana masa depan 5 tahun',
  'Susun target terukur 90 hari',
  'Hasilkan ide bisnis realistis',
  'Hitung kebutuhan modal awal',
  'Buat jadwal harian & mingguan',
  'Buat strategi pertumbuhan bisnis',
  'Analisis kemajuan & hambatan',
  'Susun laporan progres resmi',
  'Buat daftar tugas prioritas',
];

const ECOSYSTEM_LINKS: Array<{ id: ModuleId; label: string; desc: string }> = [
  { id: 'television', label: 'GJTV TELEVISIÓN HD', desc: 'Siaran & VOD' },
  { id: 'genvar_connect', label: 'GENVAR CONNECT', desc: 'Nomor & OTP Global' },
  { id: 'creative_studio', label: 'GENVAR STUDIO', desc: 'Video, Audio & Desain' },
  { id: 'genvar_ai', label: 'GENVAR AI', desc: 'Asisten Multibahasa' },
  { id: 'private_business', label: 'GENVAR BUSINESS', desc: 'Brankas Eksekutif' },
  { id: 'var_alam_nusantara', label: 'VAR ALAM NUSANTARA', desc: 'Agribisnis & Alam' },
  { id: 'genvar_music', label: 'GENVAR MUSIK', desc: 'Musik & Studio DJ' },
  { id: 'genvar_muslim', label: 'GENVAR MUSLIMIN', desc: 'Qur’an & Jadwal Salat' },
  { id: 'genvar_beauty', label: 'GENVAR BEAUTY', desc: 'Kecantikan & Salon' },
  { id: 'genvar_wedding', label: 'GENVAR WEDDING', desc: 'Undangan & WO Digital' },
];

export const FutureProductivityAndWriting: React.FC<Props> = ({
  activeSection,
  overview,
  aiConfigured,
  isAuthenticated,
  onRequireLogin,
  onRefresh,
  onNavigateEcosystem,
}) => {
  // === 10. PRODUCTIVITY WITH AUTOSAVE ===
  const [prodTab, setProdTab] = useState<
    'todo' | 'daily_note' | 'idea_book' | 'success_journal' | 'priority' | 'target_weekly' | 'target_monthly' | 'history'
  >('todo');
  const [newProdTitle, setNewProdTitle] = useState('');
  const [newProdPriority, setNewProdPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [newProdDue, setNewProdDue] = useState('');
  const [selectedEntry, setSelectedEntry] = useState<FutureProductivityEntry | null>(null);
  const [draftProdContent, setDraftProdContent] = useState('');
  const [prodSaveState, setProdSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const prodTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // === 7 & 14. AI & AUTOMATIC WRITING ===
  const [aiTask, setAiTask] = useState(AI_PRESET_TASKS[0]);
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiCandidate, setAiCandidate] = useState('');

  const [selectedDocId, setSelectedDocId] = useState<number | null>(null);
  const [docType, setDocType] = useState<string>(FUTURE_DOC_TYPES[0]);
  const [docTitle, setDocTitle] = useState('');
  const [docContent, setDocContent] = useState('');
  const [docSaveState, setDocSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [shareFeedback, setShareFeedback] = useState('');
  const docTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const entries = overview?.productivity || [];
  const filteredEntries = entries.filter((e) =>
    prodTab === 'history' ? e.isCompleted : e.entryType === prodTab && !e.isCompleted
  );

  const selectProdEntry = (entry: FutureProductivityEntry) => {
    setSelectedEntry(entry);
    setDraftProdContent(entry.content);
    setProdSaveState('idle');
  };

  const handleProdContentChange = (val: string) => {
    setDraftProdContent(val);
    if (!selectedEntry || !isAuthenticated) return;
    setProdSaveState('saving');
    if (prodTimerRef.current) clearTimeout(prodTimerRef.current);
    const id = selectedEntry.id;
    prodTimerRef.current = setTimeout(async () => {
      try {
        await futureApiFetch(`/productivity/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ content: val }),
        });
        setProdSaveState('saved');
        await onRefresh();
      } catch {
        setProdSaveState('idle');
      }
    }, 650);
  };

  const addProdEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    if (!newProdTitle.trim()) return;
    const typeToCreate = prodTab === 'history' ? 'todo' : prodTab;
    const res = await futureApiFetch<{ entry: FutureProductivityEntry }>('/productivity', {
      method: 'POST',
      body: JSON.stringify({
        entryType: typeToCreate,
        title: newProdTitle,
        content: '',
        priority: newProdPriority,
        dueDate: newProdDue,
      }),
    });
    setNewProdTitle('');
    setSelectedEntry(res.entry);
    setDraftProdContent('');
    await onRefresh();
  };

  const toggleProdComplete = async (entry: FutureProductivityEntry) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    await futureApiFetch(`/productivity/${entry.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isCompleted: !entry.isCompleted }),
    });
    await onRefresh();
  };

  const deleteProdEntry = async (id: number) => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    await futureApiFetch(`/productivity/${id}`, { method: 'DELETE' });
    if (selectedEntry?.id === id) setSelectedEntry(null);
    await onRefresh();
  };

  // --- DOCS & AI ---
  const docs = overview?.docs || [];
  const activeDoc = docs.find((d) => d.id === selectedDocId) || null;

  useEffect(() => {
    if (!activeDoc && docs.length > 0 && selectedDocId === null) {
      setSelectedDocId(docs[0].id);
      setDocType(docs[0].docType);
      setDocTitle(docs[0].title);
      setDocContent(docs[0].content);
    }
  }, [docs, activeDoc, selectedDocId]);

  const loadDocIntoEditor = (doc: FutureDocument) => {
    setSelectedDocId(doc.id);
    setDocType(doc.docType);
    setDocTitle(doc.title);
    setDocContent(doc.content);
    setDocSaveState('idle');
  };

  const triggerDocAutosave = (nextTitle: string, nextContent: string, nextType: string) => {
    if (!selectedDocId || !isAuthenticated) return;
    setDocSaveState('saving');
    if (docTimerRef.current) clearTimeout(docTimerRef.current);
    const id = selectedDocId;
    docTimerRef.current = setTimeout(async () => {
      try {
        await futureApiFetch(`/documents/${id}`, {
          method: 'PUT',
          body: JSON.stringify({ title: nextTitle, content: nextContent, docType: nextType }),
        });
        setDocSaveState('saved');
        await onRefresh();
      } catch {
        setDocSaveState('idle');
      }
    }, 700);
  };

  const createDocument = async () => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    const title = docTitle.trim() || `${docType} — ${new Date().toISOString().slice(0, 10)}`;
    const res = await futureApiFetch<{ document: FutureDocument }>('/documents', {
      method: 'POST',
      body: JSON.stringify({
        docType,
        title,
        content: docContent,
        aiDraft: aiCandidate,
      }),
    });
    setSelectedDocId(res.document.id);
    setDocTitle(res.document.title);
    setDocSaveState('saved');
    await onRefresh();
  };

  const runFutureAi = async () => {
    if (!isAuthenticated) {
      onRequireLogin();
      return;
    }
    if (!aiPrompt.trim()) return;
    setAiBusy(true);
    setAiError('');
    try {
      const m = overview?.metrics;
      const contextSummary = m
        ? `Impian aktif: ${m.dreamsTotal}, Rencana: ${m.plansTotal}, Proyek Bisnis: ${m.businessCount}, Saldo Kas Bersih: Rp ${m.netCashflowIdr}`
        : 'Pengguna baru PT GENVAR WORLD';

      const res = await futureApiFetch<{ text: string }>('/ai/generate', {
        method: 'POST',
        body: JSON.stringify({
          taskType: aiTask,
          prompt: aiPrompt,
          contextSummary,
        }),
      });
      // Non-destructive: store AI draft separately so user's current manual text is NEVER overwritten without consent!
      setAiCandidate(res.text);
    } catch (err: unknown) {
      setAiError(err instanceof Error ? err.message : 'Gagal menjalankan AI.');
    } finally {
      setAiBusy(false);
    }
  };

  const insertAiDraft = (mode: 'append' | 'replace') => {
    if (!aiCandidate) return;
    const next = mode === 'append' && docContent.trim()
      ? `${docContent.trim()}\n\n--- Draf Bantuan AI ---\n${aiCandidate}`
      : aiCandidate;
    setDocContent(next);
    if (!docTitle.trim()) setDocTitle(`${docType}: ${aiPrompt.slice(0, 48)}`);
    if (selectedDocId) triggerDocAutosave(docTitle, next, docType);
  };

  const downloadDocument = (ext: 'txt' | 'html') => {
    const safeTitle = (docTitle || 'dokumen-genvar-future').replace(/[^a-z0-9-_]+/gi, '-');
    const bodyText =
      ext === 'html'
        ? `<!doctype html><html lang="id"><head><meta charset="utf-8"><title>${docTitle}</title><style>body{font-family:sans-serif;max-width:780px;margin:40px auto;line-height:1.6;color:#0f172a;}h1{color:#1d4ed8;}pre{white-space:pre-wrap;font-family:inherit;}</style></head><body><p>PT GENVAR WORLD — ${docType}</p><h1>${docTitle}</h1><pre>${docContent}</pre></body></html>`
        : `${docTitle}\n(${docType} — PT GENVAR WORLD)\n\n${docContent}`;
    const blob = new Blob([bodyText], {
      type: ext === 'html' ? 'text/html;charset=utf-8' : 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${safeTitle}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleSharePublic = async () => {
    if (!activeDoc || !isAuthenticated) return;
    const nextShared = !activeDoc.isPublicShared;
    await futureApiFetch(`/documents/${activeDoc.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isPublicShared: nextShared }),
    });
    await onRefresh();
    if (nextShared && activeDoc.shareToken) {
      const shareUrl = `${window.location.origin}/?future_doc=${encodeURIComponent(activeDoc.shareToken)}`;
      try {
        await navigator.clipboard.writeText(shareUrl);
        setShareFeedback(`Tautan berbagi aktif & disalin: ${shareUrl}`);
      } catch {
        setShareFeedback(`Tautan berbagi aktif: ${shareUrl}`);
      }
    } else {
      setShareFeedback('Berbagi publik dimatikan.');
    }
  };

  return (
    <div className="space-y-6">
      {/* 10. GENVAR PRODUCTIVITY CENTER */}
      {activeSection === 'productivity' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'todo', label: 'Daftar Tugas' },
              { id: 'priority', label: 'Daftar Prioritas' },
              { id: 'daily_note', label: 'Catatan Harian' },
              { id: 'idea_book', label: 'Buku Ide' },
              { id: 'success_journal', label: 'Jurnal Sukses' },
              { id: 'target_weekly', label: 'Target Mingguan' },
              { id: 'target_monthly', label: 'Target Bulanan' },
              { id: 'history', label: 'Riwayat Selesai' },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => {
                  setProdTab(t.id as typeof prodTab);
                  setSelectedEntry(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold border cursor-pointer ${
                  prodTab === t.id
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#0B1A33] border-slate-800 text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-4">
              {prodTab !== 'history' && (
                <form
                  onSubmit={addProdEntry}
                  className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-2.5"
                >
                  <input
                    value={newProdTitle}
                    onChange={(e) => setNewProdTitle(e.target.value)}
                    placeholder="Tambah tugas, ide, atau catatan baru..."
                    required
                    className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                  />
                  <div className="flex items-center gap-2">
                    <select
                      value={newProdPriority}
                      onChange={(e) => setNewProdPriority(e.target.value as 'high' | 'medium' | 'low')}
                      className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                    >
                      <option value="high">Tinggi</option>
                      <option value="medium">Sedang</option>
                      <option value="low">Normal</option>
                    </select>
                    <input
                      type="date"
                      value={newProdDue}
                      onChange={(e) => setNewProdDue(e.target.value)}
                      className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="ml-auto rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 inline" /> Tambah
                    </button>
                  </div>
                </form>
              )}

              <div className="space-y-2">
                {filteredEntries.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-700 bg-[#0B1A33] p-6 text-center text-xs text-slate-400">
                    Belum ada entri di tab ini.
                  </div>
                ) : (
                  filteredEntries.map((entry) => (
                    <div
                      key={entry.id}
                      onClick={() => selectProdEntry(entry)}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 cursor-pointer ${
                        selectedEntry?.id === entry.id
                          ? 'border-blue-500 bg-blue-600/15'
                          : 'border-slate-800 bg-[#0B1A33]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleProdComplete(entry);
                          }}
                          className={`cursor-pointer ${
                            entry.isCompleted ? 'text-emerald-400' : 'text-slate-500 hover:text-blue-400'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white truncate">{entry.title}</p>
                          <p className="text-[10px] text-slate-400">
                            {entry.priority} {entry.dueDate ? `· ${entry.dueDate}` : ''}
                          </p>
                        </div>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteProdEntry(entry.id);
                        }}
                        className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white">
                  {selectedEntry ? selectedEntry.title : 'Editor Detail & Autosave'}
                </h4>
                <span className="text-[11px] font-mono text-emerald-400">
                  {prodSaveState === 'saving'
                    ? 'Menyimpan otomatis...'
                    : prodSaveState === 'saved'
                    ? 'Tersimpan otomatis ke PostgreSQL'
                    : 'Autosave aktif'}
                </span>
              </div>
              {selectedEntry ? (
                <textarea
                  rows={12}
                  value={draftProdContent}
                  onChange={(e) => handleProdContentChange(e.target.value)}
                  placeholder="Tulis isi catatan, ide, jurnal sukses, atau langkah kerja Anda di sini. Perubahan disimpan otomatis saat Anda mengetik..."
                  className="w-full rounded-xl border border-slate-700 bg-[#071224] p-4 text-xs text-white leading-relaxed"
                />
              ) : (
                <p className="text-xs text-slate-400 py-10 text-center">
                  Pilih salah satu item di sebelah kiri untuk menulis detail dengan fitur simpan otomatis.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7 & 14. GENVAR FUTURE AI + AUTOMATIC WRITING STUDIO */}
      {activeSection === 'ai_writing' && (
        <div className="space-y-6">
          {/* AI Assistant Panel */}
          <div className="rounded-2xl border border-blue-700/60 bg-[#0B1A33] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <Bot className="w-5 h-5 text-blue-400" />
                  GENVAR Future AI Studio
                </h3>
                <p className="text-xs text-slate-400">
                  Buat rencana masa depan, ide bisnis, modal, jadwal, strategi, laporan & daftar tugas lalu sunting hasilnya secara bebas.
                </p>
              </div>
              <span className={`text-[11px] font-semibold ${aiConfigured ? 'text-emerald-400' : 'text-amber-300'}`}>
                {aiConfigured ? 'Mesin AI Server Siap' : 'AI Server belum dikonfigurasi (Mode Manual Aktif)'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <select
                value={aiTask}
                onChange={(e) => setAiTask(e.target.value)}
                className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              >
                {AI_PRESET_TASKS.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              <input
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                placeholder="Jelaskan konteks Anda (mis. Ingin bangun usaha agribisnis ekspor modal Rp 25 juta)"
                className="md:col-span-2 rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
              />
              <button
                onClick={runFutureAi}
                disabled={aiBusy}
                className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-3.5 h-3.5 inline mr-1" />
                {aiBusy ? 'Menyusun Draf...' : 'Buat Draf AI'}
              </button>
            </div>

            {aiError && (
              <div className="rounded-xl border border-amber-700/70 bg-amber-950/50 p-3 text-xs text-amber-200">
                {aiError}
              </div>
            )}

            {aiCandidate && (
              <div className="rounded-xl border border-slate-700 bg-[#071224] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-400">
                    Hasil Draf AI (Aman — Tidak Menimpa Tulisan Manual Anda Secara Otomatis)
                  </span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => insertAiDraft('append')}
                      className="rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1 text-[11px] font-bold text-white cursor-pointer"
                    >
                      Sisipkan ke Editor
                    </button>
                    <button
                      onClick={() => insertAiDraft('replace')}
                      className="rounded-lg border border-slate-600 px-3 py-1 text-[11px] font-semibold text-slate-200 cursor-pointer"
                    >
                      Ganti Isi Editor
                    </button>
                  </div>
                </div>
                <pre className="text-xs text-slate-200 whitespace-pre-wrap font-sans max-h-48 overflow-y-auto">
                  {aiCandidate}
                </pre>
              </div>
            )}
          </div>

          {/* 14. AUTOMATIC WRITING & DOCUMENT STUDIO */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <FileEdit className="w-4 h-4 text-emerald-400" />
                  Arsip Dokumen ({docs.length})
                </h4>
                <button
                  onClick={() => {
                    setSelectedDocId(null);
                    setDocTitle('');
                    setDocContent('');
                  }}
                  className="text-xs text-blue-400 hover:text-blue-300 font-semibold cursor-pointer"
                >
                  + Dokumen Baru
                </button>
              </div>
              <div className="space-y-2 max-h-[380px] overflow-y-auto">
                {docs.map((d) => (
                  <div
                    key={d.id}
                    onClick={() => loadDocIntoEditor(d)}
                    className={`rounded-xl border p-3 flex items-center justify-between gap-2 cursor-pointer ${
                      selectedDocId === d.id ? 'border-blue-500 bg-blue-600/15' : 'border-slate-800 bg-[#071224]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-[10px] text-emerald-400 font-semibold">{d.docType}</p>
                      <p className="text-xs font-bold text-white truncate">{d.title}</p>
                    </div>
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        await futureApiFetch(`/documents/${d.id}`, { method: 'DELETE' });
                        if (selectedDocId === d.id) setSelectedDocId(null);
                        await onRefresh();
                      }}
                      className="text-rose-400 hover:text-rose-300 p-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={docType}
                    onChange={(e) => {
                      setDocType(e.target.value);
                      triggerDocAutosave(docTitle, docContent, e.target.value);
                    }}
                    className="rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
                  >
                    {FUTURE_DOC_TYPES.map((dt) => (
                      <option key={dt} value={dt}>{dt}</option>
                    ))}
                  </select>
                  <span className="text-[11px] font-mono text-emerald-400">
                    {docSaveState === 'saving'
                      ? 'Menyimpan otomatis...'
                      : docSaveState === 'saved'
                      ? 'Tersimpan'
                      : selectedDocId
                      ? 'Autosave siap'
                      : 'Draf baru (klik Simpan)'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={createDocument}
                    className="rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                  >
                    {selectedDocId ? 'Duplikat Baru' : 'Simpan Dokumen'}
                  </button>
                  <button
                    onClick={() => downloadDocument('txt')}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:text-white cursor-pointer"
                    title="Download TXT"
                  >
                    <Download className="w-3.5 h-3.5 inline mr-1" />TXT
                  </button>
                  <button
                    onClick={() => downloadDocument('html')}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:text-white cursor-pointer"
                    title="Download HTML siap cetak"
                  >
                    HTML
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-xs text-slate-200 hover:text-white cursor-pointer"
                    title="Cetak dokumen"
                  >
                    <Printer className="w-3.5 h-3.5 inline" />
                  </button>
                  {activeDoc && (
                    <button
                      onClick={toggleSharePublic}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                        activeDoc.isPublicShared
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-700 text-slate-200'
                      }`}
                    >
                      <Share2 className="w-3.5 h-3.5 inline mr-1" />
                      {activeDoc.isPublicShared ? 'Dibagikan' : 'Bagikan Link'}
                    </button>
                  )}
                </div>
              </div>

              {shareFeedback && (
                <div className="rounded-lg border border-emerald-700 bg-emerald-950/60 px-3 py-2 text-xs text-emerald-200 flex items-center justify-between">
                  <span className="truncate">{shareFeedback}</span>
                  <Copy className="w-3.5 h-3.5 shrink-0" />
                </div>
              )}

              <input
                value={docTitle}
                onChange={(e) => {
                  setDocTitle(e.target.value);
                  triggerDocAutosave(e.target.value, docContent, docType);
                }}
                placeholder="Judul dokumen (mis. Rencana Keuangan & Proposal Usaha PT GENVAR)"
                className="w-full rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-sm font-bold text-white"
              />
              <textarea
                rows={13}
                value={docContent}
                onChange={(e) => {
                  setDocContent(e.target.value);
                  triggerDocAutosave(docTitle, e.target.value, docType);
                }}
                placeholder="Mulai menulis secara manual atau sisipkan draf dari GENVAR Future AI di atas. Perubahan tersimpan otomatis..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] p-4 text-xs text-white leading-relaxed"
              />
            </div>
          </div>

          {/* 17. ECOSYSTEM INTEGRATION BAR */}
          <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-3">
            <h4 className="text-sm font-bold text-white">
              Integrasi Langsung Ekosistem PT GENVAR WORLD
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {ECOSYSTEM_LINKS.map((lnk) => (
                <button
                  key={lnk.id}
                  onClick={() => onNavigateEcosystem(lnk.id)}
                  className="rounded-xl border border-slate-800 bg-[#071224] hover:border-blue-500 p-3 text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-white">
                    <span className="truncate">{lnk.label}</span>
                    <ArrowUpRight className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                  </div>
                  <p className="text-[10px] text-slate-400 mt-0.5 truncate">{lnk.desc}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
