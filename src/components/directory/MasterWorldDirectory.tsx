import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Clock,
  Compass,
  Search,
  Star,
} from 'lucide-react';
import {
  MASTER_DIRECTORY_92,
  WORLD_GROUPS,
} from '../../lib/ecosystem-routes.ts';
import type { ModuleId } from '../../types/ecosystem.ts';

interface MasterWorldDirectoryProps {
  onNavigate: (mod: ModuleId) => void;
  favorites: string[];
  recentlyOpened: string[];
  onToggleFavorite: (modId: ModuleId) => void;
}

export const MasterWorldDirectory: React.FC<MasterWorldDirectoryProps> = ({
  onNavigate,
  favorites,
  recentlyOpened,
  onToggleFavorite,
}) => {
  const [selectedWorld, setSelectedWorld] = useState<'ALL' | 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J'>('ALL');
  const [query, setQuery] = useState('');

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MASTER_DIRECTORY_92.filter((item) => {
      if (selectedWorld !== 'ALL' && item.worldCode !== selectedWorld) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.slugPath.toLowerCase().includes(q) ||
        item.worldTitle.toLowerCase().includes(q)
      );
    });
  }, [selectedWorld, query]);

  const favoriteEntries = useMemo(
    () => MASTER_DIRECTORY_92.filter((item) => favorites.includes(item.moduleId)),
    [favorites]
  );

  const recentEntries = useMemo(
    () =>
      recentlyOpened
        .map((id) => MASTER_DIRECTORY_92.find((item) => item.moduleId === id))
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    [recentlyOpened]
  );

  return (
    <section className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-5 sm:p-6 space-y-5 shadow-xl">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
            <Compass className="w-3.5 h-3.5" />
            GLOBAL NAVIGATION CENTER · 10 DUNIA (A–J)
          </p>
          <h2 className="text-xl font-extrabold font-display text-white mt-0.5">
            Direktori Lengkap {MASTER_DIRECTORY_92.length} Modul PT GENVAR WORLD
          </h2>
          <p className="text-xs text-slate-400">
            Setiap modul memiliki rute URL tersendiri dan terhubung langsung ke pusat kontrol ekosistem.
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari dari 92 modul atau /url..."
            className="w-full rounded-xl border border-slate-700 bg-[#071224] pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Favorites & Recently Opened */}
      {(favoriteEntries.length > 0 || recentEntries.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {favoriteEntries.length > 0 && (
            <div className="rounded-xl border border-amber-500/30 bg-[#071224] p-3.5 space-y-2">
              <p className="text-[11px] font-bold text-amber-300 flex items-center gap-1.5">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                Modul Favorit Anda ({favoriteEntries.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {favoriteEntries.map((item) => (
                  <button
                    key={item.num}
                    onClick={() => onNavigate(item.moduleId)}
                    className="rounded-lg bg-amber-500/15 border border-amber-500/40 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 cursor-pointer"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {recentEntries.length > 0 && (
            <div className="rounded-xl border border-blue-500/30 bg-[#071224] p-3.5 space-y-2">
              <p className="text-[11px] font-bold text-blue-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-400" />
                Baru Dibuka ({recentEntries.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {recentEntries.slice(0, 6).map((item) => (
                  <button
                    key={item.num}
                    onClick={() => onNavigate(item.moduleId)}
                    className="rounded-lg bg-blue-500/15 border border-blue-500/40 px-2.5 py-1 text-[11px] font-semibold text-blue-200 hover:bg-blue-500/25 cursor-pointer"
                  >
                    {item.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* World Category Tabs A-J */}
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => setSelectedWorld('ALL')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
            selectedWorld === 'ALL'
              ? 'bg-emerald-500 text-slate-950'
              : 'bg-[#071224] border border-slate-800 text-slate-300 hover:border-blue-500'
          }`}
        >
          Semua ({MASTER_DIRECTORY_92.length})
        </button>
        {WORLD_GROUPS.map((g) => (
          <button
            key={g.code}
            onClick={() => setSelectedWorld(g.code)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
              selectedWorld === g.code
                ? 'bg-blue-600 text-white'
                : 'bg-[#071224] border border-slate-800 text-slate-300 hover:border-blue-500'
            }`}
          >
            {g.title}
          </button>
        ))}
      </div>

      {/* Directory Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {filteredEntries.map((entry) => {
          const isFav = favorites.includes(entry.moduleId);
          return (
            <div
              key={entry.num}
              className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 hover:border-emerald-500/60 transition-colors flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <button
                  onClick={() => onNavigate(entry.moduleId)}
                  className="text-left min-w-0 flex-1 cursor-pointer"
                >
                  <div className="flex items-center gap-2 text-[10px] font-mono-tabular text-emerald-400">
                    <span>#{entry.num}</span>
                    <span>·</span>
                    <span>{entry.slugPath}</span>
                  </div>
                  <h3 className="text-xs font-extrabold text-white mt-0.5 hover:text-blue-300 truncate">
                    {entry.name}
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                    {entry.description}
                  </p>
                </button>
                <button
                  onClick={() => onToggleFavorite(entry.moduleId)}
                  className="p-1 text-slate-500 hover:text-amber-400 cursor-pointer"
                  title={isFav ? 'Hapus dari Favorit' : 'Simpan ke Favorit'}
                >
                  <Star className={`w-4 h-4 ${isFav ? 'fill-amber-400 text-amber-400' : ''}`} />
                </button>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                <span className="text-[10px] text-slate-500">
                  World {entry.worldCode} · {entry.worldTitle}
                </span>
                <button
                  onClick={() => onNavigate(entry.moduleId)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-400 hover:text-blue-300 cursor-pointer"
                >
                  Buka <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
