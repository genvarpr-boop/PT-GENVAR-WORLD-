import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Crown,
  Landmark,
  MapPin,
  ScrollText,
} from 'lucide-react';
import { SuiteModuleShell } from '../../components/suite51/SuiteModuleShell.tsx';
import { PAHLAWAN_QUIZ_QUESTIONS } from '../../lib/suite-51-70-seed.ts';
import type { ModuleId, SuiteModuleItemRecord } from '../../types/ecosystem.ts';

export const GenvarPahlawanPage: React.FC<{
  onBackHome: () => void;
  onNavigateEcosystem?: (mod: ModuleId) => void;
}> = ({ onBackHome, onNavigateEcosystem }) => {
  const [selectedHero, setSelectedHero] = useState<SuiteModuleItemRecord | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, number>>({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);

  const quizScore = PAHLAWAN_QUIZ_QUESTIONS.reduce(
    (acc, q) => (quizAnswers[q.id] === q.answerIndex ? acc + 1 : acc),
    0
  );

  return (
    <SuiteModuleShell
      moduleSlug="genvar_pahlawan"
      onBackHome={onBackHome}
      onNavigateEcosystem={onNavigateEcosystem}
      extraTabs={[
        { id: 'timeline', label: 'Timeline & Kerajaan' },
        { id: 'quiz', label: 'Kuis Sejarah RI' },
      ]}
      renderWorkspace={({ data, activeExtraTab, openDetail }) => {
        const heroes = data.items.filter(
          (i) =>
            i.itemKind === 'hero' ||
            ['Pahlawan Nasional', 'Tokoh Pendidikan', 'Tokoh Budaya', 'Sejarah Daerah'].includes(
              i.category
            )
        );
        const currentHero = selectedHero || heroes[0] || data.items[0] || null;
        const heroMeta = (currentHero?.metadataJson || {}) as {
          birthDate?: string;
          birthPlace?: string;
          deathDate?: string;
          decree?: string;
          lat?: number;
          lng?: number;
          timeline?: string[];
        };

        if (activeExtraTab === 'timeline') {
          return (
            <div className="space-y-4">
              <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-400" />
                  Garis Waktu Sejarah Kerajaan, Perjuangan & Kemerdekaan Indonesia
                </h2>
                <div className="space-y-3">
                  {data.items.map((item) => {
                    const meta = (item.metadataJson || {}) as { lat?: number; lng?: number; timeline?: string[] };
                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-slate-800 bg-[#071224] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-amber-300 font-semibold">
                            <span>{item.periodLabel || 'Nusantara'}</span>
                            <span>• {item.category}</span>
                            {typeof meta.lat === 'number' && typeof meta.lng === 'number' && (
                              <span className="inline-flex items-center gap-1 text-emerald-400">
                                <MapPin className="w-3 h-3" />
                                {meta.lat.toFixed(2)}, {meta.lng.toFixed(2)}
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-bold text-white">{item.title}</h3>
                          <p className="text-xs text-slate-300">{item.summary}</p>
                        </div>
                        <button
                          onClick={() => openDetail(item)}
                          className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white whitespace-nowrap cursor-pointer shrink-0"
                        >
                          Baca Arsip
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          );
        }

        if (activeExtraTab === 'quiz') {
          return (
            <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-white flex items-center gap-2">
                    <Award className="w-5 h-5 text-amber-400" />
                    Kuis Sejarah Nasional & Pahlawan Indonesia
                  </h2>
                  <p className="text-xs text-slate-400">
                    Uji wawasan sejarah perjuangan kemerdekaan dan tokoh pendidikan Indonesia.
                  </p>
                </div>
                {quizSubmitted && (
                  <div className="rounded-xl bg-emerald-950/60 border border-emerald-600 px-4 py-2 text-xs font-bold text-emerald-300 font-mono-tabular">
                    Skor Anda: {quizScore} / {PAHLAWAN_QUIZ_QUESTIONS.length} (
                    {Math.round((quizScore / PAHLAWAN_QUIZ_QUESTIONS.length) * 100)}%)
                  </div>
                )}
              </div>

              <div className="space-y-4">
                {PAHLAWAN_QUIZ_QUESTIONS.map((q, idx) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2.5"
                  >
                    <p className="text-sm font-bold text-white">
                      {idx + 1}. {q.question}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => {
                        const chosen = quizAnswers[q.id] === oIdx;
                        const isRight = quizSubmitted && oIdx === q.answerIndex;
                        const isWrong = quizSubmitted && chosen && oIdx !== q.answerIndex;
                        return (
                          <button
                            key={oIdx}
                            onClick={() => {
                              if (!quizSubmitted) {
                                setQuizAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                              }
                            }}
                            className={`text-left rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition-colors ${
                              isRight
                                ? 'border-emerald-500 bg-emerald-950/70 text-emerald-200 font-bold'
                                : isWrong
                                ? 'border-rose-500 bg-rose-950/70 text-rose-200'
                                : chosen
                                ? 'border-cyan-400 bg-blue-950/80 text-white font-bold'
                                : 'border-slate-700 bg-slate-900/70 text-slate-300 hover:border-blue-500'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {quizSubmitted && (
                      <p className="text-xs text-cyan-300 pt-1">
                        <CheckCircle2 className="w-3.5 h-3.5 inline mr-1" />
                        {q.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setQuizSubmitted(true)}
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-5 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Periksa Jawaban
                </button>
                {quizSubmitted && (
                  <button
                    onClick={() => {
                      setQuizAnswers({});
                      setQuizSubmitted(false);
                    }}
                    className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs text-slate-200 cursor-pointer"
                  >
                    Ulangi Kuis
                  </button>
                )}
              </div>
            </section>
          );
        }

        // Default Workspace: Museum Digital + Individual Hero Profile Page
        return (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Hero Roster */}
            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-amber-400" />
                Direktori Profil Pahlawan & Tokoh Sejarah ({data.items.length})
              </h2>
              <div className="space-y-2 max-h-[560px] overflow-y-auto pr-1">
                {data.items.map((item) => {
                  const active = currentHero?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => setSelectedHero(item)}
                      className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-400/80 bg-gradient-to-r from-red-950/50 to-blue-950/60'
                          : 'border-slate-800 bg-[#071224] hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px] text-amber-300 font-semibold">
                        <span>{item.category}</span>
                        <span>{item.periodLabel}</span>
                      </div>
                      <p className="text-sm font-bold text-white mt-0.5">{item.title}</p>
                      <p className="text-xs text-slate-400 line-clamp-1">{item.subtitle}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Individual Dedicated Hero Profile Panel */}
            <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 space-y-4">
              {currentHero ? (
                <>
                  <div className="border-b border-slate-800 pb-4 flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                        Halaman Profil Pahlawan & Arsip • {currentHero.category}
                      </p>
                      <h2 className="text-xl sm:text-2xl font-extrabold font-display text-white mt-1">
                        {currentHero.title}
                      </h2>
                      <p className="text-xs sm:text-sm text-blue-300 mt-0.5">{currentHero.subtitle}</p>
                    </div>
                    <button
                      onClick={() => openDetail(currentHero)}
                      className="rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer whitespace-nowrap"
                    >
                      Buka Halaman Penuh
                    </button>
                  </div>

                  {currentHero.mediaUrl && (
                    <img
                      src={currentHero.mediaUrl}
                      alt={currentHero.title}
                      className="w-full max-h-64 rounded-xl object-cover border border-slate-800"
                    />
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                      <span className="text-slate-400 block">Wilayah / Asal</span>
                      <strong className="text-white">{heroMeta.birthPlace || currentHero.region}</strong>
                    </div>
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-3">
                      <span className="text-slate-400 block">Periode / Lahir–Wafat</span>
                      <strong className="text-white">
                        {heroMeta.birthDate
                          ? `${heroMeta.birthDate} – ${heroMeta.deathDate || ''}`
                          : currentHero.periodLabel}
                      </strong>
                    </div>
                    {heroMeta.decree && (
                      <div className="rounded-xl border border-slate-800 bg-[#071224] p-3 sm:col-span-2">
                        <span className="text-slate-400 block">Dasar Penetapan Gelar Pahlawan</span>
                        <strong className="text-emerald-300">{heroMeta.decree}</strong>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2">
                    <h3 className="text-xs font-bold uppercase text-cyan-400 flex items-center gap-1.5">
                      <BookOpen className="w-4 h-4" />
                      Biografi & Perjuangan
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                      {currentHero.summary}
                      {'\n\n'}
                      {currentHero.body}
                    </p>
                  </div>

                  {Array.isArray(heroMeta.timeline) && heroMeta.timeline.length > 0 && (
                    <div className="rounded-xl border border-slate-800 bg-[#071224] p-4 space-y-2">
                      <h3 className="text-xs font-bold uppercase text-amber-400 flex items-center gap-1.5">
                        <Calendar className="w-4 h-4" />
                        Linimasa Perjuangan
                      </h3>
                      <ul className="space-y-1.5 text-xs text-slate-200">
                        {heroMeta.timeline.map((t, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <span className="text-amber-400 font-bold">•</span>
                            <span>{t}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5">
                      <ScrollText className="w-3.5 h-3.5 text-emerald-400" />
                      Sumber: {currentHero.sourceName}
                    </span>
                    {typeof heroMeta.lat === 'number' && typeof heroMeta.lng === 'number' && (
                      <span className="inline-flex items-center gap-1 text-cyan-400 font-mono-tabular">
                        <MapPin className="w-3.5 h-3.5" />
                        Peta Sejarah: {heroMeta.lat.toFixed(4)}, {heroMeta.lng.toFixed(4)}
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-slate-400">Pilih profil pahlawan di sebelah kiri.</p>
              )}
            </div>
          </div>
        );
      }}
    />
  );
};
