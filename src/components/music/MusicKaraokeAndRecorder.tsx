import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Download,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Music2,
  Pause,
  Play,
  Radio,
  Save,
  Sliders,
  Square,
  Trash2,
  Trophy,
  Users,
  Video,
} from 'lucide-react';
import { musicAudioEngine } from '../../lib/music-audio-engine.ts';
import type { MusicKaraokeRoomItem, MusicRecordingItem, MusicTrackItem } from '../../types/ecosystem.ts';

interface KaraokeProps {
  tracks: MusicTrackItem[];
  currentTrack: MusicTrackItem | null;
  isPlaying: boolean;
  currentTimeSec: number;
  karaokeRooms: MusicKaraokeRoomItem[];
  isSignedIn: boolean;
  onSelectTrack: (t: MusicTrackItem) => void;
  onTogglePlay: () => void;
  onCreateRoom: (payload: { title: string; trackId: number | null; isCompetition: boolean }) => Promise<void>;
  onJoinRoom: (roomId: number, score: number) => Promise<void>;
  onSaveRecording: (payload: {
    title: string;
    sourceType: 'karaoke' | 'video_karaoke' | 'microphone';
    trackId: number | null;
    mimeType: string;
    durationSec: number;
    mediaDataUrl: string;
    isPublic: boolean;
  }) => Promise<void>;
}

export const GenvarKaraokeStudio: React.FC<KaraokeProps> = ({
  tracks,
  currentTrack,
  isPlaying,
  currentTimeSec,
  karaokeRooms,
  isSignedIn,
  onSelectTrack,
  onTogglePlay,
  onCreateRoom,
  onJoinRoom,
  onSaveRecording,
}) => {
  const karaokeTracks = tracks.filter((t) => t.isKaraokeReady);
  const activeTrack = currentTrack || karaokeTracks[0] || tracks[0] || null;

  const [pitch, setPitch] = useState(0);
  const [tempo, setTempo] = useState(1.0);
  const [micActive, setMicActive] = useState(false);
  const [micEcho, setMicEcho] = useState(0.25);
  const [micError, setMicError] = useState('');
  const [fullscreen, setFullscreen] = useState(false);

  const [isRecKaraoke, setIsRecKaraoke] = useState(false);
  const [recDuration, setRecDuration] = useState(0);
  const [recPreviewUrl, setRecPreviewUrl] = useState('');
  const [recTitle, setRecTitle] = useState('');
  const [recSaving, setRecSaving] = useState(false);
  const [recSavedNotice, setRecSavedNotice] = useState('');

  const [roomTitle, setRoomTitle] = useState('');
  const [isCompetition, setIsCompetition] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const echoGainRef = useRef<GainNode | null>(null);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      void micCtxRef.current?.close();
    };
  }, []);

  const toggleMicFx = async () => {
    setMicError('');
    if (micActive) {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      await micCtxRef.current?.close();
      micCtxRef.current = null;
      setMicActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      micStreamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      micCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const dryGain = ctx.createGain();
      dryGain.gain.value = 0.85;
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = 0.22;
      const fb = ctx.createGain();
      fb.gain.value = micEcho;
      echoGainRef.current = fb;

      src.connect(dryGain).connect(ctx.destination);
      src.connect(delay);
      delay.connect(fb).connect(delay);
      delay.connect(ctx.destination);
      setMicActive(true);
    } catch {
      setMicError('Izin mikrofon ditolak atau perangkat audio tidak ditemukan di browser.');
    }
  };

  useEffect(() => {
    if (echoGainRef.current && micCtxRef.current) {
      echoGainRef.current.gain.setTargetAtTime(micEcho, micCtxRef.current.currentTime, 0.02);
    }
  }, [micEcho]);

  const startStopKaraokeRec = async () => {
    setMicError('');
    setRecSavedNotice('');
    if (isRecKaraoke && mediaRecRef.current) {
      mediaRecRef.current.stop();
      setIsRecKaraoke(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }

    try {
      const stream = micStreamRef.current || (await navigator.mediaDevices.getUserMedia({ audio: true }));
      if (!micStreamRef.current) micStreamRef.current = stream;
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      mediaRecRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mr.mimeType || 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setRecPreviewUrl(String(reader.result || ''));
        };
        reader.readAsDataURL(blob);
      };
      setRecDuration(0);
      setRecTitle(`Karaoke — ${activeTrack?.title || 'GENVAR Stage'}`);
      mr.start();
      setIsRecKaraoke(true);
      timerRef.current = window.setInterval(() => {
        setRecDuration((d) => d + 1);
      }, 1000);
    } catch {
      setMicError('Izinkan akses mikrofon terlebih dahulu untuk merekam vokal karaoke.');
    }
  };

  const handleSaveKaraoke = async (isPublic: boolean) => {
    if (!recPreviewUrl || !activeTrack) return;
    setRecSaving(true);
    try {
      await onSaveRecording({
        title: recTitle.trim() || `Karaoke ${activeTrack.title}`,
        sourceType: 'karaoke',
        trackId: activeTrack.id,
        mimeType: 'audio/webm',
        durationSec: recDuration,
        mediaDataUrl: recPreviewUrl,
        isPublic,
      });
      setRecSavedNotice(isPublic ? 'Tersimpan & dibagikan ke Komunitas!' : 'Tersimpan di koleksi pribadi!');
      setRecPreviewUrl('');
    } finally {
      setRecSaving(false);
    }
  };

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

  const lyrics = activeTrack?.lyricsJson || [];
  let activeLineIdx = 0;
  for (let i = 0; i < lyrics.length; i++) {
    if (currentTimeSec >= lyrics[i].timeSec) activeLineIdx = i;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="relative rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden bg-[#0E1525] text-white">
        <img
          src="/src/assets/images/music_karaoke_lounge_1795423641452.jpg"
          alt="GENVAR Karaoke Lounge"
          className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
        />
        <div className="relative z-10 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-amber-400">GENVAR KARAOKE LOUNGE</p>
            <h2 className="text-2xl font-extrabold font-display mt-1">Panggung Karaoke & Kompetisi Lirik</h2>
            <p className="text-xs text-slate-300 mt-1">
              Lirik berjalan otomatis, pengaturan nada (pitch) & tempo, mikrofon gema studio, rekaman vokal, dan ruang bernyanyi bersama teman.
            </p>
          </div>
          <button
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
          >
            {fullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            Mode Karaoke Layar Penuh
          </button>
        </div>
      </div>

      {/* Main Stage */}
      <div ref={stageRef} className="grid grid-cols-1 lg:grid-cols-12 gap-5 bg-inherit">
        <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0A101D] text-white p-5 sm:p-6 flex flex-col justify-between gap-5">
          {activeTrack ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <h3 className="text-lg font-bold font-display text-amber-300">{activeTrack.title}</h3>
                  <p className="text-xs text-slate-400">
                    {activeTrack.artistName} · Nada {activeTrack.musicalKey} · {activeTrack.bpm} BPM
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      if (currentTrack?.id !== activeTrack.id) onSelectTrack(activeTrack);
                      else onTogglePlay();
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    {isPlaying && currentTrack?.id === activeTrack.id ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {isPlaying && currentTrack?.id === activeTrack.id ? 'Jeda Musik' : 'Mulai Bernyanyi'}
                  </button>
                  <button
                    onClick={toggleMicFx}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold border whitespace-nowrap cursor-pointer ${
                      micActive
                        ? 'border-emerald-500 bg-emerald-500/20 text-emerald-300'
                        : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400'
                    }`}
                  >
                    {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                    {micActive ? 'Mikrofon ON' : 'Aktifkan Mikrofon'}
                  </button>
                </div>
              </div>

              {/* Synced Teleprompter Lyrics */}
              <div className="rounded-2xl bg-[#050811] border border-slate-800 p-6 min-h-[250px] flex flex-col justify-center items-center text-center space-y-3 overflow-y-auto">
                {lyrics.length === 0 ? (
                  <p className="text-sm text-slate-400">Instrumental Karaoke Mode — Ikuti irama lagu.</p>
                ) : (
                  lyrics.map((l, idx) => {
                    const isCurrent = idx === activeLineIdx;
                    const isNear = Math.abs(idx - activeLineIdx) <= 1;
                    return (
                      <p
                        key={idx}
                        className={`transition-all duration-300 ${
                          isCurrent
                            ? 'text-xl sm:text-2xl font-extrabold text-amber-400 scale-105'
                            : isNear
                            ? 'text-base text-slate-300'
                            : 'text-sm text-slate-500'
                        }`}
                      >
                        {l.line}
                      </p>
                    );
                  })
                )}
              </div>

              {/* Pitch, Tempo, Mic Echo & Record Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl border border-slate-800 bg-[#0E1629] p-4 text-xs">
                <label className="space-y-1">
                  <span className="flex justify-between text-slate-300">
                    <span>Pengaturan Nada (Pitch)</span>
                    <span className="font-mono-tabular text-amber-400">
                      {pitch > 0 ? `+${pitch}` : pitch} st
                    </span>
                  </span>
                  <input
                    type="range"
                    min={-6}
                    max={6}
                    value={pitch}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setPitch(val);
                      musicAudioEngine.setPitchSemitones(val);
                    }}
                    className="w-full accent-amber-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="flex justify-between text-slate-300">
                    <span>Kecepatan Tempo</span>
                    <span className="font-mono-tabular text-sky-400">{tempo.toFixed(2)}x</span>
                  </span>
                  <input
                    type="range"
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    value={tempo}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setTempo(val);
                      musicAudioEngine.setPlaybackRate(val);
                    }}
                    className="w-full accent-sky-500"
                  />
                </label>
                <label className="space-y-1">
                  <span className="flex justify-between text-slate-300">
                    <span>Gema Mikrofon (Echo)</span>
                    <span className="font-mono-tabular text-emerald-400">{Math.round(micEcho * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={0.75}
                    step={0.05}
                    value={micEcho}
                    onChange={(e) => setMicEcho(Number(e.target.value))}
                    className="w-full accent-emerald-500"
                  />
                </label>
              </div>

              {micError && (
                <p className="text-xs text-rose-400 bg-rose-950/40 border border-rose-800 rounded-lg px-3 py-2">
                  {micError}
                </p>
              )}

              {/* Voice Record Controls */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  onClick={startStopKaraokeRec}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold whitespace-nowrap cursor-pointer ${
                    isRecKaraoke
                      ? 'bg-rose-600 hover:bg-rose-500 text-white'
                      : 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-rose-500'
                  }`}
                >
                  {isRecKaraoke ? <Square className="w-3.5 h-3.5" /> : <Radio className="w-3.5 h-3.5 text-rose-400" />}
                  {isRecKaraoke ? `Hentikan Rekam (${recDuration}s)` : 'Rekam Suara Karaoke'}
                </button>

                {recSavedNotice && (
                  <span className="text-xs text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    {recSavedNotice}
                  </span>
                )}
              </div>

              {recPreviewUrl && (
                <div className="rounded-xl border border-slate-700 bg-slate-900/90 p-4 space-y-3">
                  <audio controls src={recPreviewUrl} className="w-full" />
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={recTitle}
                      onChange={(e) => setRecTitle(e.target.value)}
                      placeholder="Nama rekaman karaoke..."
                      className="flex-1 min-w-[180px] rounded-lg border border-slate-700 bg-[#050811] px-3 py-2 text-xs text-white"
                    />
                    {isSignedIn ? (
                      <>
                        <button
                          disabled={recSaving}
                          onClick={() => void handleSaveKaraoke(false)}
                          className="rounded-lg bg-sky-600 hover:bg-sky-500 px-3 py-2 text-xs font-bold text-white cursor-pointer"
                        >
                          Simpan Pribadi
                        </button>
                        <button
                          disabled={recSaving}
                          onClick={() => void handleSaveKaraoke(true)}
                          className="rounded-lg bg-amber-500 hover:bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 cursor-pointer"
                        >
                          Bagikan ke Komunitas
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-amber-300">Masuk GENVAR ACCOUNT untuk menyimpan ke cloud.</span>
                    )}
                  </div>
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">Belum ada lagu karaoke tersedia.</p>
          )}
        </div>

        {/* Right: Song Picker + Karaoke Rooms & Competitions */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 space-y-3">
            <h4 className="text-sm font-bold flex items-center gap-2">
              <Music2 className="w-4 h-4 text-amber-500" />
              Pilih Lagu Karaoke ({karaokeTracks.length})
            </h4>
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {karaokeTracks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onSelectTrack(t)}
                  className={`w-full rounded-xl px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                    activeTrack?.id === t.id
                      ? 'bg-amber-500/20 border border-amber-500 font-bold text-amber-500'
                      : 'border border-transparent hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="truncate">{t.title}</p>
                  <p className="text-[11px] opacity-70 truncate">
                    {t.artistName} · {t.categorySlug}
                  </p>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-4 space-y-3">
            <h4 className="text-sm font-bold flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-500" />
              Karaoke Bersama & Kompetisi
            </h4>
            {isSignedIn && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!roomTitle.trim()) return;
                  await onCreateRoom({
                    title: roomTitle.trim(),
                    trackId: activeTrack?.id || null,
                    isCompetition,
                  });
                  setRoomTitle('');
                }}
                className="space-y-2 border-b border-slate-200 dark:border-slate-800 pb-3"
              >
                <input
                  type="text"
                  value={roomTitle}
                  onChange={(e) => setRoomTitle(e.target.value)}
                  placeholder="Buat ruang nyanyi baru..."
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
                />
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs">
                    <input
                      type="checkbox"
                      checked={isCompetition}
                      onChange={(e) => setIsCompetition(e.target.checked)}
                    />
                    <span>Mode Kompetisi</span>
                  </label>
                  <button
                    type="submit"
                    className="rounded-lg bg-sky-600 hover:bg-sky-500 text-white px-3 py-1.5 text-xs font-bold whitespace-nowrap cursor-pointer"
                  >
                    Buka Ruang
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-2 max-h-56 overflow-y-auto">
              {karaokeRooms.length === 0 ? (
                <p className="text-xs text-slate-500">Belum ada ruang karaoke aktif. Buat ruang pertama di atas.</p>
              ) : (
                karaokeRooms.map((rm) => (
                  <div
                    key={rm.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold truncate flex items-center gap-1">
                        {rm.isCompetition && <Trophy className="w-3.5 h-3.5 text-amber-500 shrink-0" />}
                        {rm.title}
                      </span>
                      <span className="font-mono-tabular text-[11px] text-sky-500 shrink-0">{rm.roomCode}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Host: {rm.hostName} · {rm.participantsJson.length} penyanyi
                    </p>
                    {isSignedIn && (
                      <button
                        onClick={() => void onJoinRoom(rm.id, 85 + Math.floor(Math.random() * 15))}
                        className="w-full rounded-lg border border-sky-500/40 text-sky-500 hover:bg-sky-500/10 py-1 text-[11px] font-bold cursor-pointer"
                      >
                        Gabung & Kirim Skor
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// =======================================
// GENVAR MUSIC RECORDER (Mic, Instrument, Camera+Mic Video Karaoke)
// =======================================
interface RecorderProps {
  recordings: MusicRecordingItem[];
  isSignedIn: boolean;
  onSaveRecording: (payload: {
    title: string;
    sourceType: 'karaoke' | 'instrument' | 'dj_mix' | 'microphone' | 'video_karaoke';
    trackId: number | null;
    mimeType: string;
    durationSec: number;
    mediaDataUrl: string;
    isPublic: boolean;
  }) => Promise<void>;
  onRenameRecording: (id: number, title: string, isPublic: boolean) => Promise<void>;
  onDeleteRecording: (id: number) => Promise<void>;
}

export const GenvarMusicRecorder: React.FC<RecorderProps> = ({
  recordings,
  isSignedIn,
  onSaveRecording,
  onRenameRecording,
  onDeleteRecording,
}) => {
  const [captureMode, setCaptureMode] = useState<'microphone' | 'instrument' | 'video_karaoke'>('microphone');
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [previewUrl, setPreviewUrl] = useState('');
  const [previewMime, setPreviewMime] = useState('audio/webm');
  const [titleInput, setTitleInput] = useState('');
  const [sharePublic, setSharePublic] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = async () => {
    setErrorMsg('');
    setPreviewUrl('');
    try {
      let stream: MediaStream;
      if (captureMode === 'instrument') {
        stream = musicAudioEngine.getRecordStream();
      } else if (captureMode === 'video_karaoke') {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
      } else {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      streamRef.current = stream;
      chunksRef.current = [];
      const mr = new MediaRecorder(stream);
      recRef.current = mr;
      mr.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mr.onstop = () => {
        const mime = mr.mimeType || (captureMode === 'video_karaoke' ? 'video/webm' : 'audio/webm');
        setPreviewMime(mime);
        const blob = new Blob(chunksRef.current, { type: mime });
        const reader = new FileReader();
        reader.onloadend = () => {
          setPreviewUrl(String(reader.result || ''));
        };
        reader.readAsDataURL(blob);
        if (captureMode !== 'instrument') {
          stream.getTracks().forEach((t) => t.stop());
        }
      };

      setElapsedSec(0);
      setTitleInput(
        captureMode === 'video_karaoke'
          ? 'Video Karaoke Saya'
          : captureMode === 'instrument'
          ? 'Rekaman Alat Musik GENVAR'
          : 'Rekaman Suara Studio'
      );
      mr.start();
      setIsRecording(true);
      timerRef.current = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    } catch {
      setErrorMsg(
        captureMode === 'video_karaoke'
          ? 'Izin kamera dan mikrofon dibutuhkan oleh peramban untuk merekam Video Karaoke.'
          : 'Izin mikrofon ditolak atau perangkat input audio belum tersedia.'
      );
    }
  };

  const stopRecording = () => {
    if (recRef.current && isRecording) {
      recRef.current.stop();
    }
    setIsRecording(false);
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleSave = async () => {
    if (!previewUrl) return;
    setSaving(true);
    try {
      await onSaveRecording({
        title: titleInput.trim() || 'Rekaman GENVAR',
        sourceType: captureMode,
        trackId: null,
        mimeType: previewMime,
        durationSec: elapsedSec,
        mediaDataUrl: previewUrl,
        isPublic: sharePublic,
      });
      setPreviewUrl('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold font-display">GENVAR MUSIC RECORDER</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Rekam suara mikrofon, permainan alat musik virtual, dan video karaoke kamera+mikrofon dengan izin perangkat resmi.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Recorder Studio Panel */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-4">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ['microphone', 'Rekam Suara Mikrofon', Mic],
                ['instrument', 'Rekam Alat Musik Virtual', Sliders],
                ['video_karaoke', 'Video Karaoke (Kamera+Mic)', Camera],
              ] as const
            ).map(([k, lbl, Icon]) => (
              <button
                key={k}
                disabled={isRecording}
                onClick={() => setCaptureMode(k)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold border whitespace-nowrap cursor-pointer ${
                  captureMode === k
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {lbl}
              </button>
            ))}
          </div>

          {captureMode === 'video_karaoke' && (
            <div className="rounded-xl overflow-hidden bg-black border border-slate-800 aspect-video flex items-center justify-center">
              <video ref={videoRef} muted playsInline className="w-full h-full object-cover" />
            </div>
          )}

          <div className="flex items-center justify-between rounded-xl border border-slate-200 dark:border-slate-800 p-4">
            <div>
              <p className="text-xs font-bold">
                {isRecording ? 'Sedang Merekam...' : 'Siap Merekam'}
              </p>
              <p className="text-lg font-mono-tabular font-extrabold text-amber-500">
                {Math.floor(elapsedSec / 60)}:{(elapsedSec % 60).toString().padStart(2, '0')}
              </p>
            </div>
            {isRecording ? (
              <button
                onClick={stopRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white px-5 py-2.5 text-xs font-bold cursor-pointer"
              >
                <Square className="w-4 h-4" />
                Stop Rekaman
              </button>
            ) : (
              <button
                onClick={startRecording}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 px-5 py-2.5 text-xs font-bold cursor-pointer"
              >
                {captureMode === 'video_karaoke' ? <Video className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                Mulai Rekam
              </button>
            )}
          </div>

          {errorMsg && (
            <p className="text-xs text-rose-500 bg-rose-500/10 border border-rose-500/30 rounded-lg px-3 py-2">
              {errorMsg}
            </p>
          )}

          {previewUrl && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 space-y-3">
              {previewMime.startsWith('video') ? (
                <video controls src={previewUrl} className="w-full rounded-lg max-h-56" />
              ) : (
                <audio controls src={previewUrl} className="w-full" />
              )}
              <input
                type="text"
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Beri nama file rekaman..."
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-transparent px-3 py-2 text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={sharePublic}
                    onChange={(e) => setSharePublic(e.target.checked)}
                  />
                  <span>Bagikan ke Komunitas Musik</span>
                </label>
                <div className="flex items-center gap-2">
                  <a
                    href={previewUrl}
                    download={`${(titleInput || 'genvar-recording').replace(/\s+/g, '-')}.webm`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Ekspor WebM
                  </a>
                  {isSignedIn && (
                    <button
                      disabled={saving}
                      onClick={handleSave}
                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {saving ? 'Menyimpan...' : 'Simpan ke Koleksi'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Personal Saved Recordings Collection */}
        <div className="lg:col-span-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0E1525] p-5 space-y-3">
          <h3 className="text-sm font-bold">Koleksi Rekaman Saya ({recordings.length})</h3>
          {!isSignedIn ? (
            <p className="text-xs text-slate-500">Masuk GENVAR ACCOUNT untuk melihat & menyimpan koleksi rekaman pribadi Anda di cloud.</p>
          ) : recordings.length === 0 ? (
            <p className="text-xs text-slate-500">Belum ada rekaman tersimpan. Rekam vokal, instrumen, atau mix DJ untuk menampilkannya di sini.</p>
          ) : (
            <div className="space-y-3 max-h-[460px] overflow-y-auto">
              {recordings.map((rec) => (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold truncate">{rec.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {rec.sourceType} · {rec.durationSec} detik · {rec.isPublic ? 'Publik' : 'Pribadi'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={rec.mediaDataUrl}
                        download={`${rec.title.replace(/\s+/g, '-')}.webm`}
                        className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:border-sky-500"
                        title="Ekspor/Unduh"
                      >
                        <Download className="w-3.5 h-3.5" />
                      </a>
                      <button
                        onClick={() => void onRenameRecording(rec.id, rec.title, !rec.isPublic)}
                        className="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] cursor-pointer"
                      >
                        {rec.isPublic ? 'Jadikan Privat' : 'Publikasikan'}
                      </button>
                      <button
                        onClick={() => void onDeleteRecording(rec.id)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {rec.mimeType.startsWith('video') ? (
                    <video controls src={rec.mediaDataUrl} className="w-full rounded-lg max-h-44" />
                  ) : (
                    <audio controls src={rec.mediaDataUrl} className="w-full" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
