import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Copy,
  Globe,
  Languages,
  LogIn,
  Menu,
  MessageSquarePlus,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { DivisionEmblem } from '../components/BrandLogos.tsx';
import type { AiConversationItem, AiMessageItem } from '../types/ecosystem.ts';

interface SupportedLang {
  code: string;
  label: string;
  nativeName: string;
}

const DEFAULT_LANGUAGES: SupportedLang[] = [
  { code: 'auto', label: 'Auto-Detect (Sesuai Bahasa Pengguna)', nativeName: 'Global Auto' },
  { code: 'id', label: 'Bahasa Indonesia', nativeName: 'Bahasa Indonesia' },
  { code: 'en', label: 'English (International)', nativeName: 'English' },
  { code: 'ar', label: 'Arabic (العربية)', nativeName: 'العربية' },
  { code: 'zh', label: 'Mandarin Chinese (中文)', nativeName: '中文' },
  { code: 'ja', label: 'Japanese (日本語)', nativeName: '日本語' },
  { code: 'ko', label: 'Korean (한국어)', nativeName: '한국어' },
  { code: 'es', label: 'Spanish (Español)', nativeName: 'Español' },
  { code: 'fr', label: 'French (Français)', nativeName: 'Français' },
  { code: 'de', label: 'German (Deutsch)', nativeName: 'Deutsch' },
];

const STARTER_PROMPTS = [
  'Jelaskan layanan ekosistem PT GENVAR WORLD dalam bahasa Indonesia dan Inggris.',
  'How do I secure my Google and WhatsApp accounts from phishing?',
  'اشرح خطوات تأمين البريد الإلكتروني باللغة العربية بشكل واضح.',
  '请用中文介绍如何安全备份手机照片与重要文件。',
  '日本語で安全なパスワードの作り方を教えてください。',
  '한국어로 2단계 인증이 왜 중요한지 설명해 주세요.',
];

export const GenvarAiGlobal: React.FC<{
  initialLanguage?: string;
  onBackHome?: () => void;
}> = ({ initialLanguage = 'auto', onBackHome }) => {
  const { firebaseUser, authFetch, signInWithGoogle } = useAuth();

  const [statusLoading, setStatusLoading] = useState(true);
  const [aiConfigured, setAiConfigured] = useState(false);
  const [aiModel, setAiModel] = useState('gemini-4-hydrogen');
  const [supportedLanguages, setSupportedLanguages] = useState<SupportedLang[]>(DEFAULT_LANGUAGES);

  const [selectedLang, setSelectedLang] = useState(initialLanguage);
  const [conversations, setConversations] = useState<AiConversationItem[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<
    Array<{ id: string | number; role: 'user' | 'assistant'; content: string; language?: string; createdAt?: string }>
  >([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedId, setCopiedId] = useState<string | number | null>(null);
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/ai-global/status');
      if (res.ok) {
        const data = await res.json();
        setAiConfigured(Boolean(data.configured));
        if (data.model) setAiModel(data.model);
        if (Array.isArray(data.supportedLanguages) && data.supportedLanguages.length) {
          setSupportedLanguages(data.supportedLanguages);
        }
      }
    } catch {
      setAiConfigured(false);
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadConversations = useCallback(async () => {
    if (!firebaseUser) {
      setConversations([]);
      return;
    }
    try {
      const res = await authFetch('/api/ai-global/conversations');
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch {
      // ignore
    }
  }, [authFetch, firebaseUser]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const handleSelectConversation = async (convId: number) => {
    setErrorMsg('');
    setMobileHistoryOpen(false);
    try {
      const res = await authFetch(`/api/ai-global/conversations/${convId}`);
      if (res.ok) {
        const data = await res.json();
        setActiveConvId(convId);
        const loaded: AiMessageItem[] = data.messages || [];
        setMessages(
          loaded.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            language: m.language,
            createdAt: m.createdAt,
          }))
        );
      }
    } catch {
      setErrorMsg('Gagal membuka riwayat percakapan.');
    }
  };

  const handleNewConversation = () => {
    setActiveConvId(null);
    setMessages([]);
    setErrorMsg('');
    setMobileHistoryOpen(false);
  };

  const handleDeleteConversation = async (convId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await authFetch(`/api/ai-global/conversations/${convId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        setConversations((prev) => prev.filter((c) => c.id !== convId));
        if (activeConvId === convId) {
          handleNewConversation();
        }
      }
    } catch {
      // ignore
    }
  };

  const handleSend = async (overrideText?: string) => {
    const text = (overrideText ?? inputText).trim();
    if (!text || sending) return;

    setErrorMsg('');
    if (!overrideText) setInputText('');

    const optimisticUserId = `u_${Date.now()}`;
    const currentHistory = messages.map((m) => ({ role: m.role, content: m.content }));
    setMessages((prev) => [
      ...prev,
      { id: optimisticUserId, role: 'user', content: text, language: selectedLang },
    ]);
    setSending(true);

    try {
      const res = await authFetch('/api/ai-global/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          language: selectedLang,
          conversationId: activeConvId,
          history: firebaseUser ? undefined : currentHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Asisten AI belum dapat merespons.');
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content: data.reply,
            language: data.language || selectedLang,
          },
        ]);
        if (data.conversationId && data.conversationId !== activeConvId) {
          setActiveConvId(data.conversationId);
          loadConversations();
        }
      }
    } catch {
      setErrorMsg('Koneksi ke server GENVAR AI GLOBAL terputus. Coba ulangi.');
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (id: string | number, content: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const isRtlContent = (text: string, lang?: string) => {
    if (lang === 'ar') return true;
    return /[\u0600-\u06FF]/.test(text.slice(0, 60));
  };

  return (
    <div className="space-y-5">
      {/* Top Global Assistant Bar */}
      <div className="rounded-2xl border border-slate-800 bg-[#050B18] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <DivisionEmblem divisionId="genvar_ai_global" size={44} className="shrink-0" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
              <span>PT GENVAR WORLD</span>
              <span aria-hidden="true">·</span>
              <span className="text-blue-400 font-semibold">GLOBAL AI ASSISTANT</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">24/7 Multilingual</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold font-display text-white tracking-tight truncate">
              GENVAR AI GLOBAL
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0B1A33] px-3 py-1.5 text-xs">
            <Languages className="w-4 h-4 text-blue-400 shrink-0" />
            <select
              value={selectedLang}
              onChange={(e) => setSelectedLang(e.target.value)}
              aria-label="Pilih Bahasa AI"
              className="bg-transparent text-white font-medium focus:outline-none cursor-pointer"
            >
              {supportedLanguages.map((lang) => (
                <option key={lang.code} value={lang.code} className="bg-[#0B1A33] text-white">
                  {lang.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setMobileHistoryOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#0B1A33] px-3 py-2 text-xs font-medium text-white cursor-pointer whitespace-nowrap"
          >
            <Menu className="w-4 h-4" />
            Riwayat
          </button>

          <button
            type="button"
            onClick={handleNewConversation}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap"
          >
            <MessageSquarePlus className="w-4 h-4" />
            Percakapan Baru
          </button>

          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              className="rounded-xl border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Beranda Ekosistem
            </button>
          )}
        </div>
      </div>

      {/* Transparent Server API Status Banner */}
      {!statusLoading && !aiConfigured && (
        <div className="rounded-2xl border border-amber-600/50 bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-200">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-bold text-white">
              Status Konfigurasi API AI Resmi: Belum Aktif di Secrets Server
            </p>
            <p className="leading-relaxed">
              Variabel <span className="font-mono">GEMINI_API_KEY</span> belum tersedia di environment server. GENVAR AI GLOBAL tidak pernah mensimulasikan jawaban palsu; silakan tambahkan Secrets server resmi untuk mengaktifkan respons AI langsung.
            </p>
          </div>
        </div>
      )}

      {/* Chat Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Conversation Sidebar (Desktop) */}
        <aside className="hidden lg:flex lg:col-span-3 flex-col rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3 h-[640px]">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
            <span className="text-xs font-bold text-white">Riwayat Percakapan</span>
            <span className="text-[11px] font-mono-tabular text-slate-400">
              {conversations.length}
            </span>
          </div>

          {!firebaseUser ? (
            <div className="rounded-xl border border-slate-800 bg-[#050B18] p-3.5 space-y-2.5 text-xs">
              <p className="text-slate-300 leading-relaxed">
                Masuk dengan akun PT GENVAR WORLD untuk menyimpan seluruh riwayat percakapan lintas perangkat di PostgreSQL.
              </p>
              <button
                type="button"
                onClick={signInWithGoogle}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-500 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Masuk untuk Sinkronisasi
              </button>
            </div>
          ) : conversations.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-4 text-xs text-slate-400">
              Belum ada riwayat tersimpan. Mulai percakapan pertama Anda di kanan.
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => handleSelectConversation(conv.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && handleSelectConversation(conv.id)}
                  className={`group flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs transition-colors cursor-pointer ${
                    activeConvId === conv.id
                      ? 'border-blue-500 bg-blue-950/50 text-white font-semibold'
                      : 'border-slate-800/80 bg-[#050B18] text-slate-300 hover:border-slate-700'
                  }`}
                >
                  <span className="truncate">{conv.title}</span>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteConversation(conv.id, e)}
                    className="opacity-70 hover:opacity-100 text-slate-400 hover:text-rose-400 p-1 shrink-0"
                    aria-label="Hapus percakapan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="pt-2.5 border-t border-slate-800 text-[11px] text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-blue-400 shrink-0" />
            <span className="truncate">Backend Secrets Protected · {aiModel}</span>
          </div>
        </aside>

        {/* Mobile History Drawer */}
        {mobileHistoryOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-black/75"
              onClick={() => setMobileHistoryOpen(false)}
            />
            <div className="relative z-10 w-72 max-w-[85vw] bg-[#0B1A33] border-r border-slate-800 p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-xs font-bold text-white">Riwayat Percakapan</span>
                <button
                  type="button"
                  onClick={() => setMobileHistoryOpen(false)}
                  className="text-slate-400 hover:text-white p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-1.5">
                {conversations.map((conv) => (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => handleSelectConversation(conv.id)}
                    className={`w-full text-left rounded-xl border px-3 py-2 text-xs truncate ${
                      activeConvId === conv.id
                        ? 'border-blue-500 bg-blue-950/50 text-white'
                        : 'border-slate-800 bg-[#050B18] text-slate-300'
                    }`}
                  >
                    {conv.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Chat Stream & Input */}
        <section className="lg:col-span-9 rounded-2xl border border-slate-800 bg-[#0B1A33] flex flex-col h-[640px] overflow-hidden">
          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center max-w-2xl mx-auto space-y-5 py-6">
                <div className="w-14 h-14 rounded-2xl border border-blue-500/40 bg-[#050B18] flex items-center justify-center">
                  <Globe className="w-7 h-7 text-blue-400" />
                </div>
                <div className="space-y-2">
                  <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white">
                    Asisten AI Multibahasa 24 Jam PT GENVAR WORLD
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Tanyakan apa saja dalam bahasa Indonesia, Inggris, Arab, Mandarin, Jepang, Korea, Spanyol, Prancis, Jerman, dan berbagai bahasa dunia lainnya.
                  </p>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full text-left">
                  {STARTER_PROMPTS.map((prompt, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => handleSend(prompt)}
                      className="rounded-xl border border-slate-800 bg-[#050B18] hover:border-blue-500/60 p-3 text-xs text-slate-200 transition-colors cursor-pointer leading-relaxed"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const rtl = isRtlContent(msg.content, msg.language);
                return (
                  <div
                    key={msg.id}
                    className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    <div
                      dir={rtl ? 'rtl' : 'ltr'}
                      className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 text-xs sm:text-sm leading-relaxed space-y-2 ${
                        isUser
                          ? 'bg-blue-600 text-white'
                          : 'bg-[#050B18] border border-slate-800 text-slate-100'
                      }`}
                    >
                      <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                      {!isUser && (
                        <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-slate-800/80 text-[11px] text-slate-400">
                          <span>GENVAR AI GLOBAL</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.content)}
                            className="inline-flex items-center gap-1 text-slate-300 hover:text-white cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                <span>Disalin</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>Salin</span>
                              </>
                            )}
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {sending && (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-slate-800 bg-[#050B18] px-4 py-3 text-xs text-blue-300">
                  GENVAR AI GLOBAL sedang menyusun jawaban...
                </div>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl border border-rose-700/50 bg-rose-950/40 px-4 py-3 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="border-t border-slate-800 bg-[#050B18] p-3 sm:p-4 flex items-end gap-2.5"
          >
            <textarea
              rows={2}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ketik pertanyaan dalam bahasa apa pun (Shift+Enter untuk baris baru)..."
              className="flex-1 resize-none rounded-xl border border-slate-700 bg-[#0B1A33] px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !inputText.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 disabled:opacity-50 px-4 py-3 text-xs font-semibold text-white hover:bg-blue-500 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Kirim</span>
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
