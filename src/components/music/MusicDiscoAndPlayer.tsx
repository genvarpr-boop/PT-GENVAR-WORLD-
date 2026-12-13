import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  Heart,
  ListMusic,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Repeat,
  Shuffle,
  SkipBack,
  SkipForward,
  Sliders,
  Sparkles,
  Volume2,
  Zap,
} from 'lucide-react';
import { musicAudioEngine, type EqBands } from '../../lib/music-audio-engine.ts';
import type { MusicTrackItem } from '../../types/ecosystem.ts';

function fmtTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

interface MusicPlayerBarProps {
  currentTrack: MusicTrackItem | null;
  queue: MusicTrackItem[];
  isPlaying: boolean;
  currentTimeSec: number;
  durationSec: number;
  repeatMode: 'off' | 'one' | 'all';
  shuffleOn: boolean;
  favoriteIds: number[];
  offlineSavedIds: number[];
  eqBands: EqBands;
  onTogglePlay: () => void;
  onNext: () => void;
  onPrev: () => void;
  onToggleRepeat: () => void;
  onToggleShuffle: () => void;
  onSelectTrack: (t: MusicTrackItem) => void;
  onToggleFavorite: (id: number) => void;
  onSaveOffline: (t: MusicTrackItem) => void;
  onUpdateEq: (eq: EqBands) => void;
}

export const PersistentMusicPlayer: React.FC<MusicPlayerBarProps> = ({
  currentTrack,
  queue,
  isPlaying,
  currentTimeSec,
  durationSec,
  repeatMode,
  shuffleOn,
  favoriteIds,
  offlineSavedIds,
  eqBands,
  onTogglePlay,
  onNext,
  onPrev,
  onToggleRepeat,
  onToggleShuffle,
  onSelectTrack,
  onToggleFavorite,
  onSaveOffline,
  onUpdateEq,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showEq, setShowEq] = useState(false);
  const [showQueue, setShowQueue] = useState(false);
  const [volume, setVolume] = useState(0.85);
  const [speed, setSpeed] = useState(1.0);
  const [bassBoost, setBassBoost] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!expanded) return;
    let raf = 0;
    const draw = () => {
      const cvs = canvasRef.current;
      if (cvs) {
        const ctx = cvs.getContext('2d');
        if (ctx) {
          const data = musicAudioEngine.getFrequencyData();
          ctx.clearRect(0, 0, cvs.width, cvs.height);
          const bars = 40;
          const barW = cvs.width / bars;
          for (let i = 0; i < bars; i++) {
            const val = data[i * 2] || 0;
            const h = Math.max(4, (val / 255) * (cvs.height - 6));
            const grad = ctx.createLinearGradient(0, cvs.height, 0, 0);
            grad.addColorStop(0, '#0284C7');
            grad.addColorStop(1, '#F59E0B');
            ctx.fillStyle = grad;
            ctx.fillRect(i * barW + 2, cvs.height - h, Math.max(3, barW - 4), h);
          }
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [expanded]);

  if (!currentTrack) return null;

  const isFav = favoriteIds.includes(currentTrack.id);
  const isOffline = offlineSavedIds.includes(currentTrack.id);
  const activeLyricIdx = (() => {
    const lines = currentTrack.lyricsJson || [];
    let idx = 0;
    for (let i = 0; i < lines.length; i++) {
      if (currentTimeSec >= lines[i].timeSec) idx = i;
    }
    return idx;
  })();

  const applyEqPreset = (presetName: 'flat' | 'bass' | 'club' | 'vocal') => {
    const presets: Record<string, EqBands> = {
      flat: { bass: 0, lowMid: 0, mid: 0, highMid: 0, treble: 0 },
      bass: { bass: 8, lowMid: 4, mid: 0, highMid: 1, treble: 2 },
      club: { bass: 7, lowMid: 2, mid: -1, highMid: 3, treble: 6 },
      vocal: { bass: -2, lowMid: 1, mid: 6, highMid: 5, treble: 2 },
    };
    const next = presets[presetName];
    musicAudioEngine.setEqualizer(next);
    onUpdateEq(next);
  };

  return (
    <>
      {/* Expanded Fullscreen Player Modal */}
      {expanded && (
        <div className="fixed inset-0 z-50 bg-[#050A14]/98 backdrop-blur-xl text-white flex flex-col p-4 sm:p-8 overflow-y-auto">
          <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
                GENVAR MUSIC PLAYER · STUDIO DSP
              </p>
              <h2 className="text-lg font-bold font-display truncate">{currentTrack.title}</h2>
            </div>
            <button
              onClick={() => setExpanded(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minimize2 className="w-4 h-4" />
              Perkecil Pemutar
            </button>
          </div>

          <div className="max-w-6xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6 py-6 flex-1">
            {/* Artwork + Spectrum + Transport */}
            <div className="lg:col-span-6 space-y-5">
              <div className="relative rounded-2xl overflow-hidden border border-slate-800 aspect-[16/10] bg-slate-900">
                <img
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#050A14] via-transparent to-transparent" />
                <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-amber-300 font-semibold truncate">
                      {currentTrack.artistName} · {currentTrack.albumTitle}
                    </p>
                    <p className="text-xs text-slate-300 font-mono-tabular">
                      {currentTrack.bpm} BPM · {currentTrack.musicalKey} · {currentTrack.countryCode}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => onToggleFavorite(currentTrack.id)}
                      className={`p-2 rounded-lg border ${
                        isFav ? 'border-rose-500 bg-rose-500/20 text-rose-400' : 'border-slate-700 bg-slate-900/80 text-slate-300'
                      } cursor-pointer`}
                      title="Favorit"
                    >
                      <Heart className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => onSaveOffline(currentTrack)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs font-semibold whitespace-nowrap cursor-pointer ${
                        isOffline
                          ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                          : 'border-slate-700 bg-slate-900/80 text-slate-200 hover:border-amber-500'
                      }`}
                    >
                      {isOffline ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
                      {isOffline ? 'Tersimpan Offline' : 'Simpan Offline'}
                    </button>
                  </div>
                </div>
              </div>

              <canvas
                ref={canvasRef}
                width={520}
                height={76}
                className="w-full h-20 rounded-xl border border-slate-800 bg-[#0B1222]"
              />

              {/* Progress */}
              <div className="space-y-1.5">
                <input
                  type="range"
                  min={0}
                  max={Math.max(1, durationSec)}
                  value={Math.min(durationSec, currentTimeSec)}
                  onChange={(e) => musicAudioEngine.seek(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
                <div className="flex justify-between text-xs font-mono-tabular text-slate-400">
                  <span>{fmtTime(currentTimeSec)}</span>
                  <span>{fmtTime(durationSec)}</span>
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-center gap-4">
                <button
                  onClick={onToggleShuffle}
                  className={`p-2 rounded-lg cursor-pointer ${shuffleOn ? 'text-amber-400 bg-amber-500/15' : 'text-slate-400 hover:text-white'}`}
                  title="Acak"
                >
                  <Shuffle className="w-4 h-4" />
                </button>
                <button onClick={onPrev} className="p-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 cursor-pointer" title="Sebelumnya">
                  <SkipBack className="w-5 h-5" />
                </button>
                <button
                  onClick={onTogglePlay}
                  className="w-14 h-14 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
                </button>
                <button onClick={onNext} className="p-2.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-500 cursor-pointer" title="Berikutnya">
                  <SkipForward className="w-5 h-5" />
                </button>
                <button
                  onClick={onToggleRepeat}
                  className={`px-2.5 py-2 rounded-lg text-xs font-mono-tabular flex items-center gap-1 cursor-pointer ${
                    repeatMode !== 'off' ? 'text-cyan-400 bg-cyan-500/15' : 'text-slate-400 hover:text-white'
                  }`}
                  title="Ulangi"
                >
                  <Repeat className="w-4 h-4" />
                  {repeatMode === 'one' ? '1' : repeatMode === 'all' ? 'ALL' : ''}
                </button>
              </div>

              {/* Volume, Speed, Bass Boost */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-800 bg-[#0B1222] p-3 text-xs">
                <label className="space-y-1">
                  <span className="flex items-center justify-between text-slate-400">
                    <span>Volume</span>
                    <span className="font-mono-tabular text-white">{Math.round(volume * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={volume}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setVolume(v);
                      musicAudioEngine.setVolume(v);
                    }}
                    className="w-full accent-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="flex items-center justify-between text-slate-400">
                    <span>Kecepatan</span>
                    <span className="font-mono-tabular text-white">{speed.toFixed(2)}x</span>
                  </span>
                  <input
                    type="range"
                    min={0.75}
                    max={1.5}
                    step={0.05}
                    value={speed}
                    onChange={(e) => {
                      const s = Number(e.target.value);
                      setSpeed(s);
                      musicAudioEngine.setPlaybackRate(s);
                    }}
                    className="w-full accent-amber-500"
                  />
                </label>
                <div className="flex items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      const next = !bassBoost;
                      setBassBoost(next);
                      musicAudioEngine.setBassBoost(next);
                    }}
                    className={`w-full py-2 px-3 rounded-lg border text-xs font-bold whitespace-nowrap cursor-pointer ${
                      bassBoost
                        ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    Bass Booster {bassBoost ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>
            </div>

            {/* Right: 5-Band Equalizer + Lyrics + Queue */}
            <div className="lg:col-span-6 space-y-5">
              <div className="rounded-2xl border border-slate-800 bg-[#0B1222] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-amber-400" />
                    Equalizer 5-Band Real-Time
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {(['flat', 'bass', 'club', 'vocal'] as const).map((p) => (
                      <button
                        key={p}
                        onClick={() => applyEqPreset(p)}
                        className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold uppercase text-slate-200 hover:border-amber-400 cursor-pointer"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-5 gap-3 pt-2">
                  {(
                    [
                      ['bass', '80Hz'],
                      ['lowMid', '250Hz'],
                      ['mid', '1kHz'],
                      ['highMid', '4kHz'],
                      ['treble', '10kHz'],
                    ] as const
                  ).map(([k, lbl]) => (
                    <label key={k} className="flex flex-col items-center gap-1 text-[11px] text-slate-400">
                      <span className="font-mono-tabular text-amber-300">
                        {eqBands[k] > 0 ? `+${eqBands[k]}` : eqBands[k]}dB
                      </span>
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        value={eqBands[k]}
                        onChange={(e) => {
                          const next = { ...eqBands, [k]: Number(e.target.value) };
                          musicAudioEngine.setEqualizer(next);
                          onUpdateEq(next);
                        }}
                        className="w-full accent-amber-500"
                      />
                      <span>{lbl}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Synced Lyrics Box */}
              <div className="rounded-2xl border border-slate-800 bg-[#0B1222] p-4 space-y-2 max-h-56 overflow-y-auto">
                <p className="text-xs font-bold uppercase tracking-wider text-sky-400">
                  Lirik Tersinkron Waktu
                </p>
                {(currentTrack.lyricsJson || []).length === 0 ? (
                  <p className="text-xs text-slate-400">Lagu instrumental.</p>
                ) : (
                  (currentTrack.lyricsJson || []).map((l, i) => (
                    <p
                      key={i}
                      className={`text-sm transition-colors ${
                        i === activeLyricIdx ? 'text-amber-400 font-bold' : 'text-slate-400'
                      }`}
                    >
                      {l.line}
                    </p>
                  ))
                )}
              </div>

              {/* Queue */}
              <div className="rounded-2xl border border-slate-800 bg-[#0B1222] p-4 space-y-2 max-h-56 overflow-y-auto">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Antrean Lagu ({queue.length})
                </p>
                <div className="space-y-1.5">
                  {queue.slice(0, 10).map((t) => (
                    <button
                      key={t.id}
                      onClick={() => onSelectTrack(t)}
                      className={`w-full flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-left text-xs cursor-pointer ${
                        t.id === currentTrack.id
                          ? 'bg-amber-500/20 text-amber-300 font-bold'
                          : 'bg-slate-900/60 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <span className="truncate">{t.title} — {t.artistName}</span>
                      <span className="font-mono-tabular shrink-0">{fmtTime(t.durationSec)}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Persistent Bottom Mini-Player (Stays alive across tabs) */}
      <div className="sticky bottom-14 lg:bottom-2 z-30 rounded-2xl border border-amber-500/40 bg-[#0B1426]/95 backdrop-blur-md shadow-2xl p-3 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <img
              src={currentTrack.coverUrl}
              alt={currentTrack.title}
              className="w-11 h-11 rounded-xl object-cover shrink-0 border border-slate-700"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold truncate">{currentTrack.title}</p>
              <p className="text-[11px] text-slate-400 truncate">
                {currentTrack.artistName} · {currentTrack.bpm} BPM · {fmtTime(currentTimeSec)} / {fmtTime(durationSec)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button onClick={onPrev} className="p-2 rounded-lg text-slate-300 hover:text-white cursor-pointer" title="Sebelumnya">
              <SkipBack className="w-4 h-4" />
            </button>
            <button
              onClick={onTogglePlay}
              className="w-9 h-9 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center cursor-pointer"
              title={isPlaying ? 'Jeda' : 'Putar'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button onClick={onNext} className="p-2 rounded-lg text-slate-300 hover:text-white cursor-pointer" title="Berikutnya">
              <SkipForward className="w-4 h-4" />
            </button>

            <button
              onClick={() => setShowEq((v) => !v)}
              className={`hidden sm:inline-flex p-2 rounded-lg cursor-pointer ${
                showEq ? 'text-amber-400 bg-amber-500/15' : 'text-slate-300 hover:text-white'
              }`}
              title="Equalizer Cepat"
            >
              <Sliders className="w-4 h-4" />
            </button>
            <button
              onClick={() => setShowQueue((v) => !v)}
              className={`hidden sm:inline-flex p-2 rounded-lg cursor-pointer ${
                showQueue ? 'text-sky-400 bg-sky-500/15' : 'text-slate-300 hover:text-white'
              }`}
              title="Antrean"
            >
              <ListMusic className="w-4 h-4" />
            </button>
            <button
              onClick={() => setExpanded(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Layar Penuh</span>
            </button>
          </div>
        </div>

        <input
          type="range"
          min={0}
          max={Math.max(1, durationSec)}
          value={Math.min(durationSec, currentTimeSec)}
          onChange={(e) => musicAudioEngine.seek(Number(e.target.value))}
          className="w-full h-1 mt-2 accent-amber-500 cursor-pointer"
          aria-label="Progres lagu"
        />

        {showEq && (
          <div className="mt-2 pt-2 border-t border-slate-800 flex flex-wrap items-center gap-4 text-xs">
            <span className="font-semibold text-amber-400 flex items-center gap-1">
              <Volume2 className="w-3.5 h-3.5" /> EQ & Bass:
            </span>
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Bass</span>
              <input
                type="range"
                min={-12}
                max={12}
                value={eqBands.bass}
                onChange={(e) => {
                  const next = { ...eqBands, bass: Number(e.target.value) };
                  musicAudioEngine.setEqualizer(next);
                  onUpdateEq(next);
                }}
                className="w-24 accent-amber-500"
              />
            </label>
            <label className="flex items-center gap-2">
              <span className="text-slate-400">Treble</span>
              <input
                type="range"
                min={-12}
                max={12}
                value={eqBands.treble}
                onChange={(e) => {
                  const next = { ...eqBands, treble: Number(e.target.value) };
                  musicAudioEngine.setEqualizer(next);
                  onUpdateEq(next);
                }}
                className="w-24 accent-sky-500"
              />
            </label>
          </div>
        )}

        {showQueue && (
          <div className="mt-2 pt-2 border-t border-slate-800 max-h-36 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs">
            {queue.slice(0, 6).map((t) => (
              <button
                key={t.id}
                onClick={() => onSelectTrack(t)}
                className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left cursor-pointer ${
                  t.id === currentTrack.id ? 'bg-amber-500/20 text-amber-300' : 'bg-slate-900 text-slate-300'
                }`}
              >
                <span className="truncate">{t.title}</span>
                <span className="font-mono-tabular shrink-0 ml-2">{fmtTime(t.durationSec)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

// =======================================
// GENVAR DISCO LIGHT (Offline & Online)
// =======================================
export const GenvarDiscoLight: React.FC<{ isPlaying: boolean }> = ({ isPlaying }) => {
  const [mode, setMode] = useState<'rgb' | 'rainbow' | 'strobo' | 'beat' | 'dj_party' | 'concert' | 'relax'>('beat');
  const [speed, setSpeed] = useState(55);
  const [brightness, setBrightness] = useState(85);
  const [customColor, setCustomColor] = useState('#F59E0B');
  const [autoCycle, setAutoCycle] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [hue, setHue] = useState(30);
  const [pulseScale, setPulseScale] = useState(1);
  const [strobeFlash, setStrobeFlash] = useState(false);

  useEffect(() => {
    let raf = 0;
    let tick = 0;
    const step = () => {
      tick += 1;
      const bass = musicAudioEngine.getBassEnergy();
      if (mode === 'beat' && isPlaying) {
        setPulseScale(1 + bass * 0.45);
        setHue((h) => (h + 1.2 + bass * 8) % 360);
      } else if (mode === 'strobo') {
        if (tick % Math.max(2, Math.round(16 - speed / 7)) === 0) {
          setStrobeFlash((f) => !f);
        }
      } else if (autoCycle || mode === 'rainbow' || mode === 'dj_party' || mode === 'rgb') {
        setHue((h) => (h + speed / 35) % 360);
        setPulseScale(1 + Math.sin(tick * 0.08) * 0.1);
      } else if (mode === 'relax') {
        setHue((h) => (h + 0.25) % 360);
        setPulseScale(1 + Math.sin(tick * 0.03) * 0.05);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [mode, speed, autoCycle, isPlaying]);

  const toggleFullscreen = async () => {
    if (!stageRef.current) return;
    if (!document.fullscreenElement) {
      await stageRef.current.requestFullscreen?.().catch(() => undefined);
      setFullscreen(true);
    } else {
      await document.exitFullscreen?.().catch(() => undefined);
      setFullscreen(false);
    }
  };

  const bgGradient = (() => {
    if (mode === 'strobo') {
      return strobeFlash ? '#FFFFFF' : '#050814';
    }
    if (mode === 'concert') {
      return `radial-gradient(circle at 30% 30%, ${customColor}, transparent 55%), radial-gradient(circle at 75% 70%, hsl(${(hue + 140) % 360}, 90%, 55%), #060914 70%)`;
    }
    if (mode === 'relax') {
      return `radial-gradient(circle at 50% 50%, hsl(${hue}, 70%, 40%), #071224 75%)`;
    }
    return `conic-gradient(from ${Math.round(hue)}deg at 50% 50%, ${customColor}, hsl(${(hue + 90) % 360}, 95%, 55%), hsl(${(hue + 200) % 360}, 95%, 55%), ${customColor})`;
  })();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold font-display">GENVAR DISCO LIGHT</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Lampu panggung real-time berbasis FFT musik dan warna interaktif — berfungsi penuh secara online maupun offline.
          </p>
        </div>
        <button
          onClick={toggleFullscreen}
          className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
        >
          {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          Mode Layar Penuh Panggung
        </button>
      </div>

      {/* Stage Canvas */}
      <div
        ref={stageRef}
        className="relative rounded-2xl border border-slate-800 overflow-hidden h-72 sm:h-96 flex flex-col items-center justify-center p-6 transition-colors"
        style={{
          background: bgGradient,
          opacity: Math.max(0.25, brightness / 100),
        }}
      >
        <div
          className="w-36 h-36 sm:w-44 sm:h-44 rounded-full border-4 border-white/50 shadow-2xl flex items-center justify-center backdrop-blur-md bg-black/30 transition-transform duration-75"
          style={{ transform: `scale(${pulseScale.toFixed(3)})` }}
        >
          <div className="text-center text-white">
            <Sparkles className="w-8 h-8 mx-auto mb-1 text-amber-300" />
            <p className="text-xs font-extrabold tracking-widest uppercase">{mode.replace('_', ' ')}</p>
            <p className="text-[11px] text-white/80 font-mono-tabular">
              {isPlaying ? 'BEAT SYNC AKTIF' : 'MODE LOKAL'}
            </p>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5">
        <div className="space-y-3">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Mode Cahaya Panggung
          </p>
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['beat', 'Ikuti Irama Musik'],
                ['rgb', 'RGB'],
                ['rainbow', 'Pelangi'],
                ['strobo', 'Strobo'],
                ['dj_party', 'DJ Party'],
                ['concert', 'Lampu Konser'],
                ['relax', 'Santai'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setMode(k)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold border whitespace-nowrap cursor-pointer ${
                  mode === k
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-300 dark:border-slate-700 hover:border-amber-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <label className="block space-y-1">
            <span className="flex justify-between font-semibold">
              <span>Kecepatan Kedip & Putaran</span>
              <span className="font-mono-tabular">{speed}%</span>
            </span>
            <input
              type="range"
              min={10}
              max={100}
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </label>
          <label className="block space-y-1">
            <span className="flex justify-between font-semibold">
              <span>Kecerahan Lampu</span>
              <span className="font-mono-tabular">{brightness}%</span>
            </span>
            <input
              type="range"
              min={25}
              max={100}
              value={brightness}
              onChange={(e) => setBrightness(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 font-semibold">
              <span>Pilih Warna Utama:</span>
              <input
                type="color"
                value={customColor}
                onChange={(e) => setCustomColor(e.target.value)}
                className="w-8 h-8 rounded cursor-pointer border-0"
              />
            </label>
            <button
              onClick={() => setAutoCycle((a) => !a)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 font-bold border whitespace-nowrap cursor-pointer ${
                autoCycle
                  ? 'border-emerald-500 bg-emerald-500/15 text-emerald-500'
                  : 'border-slate-600 text-slate-400'
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              Mode Otomatis {autoCycle ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
