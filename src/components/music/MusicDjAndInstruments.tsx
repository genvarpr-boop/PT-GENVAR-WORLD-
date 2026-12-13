import React, { useEffect, useRef, useState } from 'react';
import {
  Disc3,
  Pause,
  Play,
  Radio,
  Repeat,
  Save,
  Sliders,
  Square,
  Volume2,
  Zap,
} from 'lucide-react';
import { musicAudioEngine } from '../../lib/music-audio-engine.ts';
import type { MusicInstrumentItem, MusicTrackItem } from '../../types/ecosystem.ts';

interface DjProps {
  tracks: MusicTrackItem[];
  isSignedIn: boolean;
  onSaveMix: (payload: {
    title: string;
    sourceType: 'dj_mix';
    trackId: number | null;
    mimeType: string;
    durationSec: number;
    mediaDataUrl: string;
    isPublic: boolean;
  }) => Promise<void>;
}

export const GenvarDjStudio: React.FC<DjProps> = ({ tracks, isSignedIn, onSaveMix }) => {
  const [djState, setDjState] = useState(musicAudioEngine.getDjState());
  const [deckATrackId, setDeckATrackId] = useState<number>(tracks[1]?.id || tracks[0]?.id || 0);
  const [deckBTrackId, setDeckBTrackId] = useState<number>(tracks[0]?.id || 0);
  const [recordingMix, setRecordingMix] = useState(false);
  const [mixSecs, setMixSecs] = useState(0);
  const [mixUrl, setMixUrl] = useState('');
  const [mixTitle, setMixTitle] = useState('Live DJ Mix GENVAR 2026');
  const [savingMix, setSavingMix] = useState(false);

  const mrRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const unsub = musicAudioEngine.subscribe(() => setDjState(musicAudioEngine.getDjState()));
    return () => {
      unsub();
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const loadTrackToDeck = (deck: 'a' | 'b', id: number) => {
    const trk = tracks.find((t) => t.id === id);
    if (!trk) return;
    if (deck === 'a') setDeckATrackId(id);
    else setDeckBTrackId(id);
    musicAudioEngine.updateDeck(deck, {
      bpm: trk.bpm || 128,
      preset: trk.synthPreset || 'jedag_jedug',
    });
  };

  const beatSyncBToA = () => {
    musicAudioEngine.updateDeck('b', { bpm: djState.a.bpm });
  };

  const toggleRecordMix = () => {
    if (recordingMix && mrRef.current) {
      mrRef.current.stop();
      setRecordingMix(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    const stream = musicAudioEngine.getRecordStream();
    chunksRef.current = [];
    const mr = new MediaRecorder(stream);
    mrRef.current = mr;
    mr.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
      const r = new FileReader();
      r.onloadend = () => setMixUrl(String(r.result || ''));
      r.readAsDataURL(blob);
    };
    setMixUrl('');
    setMixSecs(0);
    mr.start();
    setRecordingMix(true);
    timerRef.current = window.setInterval(() => setMixSecs((s) => s + 1), 1000);
  };

  const renderDeck = (deck: 'a' | 'b', selectedId: number) => {
    const d = djState[deck];
    const isA = deck === 'a';
    const accent = isA ? 'amber' : 'sky';
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0A101E] text-white p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Disc3
              className={`w-7 h-7 ${isA ? 'text-amber-400' : 'text-sky-400'} ${
                d.playing ? 'animate-spin' : ''
              }`}
            />
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider">
                DECK {deck.toUpperCase()}
              </p>
              <p className="text-[11px] font-mono-tabular text-slate-400">{d.bpm} BPM</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => musicAudioEngine.updateDeck(deck, { loop: !d.loop })}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                d.loop
                  ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                  : 'border-slate-700 text-slate-300'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              Loop 4-Beat
            </button>
            <button
              onClick={() => musicAudioEngine.toggleDeckPlay(deck)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer ${
                isA
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
              }`}
            >
              {d.playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              {d.playing ? 'Pause' : 'Play'}
            </button>
          </div>
        </div>

        <select
          value={selectedId}
          onChange={(e) => loadTrackToDeck(deck, Number(e.target.value))}
          className="w-full rounded-xl border border-slate-700 bg-[#050811] px-3 py-2 text-xs text-white"
        >
          {tracks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title} — {t.artistName} ({t.bpm} BPM)
            </option>
          ))}
        </select>

        {/* BPM + Volume */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <label className="space-y-1">
            <span className="flex justify-between text-slate-400">
              <span>Tempo BPM</span>
              <span className="font-mono-tabular text-white">{d.bpm}</span>
            </span>
            <input
              type="range"
              min={70}
              max={175}
              value={d.bpm}
              onChange={(e) => musicAudioEngine.updateDeck(deck, { bpm: Number(e.target.value) })}
              className={`w-full accent-${accent}-500`}
            />
          </label>
          <label className="space-y-1">
            <span className="flex justify-between text-slate-400">
              <span>Volume Deck</span>
              <span className="font-mono-tabular text-white">{Math.round(d.vol * 100)}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={d.vol}
              onChange={(e) => musicAudioEngine.updateDeck(deck, { vol: Number(e.target.value) })}
              className={`w-full accent-${accent}-500`}
            />
          </label>
        </div>

        {/* 3-Band EQ & Echo/Reverb */}
        <div className="grid grid-cols-5 gap-2 text-[11px] text-center">
          {(
            [
              ['low', 'Bass', -12, 12, 1],
              ['mid', 'Mid', -12, 12, 1],
              ['high', 'Treble', -12, 12, 1],
              ['echo', 'Echo', 0, 1, 0.05],
              ['reverb', 'Reverb', 0, 1, 0.05],
            ] as const
          ).map(([field, lbl, minV, maxV, stepV]) => (
            <label key={field} className="space-y-1 bg-[#0E1629] rounded-lg p-2">
              <span className="block text-slate-400">{lbl}</span>
              <input
                type="range"
                min={minV}
                max={maxV}
                step={stepV}
                value={d[field]}
                onChange={(e) => musicAudioEngine.updateDeck(deck, { [field]: Number(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative rounded-2xl border border-slate-800 overflow-hidden bg-[#080E1A] text-white">
        <img
          src="/src/assets/images/music_dj_booth_1795423643452.jpg"
          alt="GENVAR DJ Studio Console"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
        <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-sky-400">GENVAR DJ STUDIO</p>
            <h2 className="text-2xl font-extrabold font-display mt-1">Dual-Deck Live Mixer & Remix Console</h2>
            <p className="text-xs text-slate-300 mt-1">
              Beat Match Sync, 3-Band EQ, Crossfader, Echo/Reverb, 4-Beat Loop, Pad Efek DJ, dan Rekam Live Mix Web Audio.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={beatSyncBToA}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/20 text-sky-200 px-3.5 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              Beat Match Sync (B → A)
            </button>
            <button
              onClick={toggleRecordMix}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                recordingMix
                  ? 'bg-rose-600 text-white'
                  : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {recordingMix ? <Square className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
              {recordingMix ? `Stop Mix (${mixSecs}s)` : 'Rekam Hasil Mix DJ'}
            </button>
          </div>
        </div>
      </div>

      {/* Dual Decks */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {renderDeck('a', deckATrackId)}
        {renderDeck('b', deckBTrackId)}
      </div>

      {/* Crossfader + Remix FX Pads */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 rounded-2xl border border-slate-800 bg-[#0A101E] text-white p-5">
        <div className="lg:col-span-5 space-y-2">
          <div className="flex justify-between text-xs font-bold">
            <span className="text-amber-400">DECK A</span>
            <span className="text-slate-300">CROSSFADER MIXER</span>
            <span className="text-sky-400">DECK B</span>
          </div>
          <input
            type="range"
            min={-1}
            max={1}
            step={0.02}
            value={djState.crossfader}
            onChange={(e) => musicAudioEngine.setCrossfader(Number(e.target.value))}
            className="w-full accent-amber-500 cursor-pointer"
          />
          <p className="text-[11px] text-slate-400 text-center font-mono-tabular">
            Posisi: {djState.crossfader === 0 ? 'CENTER 50/50' : djState.crossfader < 0 ? `DECK A (${Math.round(Math.abs(djState.crossfader) * 100)}%)` : `DECK B (${Math.round(djState.crossfader * 100)}%)`}
          </p>
        </div>

        <div className="lg:col-span-7 space-y-2">
          <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Pad Efek Remix Instan
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {(
              [
                ['airhorn', 'Airhorn'],
                ['drop', 'Bass Drop'],
                ['siren', 'Siren Club'],
                ['scratch', 'Scratch'],
                ['riser', 'FX Riser'],
                ['kick', 'Sub Kick'],
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                onClick={() => musicAudioEngine.triggerDjFx(k)}
                className="rounded-xl border border-slate-700 bg-slate-900 hover:border-amber-400 hover:bg-amber-500/15 py-2.5 px-2 text-xs font-bold text-white cursor-pointer"
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Recorded Mix Preview */}
      {mixUrl && (
        <div className="rounded-2xl border border-amber-500/40 bg-[#0E1525] text-white p-4 space-y-3">
          <audio controls src={mixUrl} className="w-full" />
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={mixTitle}
              onChange={(e) => setMixTitle(e.target.value)}
              className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-xs text-white"
            />
            {isSignedIn && (
              <button
                disabled={savingMix}
                onClick={async () => {
                  setSavingMix(true);
                  try {
                    await onSaveMix({
                      title: mixTitle.trim() || 'DJ Mix GENVAR',
                      sourceType: 'dj_mix',
                      trackId: deckATrackId || null,
                      mimeType: 'audio/webm',
                      durationSec: mixSecs,
                      mediaDataUrl: mixUrl,
                      isPublic: true,
                    });
                    setMixUrl('');
                  } finally {
                    setSavingMix(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 text-xs font-bold cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                {savingMix ? 'Menyimpan...' : 'Simpan & Publikasikan Mix DJ'}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// =======================================
// 16 VIRTUAL MUSICAL INSTRUMENTS STUDIO
// =======================================
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

const TRADITIONAL_REGIONS: Record<string, { label: string; scale: Array<{ label: string; hz: number }> }> = {
  sasando: {
    label: 'Sasando NTT (Indonesia)',
    scale: [
      { label: 'Do (C4)', hz: 261.63 },
      { label: 'Re (D4)', hz: 293.66 },
      { label: 'Mi (E4)', hz: 329.63 },
      { label: 'Sol (G4)', hz: 392.0 },
      { label: 'La (A4)', hz: 440.0 },
      { label: 'Do (C5)', hz: 523.25 },
    ],
  },
  koto: {
    label: 'Koto Jepang (Hirajoshi)',
    scale: [
      { label: 'Ichi (D4)', hz: 293.66 },
      { label: 'Ni (E4)', hz: 329.63 },
      { label: 'San (F4)', hz: 349.23 },
      { label: 'Shi (A4)', hz: 440.0 },
      { label: 'Go (Bb4)', hz: 466.16 },
      { label: 'Roku (D5)', hz: 587.33 },
    ],
  },
  oud: {
    label: 'Oud Timur Tengah (Hijaz)',
    scale: [
      { label: 'D4', hz: 293.66 },
      { label: 'Eb4', hz: 311.13 },
      { label: 'F#4', hz: 369.99 },
      { label: 'G4', hz: 392.0 },
      { label: 'A4', hz: 440.0 },
      { label: 'Bb4', hz: 466.16 },
    ],
  },
  sitar: {
    label: 'Sitar India (Bhairav)',
    scale: [
      { label: 'Sa', hz: 261.63 },
      { label: 'Re♭', hz: 277.18 },
      { label: 'Ga', hz: 329.63 },
      { label: 'Ma', hz: 349.23 },
      { label: 'Pa', hz: 392.0 },
      { label: 'Dha♭', hz: 415.3 },
    ],
  },
};

export const GenvarInstrumentsStudio: React.FC<{
  instruments: MusicInstrumentItem[];
  isSignedIn: boolean;
  onSaveRecording: (payload: {
    title: string;
    sourceType: 'instrument';
    trackId: null;
    mimeType: string;
    durationSec: number;
    mediaDataUrl: string;
    isPublic: boolean;
  }) => Promise<void>;
}> = ({ instruments, isSignedIn, onSaveRecording }) => {
  const enabledList = instruments.filter((i) => i.isEnabled);
  const [selectedSlug, setSelectedSlug] = useState<string>(enabledList[0]?.slug || 'piano');
  const [octave, setOctave] = useState(4);
  const [tradKey, setTradKey] = useState<keyof typeof TRADITIONAL_REGIONS>('sasando');
  const [activeNote, setActiveNote] = useState('');
  const [recording, setRecording] = useState(false);
  const [recSec, setRecSec] = useState(0);
  const [recUrl, setRecUrl] = useState('');

  const mrRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  const selectedInst = enabledList.find((i) => i.slug === selectedSlug) || enabledList[0];

  const triggerNote = (freqHz: number, label: string) => {
    setActiveNote(label);
    musicAudioEngine.playInstrumentNote(selectedSlug, freqHz, label);
  };

  const toggleRec = () => {
    if (recording && mrRef.current) {
      mrRef.current.stop();
      setRecording(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    const stream = musicAudioEngine.getRecordStream();
    chunksRef.current = [];
    const mr = new MediaRecorder(stream);
    mrRef.current = mr;
    mr.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    mr.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
      const reader = new FileReader();
      reader.onloadend = () => setRecUrl(String(reader.result || ''));
      reader.readAsDataURL(blob);
    };
    setRecUrl('');
    setRecSec(0);
    mr.start();
    setRecording(true);
    timerRef.current = window.setInterval(() => setRecSec((s) => s + 1), 1000);
  };

  const keys16 = Array.from({ length: 15 }, (_, idx) => {
    const midi = (octave + 1) * 12 + idx;
    const note = NOTE_NAMES[midi % 12];
    const isSharp = note.includes('#');
    return { midi, label: `${note}${Math.floor(midi / 12) - 1}`, isSharp, hz: midiToFreq(midi) };
  });

  const renderSurface = () => {
    if (selectedSlug === 'drum') {
      const pads = [
        { label: 'Kick Bass', hz: 60 },
        { label: 'Snare Drum', hz: 220 },
        { label: 'Hi-Hat Closed', hz: 800 },
        { label: 'Tom Tinggi', hz: 260 },
        { label: 'Tom Rendah', hz: 150 },
        { label: 'Crash Cymbal', hz: 1200 },
        { label: 'Ride Cymbal', hz: 950 },
        { label: 'Rimshot', hz: 360 },
      ];
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {pads.map((p) => (
            <button
              key={p.label}
              onPointerDown={() => triggerNote(p.hz, p.label)}
              className="h-24 rounded-2xl border border-amber-500/40 bg-[#121C33] hover:bg-amber-500 hover:text-slate-950 active:scale-95 transition-all font-bold text-sm text-white cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      );
    }

    if (selectedSlug === 'kendang') {
      const pads = [
        { label: 'Dung (Bass)', hz: 110 },
        { label: 'Tak (Ketipung)', hz: 380 },
        { label: 'Plak (Slap)', hz: 310 },
        { label: 'Kempul Dalam', hz: 82 },
        { label: 'Tung Cepat', hz: 240 },
        { label: 'Roll Koplo', hz: 290 },
      ];
      return (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {pads.map((p) => (
            <button
              key={p.label}
              onPointerDown={() => triggerNote(p.hz, p.label)}
              className="h-24 rounded-2xl border border-amber-500/40 bg-[#121C33] hover:bg-amber-500 hover:text-slate-950 active:scale-95 transition-all font-bold text-sm text-white cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>
      );
    }

    if (selectedSlug === 'gong') {
      const gongs = [
        { label: 'Gong Ageng (65Hz)', hz: 65.41 },
        { label: 'Gong Suwukan (98Hz)', hz: 98.0 },
        { label: 'Kempul Laras 5 (130Hz)', hz: 130.81 },
        { label: 'Kenong Emas (196Hz)', hz: 196.0 },
      ];
      return (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {gongs.map((g) => (
            <button
              key={g.label}
              onPointerDown={() => triggerNote(g.hz, g.label)}
              className="h-32 rounded-full border-4 border-amber-400 bg-gradient-to-br from-amber-500/30 to-amber-900/60 hover:from-amber-400 hover:to-amber-600 hover:text-slate-950 active:scale-95 transition-all font-bold text-xs text-white px-3 cursor-pointer"
            >
              {g.label}
            </button>
          ))}
        </div>
      );
    }

    if (selectedSlug === 'gitar' || selectedSlug === 'gitar-bass' || selectedSlug === 'ukulele') {
      const strings =
        selectedSlug === 'gitar-bass'
          ? [
              { name: 'G2', hz: 98.0 },
              { name: 'D2', hz: 73.42 },
              { name: 'A1', hz: 55.0 },
              { name: 'E1', hz: 41.2 },
            ]
          : selectedSlug === 'ukulele'
          ? [
              { name: 'A4', hz: 440.0 },
              { name: 'E4', hz: 329.63 },
              { name: 'C4', hz: 261.63 },
              { name: 'G4', hz: 392.0 },
            ]
          : [
              { name: 'E4 (Senar 1)', hz: 329.63 },
              { name: 'B3 (Senar 2)', hz: 246.94 },
              { name: 'G3 (Senar 3)', hz: 196.0 },
              { name: 'D3 (Senar 4)', hz: 146.83 },
              { name: 'A2 (Senar 5)', hz: 110.0 },
              { name: 'E2 (Senar 6)', hz: 82.41 },
            ];
      return (
        <div className="space-y-3">
          <div className="space-y-2">
            {strings.map((st) => (
              <button
                key={st.name}
                onPointerDown={() => triggerNote(st.hz, st.name)}
                className="w-full h-11 rounded-xl border border-amber-500/30 bg-[#121C33] hover:bg-amber-500/20 px-4 flex items-center justify-between text-xs font-bold text-white active:scale-[0.99] cursor-pointer"
              >
                <span>{st.name}</span>
                <span className="flex-1 mx-4 h-0.5 bg-gradient-to-r from-amber-300 via-white to-amber-300" />
                <span className="font-mono-tabular text-amber-300">{st.hz.toFixed(1)} Hz</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pt-2">
            {[
              { name: 'Chord C', notes: [261.63, 329.63, 392.0] },
              { name: 'Chord G', notes: [196.0, 246.94, 392.0] },
              { name: 'Chord Am', notes: [220.0, 261.63, 329.63] },
              { name: 'Chord F', notes: [174.61, 220.0, 349.23] },
            ].map((ch) => (
              <button
                key={ch.name}
                onPointerDown={() => ch.notes.forEach((n) => triggerNote(n, ch.name))}
                className="rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 text-xs font-bold cursor-pointer"
              >
                {ch.name}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (selectedSlug === 'alat-musik-tradisional-negara') {
      const region = TRADITIONAL_REGIONS[tradKey];
      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TRADITIONAL_REGIONS) as Array<keyof typeof TRADITIONAL_REGIONS>).map((rk) => (
              <button
                key={rk}
                onClick={() => setTradKey(rk)}
                className={`rounded-xl px-3 py-2 text-xs font-bold border cursor-pointer ${
                  tradKey === rk
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-700 bg-slate-900 text-slate-200'
                }`}
              >
                {TRADITIONAL_REGIONS[rk].label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-3">
            {region.scale.map((n) => (
              <button
                key={n.label}
                onPointerDown={() => triggerNote(n.hz, `${region.label} · ${n.label}`)}
                className="h-24 rounded-2xl border border-amber-500/40 bg-[#121C33] hover:bg-amber-500 hover:text-slate-950 font-bold text-xs text-white cursor-pointer"
              >
                {n.label}
              </button>
            ))}
          </div>
        </div>
      );
    }

    // Default Polyphonic Keys (Piano, Keyboard, Organ, Synthesizer, Angklung, Gamelan, Seruling, Biola, Saxophone)
    return (
      <div className="space-y-3">
        <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-15 gap-1.5">
          {keys16.map((k) => (
            <button
              key={k.midi}
              onPointerDown={() => triggerNote(k.hz, k.label)}
              className={`h-32 sm:h-36 rounded-xl border flex flex-col items-center justify-end pb-3 text-xs font-mono-tabular font-bold transition-transform active:scale-95 cursor-pointer ${
                k.isSharp
                  ? 'bg-slate-950 border-slate-700 text-amber-300 hover:bg-slate-800'
                  : 'bg-slate-100 border-slate-300 text-slate-900 hover:bg-amber-200'
              }`}
            >
              <span>{k.label}</span>
            </button>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="relative rounded-2xl border border-slate-800 overflow-hidden bg-[#0A101E] text-white">
        <img
          src="/src/assets/images/music_instruments_stage_1795423641190.jpg"
          alt="GENVAR Musical Instruments Stage"
          className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
        <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">
              GENVAR MUSICAL INSTRUMENTS (16 INSTRUMEN)
            </p>
            <h2 className="text-2xl font-extrabold font-display mt-1">
              Studio Alat Musik Interaktif & Tradisional Dunia
            </h2>
            <p className="text-xs text-slate-300 mt-1">
              Mainkan langsung lewat layar sentuh atau klik desktop. Semua nada disintesis secara real-time di Web Audio Studio dan dapat direkam.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={toggleRec}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                recording ? 'bg-rose-600 text-white' : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              }`}
            >
              {recording ? <Square className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5" />}
              {recording ? `Stop Rekam (${recSec}s)` : 'Rekam Permainan Alat Musik'}
            </button>
          </div>
        </div>
      </div>

      {/* 16 Instruments Dedicated Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
        {enabledList.map((inst) => (
          <button
            key={inst.id}
            onClick={() => setSelectedSlug(inst.slug)}
            className={`rounded-xl border px-3 py-2.5 text-left text-xs transition-colors cursor-pointer ${
              selectedSlug === inst.slug
                ? 'border-amber-500 bg-amber-500 text-slate-950 font-bold'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] hover:border-amber-400'
            }`}
          >
            <p className="truncate">{inst.name}</p>
            <p className="text-[10px] opacity-75 truncate">{inst.originLabel}</p>
          </button>
        ))}
      </div>

      {/* Dedicated Selected Instrument Stage */}
      {selectedInst && (
        <div className="rounded-2xl border border-slate-800 bg-[#0A101E] text-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-xl font-bold font-display text-amber-300">{selectedInst.name}</h3>
              <p className="text-xs text-slate-300 mt-0.5">
                {selectedInst.originLabel} · {selectedInst.description}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs">
              {activeNote && (
                <span className="font-mono-tabular text-emerald-400 font-bold">
                  Nada: {activeNote}
                </span>
              )}
              <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1">
                <button
                  onClick={() => setOctave((o) => Math.max(2, o - 1))}
                  className="px-2 font-bold hover:text-amber-400 cursor-pointer"
                >
                  -
                </button>
                <span className="font-mono-tabular px-1">Oktaf {octave}</span>
                <button
                  onClick={() => setOctave((o) => Math.min(6, o + 1))}
                  className="px-2 font-bold hover:text-amber-400 cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>
          </div>

          {renderSurface()}

          {recUrl && (
            <div className="rounded-xl border border-amber-500/40 bg-slate-900/80 p-4 space-y-3">
              <audio controls src={recUrl} className="w-full" />
              {isSignedIn && (
                <button
                  onClick={async () => {
                    await onSaveRecording({
                      title: `Solo ${selectedInst.name}`,
                      sourceType: 'instrument',
                      trackId: null,
                      mimeType: 'audio/webm',
                      durationSec: recSec,
                      mediaDataUrl: recUrl,
                      isPublic: true,
                    });
                    setRecUrl('');
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  Simpan Rekaman {selectedInst.name}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
