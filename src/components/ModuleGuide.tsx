import React, { useState } from 'react';
import { HelpCircle, ChevronDown, ChevronUp, Plus } from 'lucide-react';

interface ModuleGuideProps {
  title: string;
  subtitle: string;
  stepsId: string[];
  stepsEn: string[];
  onCreateClick?: () => void;
  createLabel?: string;
}

export const ModuleGuide: React.FC<ModuleGuideProps> = ({
  title,
  subtitle,
  stepsId,
  stepsEn,
  onCreateClick,
  createLabel = 'Tambah Baru',
}) => {
  const [open, setOpen] = useState(false);

  return (
    <div className="mb-6 rounded-2xl border border-slate-800 bg-[#0B1A33]/90 p-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl sm:text-2xl font-bold font-display text-white tracking-tight text-balance">
            {title}
          </h2>
          <p className="text-sm text-slate-300 mt-1">{subtitle}</p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => setOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5 text-blue-400" />
            Petunjuk / Guide
            {open ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {onCreateClick && (
            <button
              onClick={onCreateClick}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {createLabel}
            </button>
          )}
        </div>
      </div>

      {open && (
        <div className="mt-4 pt-4 border-t border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
          <div>
            <p className="font-semibold text-emerald-400 mb-1.5">
              Panduan Bahasa Indonesia
            </p>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              {stepsId.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
          <div>
            <p className="font-semibold text-blue-400 mb-1.5">
              English Quick Guide
            </p>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              {stepsEn.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </div>
  );
};
