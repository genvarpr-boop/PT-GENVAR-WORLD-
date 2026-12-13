import React, { useState } from 'react';
import {
  BookOpen,
  Bot,
  Globe,
  Languages,
  Mic,
  Volume2,
} from 'lucide-react';
import { SuiteModuleShell } from '../../components/suite51/SuiteModuleShell.tsx';
import { megaApiFetch } from '../../components/mega/mega-types.ts';
import { useAuth } from '../../context/AuthContext.tsx';
import type { ModuleId, SuiteModuleItemRecord } from '../../types/ecosystem.ts';

export const GenvarWorldLanguagePage: React.FC<{
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigateEcosystem }) => {
  const { firebaseUser } = useAuth();
  const [selectedLang, setSelectedLang] = useState<SuiteModuleItemRecord | null>(null);
  const [sourceText, setSourceText] = useState('');
  const [targetLanguage, setTargetLanguage] = useState('Bahasa Inggris (English)');
  const [aiResult, setAiResult] = useState('');
  const [aiProvider, setAiProvider] = useState('');
  const [busyAi, setBusyAi] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');
  const [sttTranscript, setSttTranscript] = useState('');

  const speakPhrase = (text: string, langCode = 'id-ID') => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeechNotice('Browser ini tidak mendukung Text-to-Speech (Web Speech API).');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode;
    utter.rate = 0.92;
    window.speechSynthesis.speak(utter);
    setSpeechNotice(`Memutar pelafalan (${langCode}): "${text}"`);
  };

  const startSpeechPractice = (langCode = 'en-US') => {
    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
        onerror: () => void;
        start: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setSpeechNotice('Pengenalan suara (STT) tidak tersedia pada browser ini.');
      return;
    }
    const r = new Rec();
    r.lang = langCode;
    r.onresult = (ev) => {
      const txt = ev.results?.[0]?.[0]?.transcript || '';
      setSttTranscript(txt);
      setSpeechNotice(`Hasil tangkapan suara (${langCode}) tercatat.`);
    };
    r.onerror = () => setSpeechNotice('Mikrofon tidak dapat diakses.');
    r.start();
  };

  const runTranslationOrChat = async (mode: 'language_translate' | 'language_chat') => {
    if (!firebaseUser) {
      setSpeechNotice('Login dengan Google terlebih dahulu untuk memakai penerjemah & tutor AI.');
      return;
    }
    if (!sourceText.trim()) return;
    setBusyAi(true);
    setSpeechNotice('');
    try {
      const prompt =
        mode === 'language_translate'
          ? `Terjemahkan teks berikut ke ${targetLanguage}, sertakan panduan pelafalan fonetik dan contoh penggunaannya:\n"${sourceText}"`
          : `Sebagai tutor bahasa ${targetLanguage}, tanggapi kalimat pelajar ini dalam ${targetLanguage} beserta terjemahan Bahasa Indonesia dan koreksi singkat bila ada:\n"${sourceText}"`;

      const res = await megaApiFetch<{ text: string; providerLabel: string }>(
        '/api/suite51/ai-assist',
        {
          method: 'POST',
          body: JSON.stringify({
            prompt,
            mode,
            moduleSlug: 'genvar_world_language',
          }),
        }
      );
      setAiResult(res.text);
      setAiProvider(res.providerLabel);
    } catch (err) {
      setSpeechNotice(err instanceof Error ? err.message : 'Gagal menghubungi layanan AI.');
    } finally {
      setBusyAi(false);
    }
  };

  return (
    <SuiteModuleShell
      moduleSlug="genvar_world_language"
      onBackHome={onBackHome}
      onNavigateEcosystem={onNavigateEcosystem}
      extraTabs={[{ id: 'translator', label: 'Penerjemah & Tutor AI' }]}
      renderWorkspace={({ data, activeExtraTab, openDetail }) => {
        const activeLang = selectedLang || data.items[0] || null;
        const langMeta = (activeLang?.metadataJson || {}) as {
          speechCode?: string;
          flag?: string;
          script?: string;
          status?: string;
          phrases?: Array<{ src: string; pron?: string; en?: string; id?: string }>;
        };

        if (activeExtraTab === 'translator') {
          return (
            <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Bot className="w-5 h-5 text-cyan-400" />
                    Penerjemah, Kamus & Latihan Percakapan AI
                  </h2>
                  <p className="text-xs text-slate-400">
                    Terjemahan multibahasa, panduan pelafalan TTS/STT, dan percakapan interaktif.
                  </p>
                </div>
                <select
                  value={targetLanguage}
                  onChange={(e) => setTargetLanguage(e.target.value)}
                  className="rounded-xl border border-slate-700 bg-[#071224] px-3 py-2 text-xs text-white"
                >
                  {data.items.map((l) => (
                    <option key={l.id} value={l.title}>
                      {l.title}
                    </option>
                  ))}
                </select>
              </div>

              <textarea
                rows={3}
                value={sourceText}
                onChange={(e) => setSourceText(e.target.value)}
                placeholder="Masukkan kata atau kalimat yang ingin diterjemahkan atau dilatih..."
                className="w-full rounded-xl border border-slate-700 bg-[#071224] p-3 text-sm text-white"
              />

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => runTranslationOrChat('language_translate')}
                  disabled={busyAi}
                  className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  {busyAi ? 'Memproses...' : 'Terjemahkan & Pelafalan'}
                </button>
                <button
                  onClick={() => runTranslationOrChat('language_chat')}
                  disabled={busyAi}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  Latihan Percakapan AI
                </button>
                <button
                  onClick={() => startSpeechPractice(langMeta.speechCode || 'en-US')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-cyan-300 cursor-pointer"
                >
                  <Mic className="w-3.5 h-3.5" />
                  Uji Ucapan (STT)
                </button>
              </div>

              {sttTranscript && (
                <p className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-800 rounded-lg px-3 py-2">
                  Tangkapan Suara: <strong>{sttTranscript}</strong>
                </p>
              )}
              {speechNotice && (
                <p className="text-xs text-cyan-300">{speechNotice}</p>
              )}
              {aiResult && (
                <div className="rounded-xl border border-cyan-700/50 bg-[#071224] p-4 space-y-1.5">
                  <p className="text-[11px] font-semibold text-cyan-400">{aiProvider}</p>
                  <p className="text-sm text-slate-200 whitespace-pre-line leading-relaxed">{aiResult}</p>
                </div>
              )}
            </section>
          );
        }

        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Catalog */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-white flex items-center gap-2">
                  <Languages className="w-4 h-4 text-cyan-400" />
                  Direktori Bahasa Terkurasi ({data.items.length})
                </h2>
              </div>
              <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
                {data.items.map((item) => {
                  const meta = (item.metadataJson || {}) as { flag?: string; status?: string };
                  const active = activeLang?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedLang(item)}
                      className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                        active
                          ? 'border-cyan-400 bg-blue-950/60'
                          : 'border-slate-800 bg-[#071224] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] text-emerald-400 font-semibold">
                        <span>{item.category}</span>
                        <span>{meta.status || item.periodLabel}</span>
                      </div>
                      <p className="text-sm font-bold text-white mt-0.5">
                        {meta.flag ? `${meta.flag} ` : ''}
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-400 line-clamp-1">{item.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dedicated Per-Language Detail Page */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              {activeLang ? (
                <>
                  <div className="border-b border-slate-800 pb-4 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-cyan-400 uppercase">
                        Halaman Bahasa Detail • {activeLang.category}
                      </p>
                      <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white mt-1">
                        {langMeta.flag ? `${langMeta.flag} ` : ''}
                        {activeLang.title}
                      </h2>
                      <p className="text-xs text-blue-300 mt-0.5">{activeLang.subtitle}</p>
                    </div>
                    <button
                      onClick={() => openDetail(activeLang)}
                      className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                    >
                      Detail Arsip
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                      <span className="text-slate-400 block">Sistem Penulisan & Aksara</span>
                      <strong className="text-white">{langMeta.script || 'Alfabet'}</strong>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                      <span className="text-slate-400 block">Status Bahasa</span>
                      <strong className="text-emerald-300">{langMeta.status || activeLang.periodLabel}</strong>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase text-cyan-400 flex items-center gap-1.5">
                      <Globe className="w-4 h-4" />
                      Sejarah & Penjelasan
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                      {activeLang.summary}
                      {'\n\n'}
                      {activeLang.body}
                    </p>
                  </div>

                  {Array.isArray(langMeta.phrases) && langMeta.phrases.length > 0 && (
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2.5">
                      <h3 className="text-xs font-bold uppercase text-emerald-400 flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4" />
                        Frasa Penting & Latihan Suara (Web Speech TTS)
                      </h3>
                      <div className="space-y-2">
                        {langMeta.phrases.map((ph, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-slate-800 bg-[#0B1A33] px-3 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div>
                              <p className="text-sm font-bold text-white">{ph.src}</p>
                              {ph.pron && (
                                <p className="text-[11px] text-cyan-300">Pelafalan: {ph.pron}</p>
                              )}
                              <p className="text-xs text-slate-300">{ph.id || ph.en}</p>
                            </div>
                            <button
                              onClick={() => speakPhrase(ph.src, langMeta.speechCode || 'en-US')}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer shrink-0"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              Dengar
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {speechNotice && <p className="text-xs text-cyan-300">{speechNotice}</p>}
                </>
              ) : null}
            </div>
          </div>
        );
      }}
    />
  );
};
