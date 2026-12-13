import React, { useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  FastForward,
  Maximize2,
  Pause,
  PictureInPicture2,
  Play,
  SkipBack,
  SkipForward,
  Subtitles,
  Volume2,
  VolumeX,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import type { EntertainmentSubtitleItem } from '../../types/ecosystem.ts';

interface EntertainmentVideoPlayerProps {
  title: string;
  posterUrl?: string;
  videoUrl: string;
  hlsUrl?: string;
  dashUrl?: string;
  qualityUrls?: Record<string, string>;
  audioLanguages?: string[];
  subtitles?: EntertainmentSubtitleItem[];
  introEndSec?: number;
  initialPositionSec?: number;
  isLive?: boolean;
  isDemo?: boolean;
  licenseOwner?: string;
  hasPreviousEpisode?: boolean;
  hasNextEpisode?: boolean;
  onPreviousEpisode?: () => void;
  onNextEpisode?: () => void;
  onSaveProgress?: (positionSec: number, durationSec: number, completed: boolean) => void;
}

const QUALITY_OPTIONS = ['Auto', '360p', '480p', '720p', '1080p', '2K', '4K'] as const;
const SPEED_OPTIONS = [0.5, 0.75, 1, 1.25, 1.5, 2];

interface ParsedCue {
  start: number;
  end: number;
  text: string;
}

function parseTimestampSec(ts: string): number {
  const clean = ts.trim().replace(',', '.');
  const parts = clean.split(':').map(Number);
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function parseVttCues(vttText: string): ParsedCue[] {
  if (!vttText) return [];
  const blocks = vttText.replace(/\r/g, '').split('\n\n');
  const cues: ParsedCue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').filter(Boolean);
    const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
    if (timeLineIdx === -1) continue;
    const [startStr, endStr] = lines[timeLineIdx].split('-->');
    const text = lines.slice(timeLineIdx + 1).join('\n').trim();
    if (text) {
      cues.push({
        start: parseTimestampSec(startStr),
        end: parseTimestampSec(endStr),
        text,
      });
    }
  }
  return cues;
}

function formatClock(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const s = Math.floor(sec);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export const EntertainmentVideoPlayer: React.FC<EntertainmentVideoPlayerProps> = ({
  title,
  posterUrl,
  videoUrl,
  hlsUrl = '',
  dashUrl = '',
  qualityUrls = {},
  audioLanguages = ['Indonesia'],
  subtitles = [],
  introEndSec = 0,
  initialPositionSec = 0,
  isLive = false,
  isDemo = false,
  licenseOwner = 'PT GENVAR WORLD',
  hasPreviousEpisode = false,
  hasNextEpisode = false,
  onPreviousEpisode,
  onNextEpisode,
  onSaveProgress,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [selectedQuality, setSelectedQuality] = useState<string>('Auto');
  const [selectedAudio, setSelectedAudio] = useState<string>(audioLanguages[0] || 'Indonesia');
  const [selectedSubCode, setSelectedSubCode] = useState<string>(
    subtitles.find((s) => s.isDefault)?.languageCode || subtitles[0]?.languageCode || 'off'
  );
  const [playerError, setPlayerError] = useState<string | null>(null);
  const [hlsLevels, setHlsLevels] = useState<Array<{ index: number; height: number }>>([]);
  const lastSavedSecRef = useRef(0);

  const activeSourceUrl = useMemo(() => {
    if (selectedQuality !== 'Auto' && qualityUrls?.[selectedQuality]) {
      return qualityUrls[selectedQuality];
    }
    if (hlsUrl) return hlsUrl;
    if (videoUrl) return videoUrl;
    if (dashUrl) return dashUrl;
    return '';
  }, [selectedQuality, qualityUrls, hlsUrl, videoUrl, dashUrl]);

  const activeSubtitle = useMemo(
    () => subtitles.find((s) => s.languageCode === selectedSubCode) || null,
    [subtitles, selectedSubCode]
  );

  const parsedCues = useMemo(
    () => (activeSubtitle?.vttContent ? parseVttCues(activeSubtitle.vttContent) : []),
    [activeSubtitle]
  );

  const activeCaptionText = useMemo(() => {
    if (selectedSubCode === 'off' || parsedCues.length === 0) return '';
    const cue = parsedCues.find((c) => currentTime >= c.start && currentTime <= c.end);
    return cue?.text || '';
  }, [selectedSubCode, parsedCues, currentTime]);

  const subtitleDataUrls = useMemo(() => {
    return subtitles.map((sub) => {
      if (sub.subtitleUrl) return { ...sub, trackSrc: sub.subtitleUrl };
      const blobUrl = sub.vttContent
        ? URL.createObjectURL(new Blob([sub.vttContent], { type: 'text/vtt' }))
        : '';
      return { ...sub, trackSrc: blobUrl };
    });
  }, [subtitles]);

  useEffect(() => {
    return () => {
      for (const s of subtitleDataUrls) {
        if (s.trackSrc.startsWith('blob:')) URL.revokeObjectURL(s.trackSrc);
      }
    };
  }, [subtitleDataUrls]);

  // Attach MP4 or HLS stream
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeSourceUrl) return;
    setPlayerError(null);
    const resumeAt = currentTime > 1 ? currentTime : initialPositionSec;

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const isHls = activeSourceUrl.toLowerCase().includes('.m3u8');
    if (isHls && Hls.isSupported()) {
      const hls = new Hls({ enableWorker: true });
      hlsRef.current = hls;
      hls.loadSource(activeSourceUrl);
      hls.attachMedia(video);
      hls.on(Hls.Events.MANIFEST_PARSED, (_ev, data) => {
        setHlsLevels(data.levels.map((l, idx) => ({ index: idx, height: l.height || 720 })));
        if (resumeAt > 0 && !isLive) video.currentTime = resumeAt;
      });
      hls.on(Hls.Events.ERROR, (_ev, data) => {
        if (data.fatal && videoUrl) {
          hls.destroy();
          video.src = videoUrl;
        }
      });
    } else {
      video.src = activeSourceUrl;
      const handleMeta = () => {
        if (resumeAt > 0 && !isLive && resumeAt < (video.duration || 9999)) {
          video.currentTime = resumeAt;
        }
      };
      video.addEventListener('loadedmetadata', handleMeta, { once: true });
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [activeSourceUrl]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const handleQualityChange = (q: string) => {
    setSelectedQuality(q);
    if (hlsRef.current && hlsLevels.length > 0) {
      if (q === 'Auto') {
        hlsRef.current.currentLevel = -1;
      } else {
        const targetH = parseInt(q, 10) || 720;
        const match = hlsLevels.find((l) => l.height === targetH);
        if (match) hlsRef.current.currentLevel = match.index;
      }
    }
  };

  const togglePlay = async () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      try {
        await v.play();
        setIsPlaying(true);
      } catch {
        setPlayerError('Klik play langsung pada pemutar atau periksa izin autoplay browser.');
      }
    } else {
      v.pause();
      setIsPlaying(false);
      onSaveProgress?.(Math.floor(v.currentTime), Math.floor(v.duration || 0), false);
    }
  };

  const toggleFullscreen = () => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const togglePiP = async () => {
    const v = videoRef.current;
    if (!v) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if ('requestPictureInPicture' in v) {
        await v.requestPictureInPicture();
      }
    } catch {
      // Device/browser blocked PiP
    }
  };

  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;
    const pos = v.currentTime;
    const dur = v.duration || 0;
    setCurrentTime(pos);
    setDuration(dur);

    if (!isLive && onSaveProgress && Math.abs(pos - lastSavedSecRef.current) >= 5) {
      lastSavedSecRef.current = pos;
      onSaveProgress(Math.floor(pos), Math.floor(dur), dur > 0 && pos >= dur - 2);
    }
  };

  const handleSkipIntro = () => {
    const v = videoRef.current;
    if (!v || introEndSec <= 0) return;
    v.currentTime = Math.min(introEndSec, v.duration || introEndSec);
  };

  const showSkipIntro = !isLive && introEndSec > 0 && currentTime < introEndSec;

  if (!activeSourceUrl) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#07070D] p-8 text-center space-y-3">
        <AlertCircle className="w-10 h-10 text-amber-400 mx-auto" />
        <h4 className="text-sm font-bold text-white">{title}</h4>
        <p className="text-xs text-slate-300 max-w-lg mx-auto leading-relaxed">
          Sumber video berlisensi resmi belum tersedia atau belum diunggah oleh Administrator PT GENVAR WORLD.
          Untuk kepatuhan hak cipta, platform tidak menayangkan tautan ilegal.
        </p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative rounded-2xl overflow-hidden border border-slate-800 bg-black shadow-2xl"
    >
      {/* Top Overlay Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-gradient-to-b from-black/90 to-black/40 border-b border-slate-900">
        <div className="flex items-center gap-2 min-w-0">
          {isLive && (
            <span className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-bold bg-red-600 text-white shrink-0">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              LIVE
            </span>
          )}
          <span className="text-xs sm:text-sm font-bold text-white truncate">{title}</span>
          {isDemo && (
            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-blue-950/90 text-blue-300 border border-blue-700/60 shrink-0">
              DEMO RESMI
            </span>
          )}
        </div>
        <span className="text-[11px] text-slate-400 flex items-center gap-1 shrink-0">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          {licenseOwner}
        </span>
      </div>

      {/* Video Stage */}
      <div className="relative aspect-video bg-black flex items-center justify-center">
        <video
          ref={videoRef}
          poster={posterUrl}
          playsInline
          onClick={togglePlay}
          onTimeUpdate={handleTimeUpdate}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => {
            setIsPlaying(false);
            const dur = videoRef.current?.duration || 0;
            onSaveProgress?.(Math.floor(dur), Math.floor(dur), true);
            if (hasNextEpisode && onNextEpisode) onNextEpisode();
          }}
          onError={() =>
            setPlayerError('Format atau sumber video gagal dimuat. Coba pilih kualitas lain (720p/480p).')
          }
          className="w-full h-full object-contain cursor-pointer"
        >
          {subtitleDataUrls.map((s) =>
            s.trackSrc ? (
              <track
                key={s.id}
                kind="subtitles"
                srcLang={s.languageCode}
                label={s.languageLabel}
                src={s.trackSrc}
                default={s.languageCode === selectedSubCode}
              />
            ) : null
          )}
        </video>

        {/* Styled High-Contrast Subtitle Overlay */}
        {activeCaptionText && (
          <div className="pointer-events-none absolute bottom-5 inset-x-4 flex justify-center">
            <div className="bg-black/85 border border-white/15 px-4 py-1.5 rounded-lg text-center max-w-2xl shadow-lg">
              <p className="text-xs sm:text-sm font-medium text-white whitespace-pre-line leading-snug">
                {activeCaptionText}
              </p>
            </div>
          </div>
        )}

        {/* Skip Intro Button */}
        {showSkipIntro && (
          <button
            onClick={handleSkipIntro}
            className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-lg bg-white/95 hover:bg-white text-slate-950 px-3.5 py-2 text-xs font-bold shadow-xl cursor-pointer transition-transform hover:scale-105"
          >
            <FastForward className="w-3.5 h-3.5" />
            Skip Intro
          </button>
        )}
      </div>

      {playerError && (
        <div className="px-4 py-2 bg-red-950/70 border-t border-red-800 text-xs text-red-200">
          {playerError}
        </div>
      )}

      {/* Professional Control Deck */}
      <div className="bg-[#090B14] border-t border-slate-800/90 px-4 py-3 space-y-2.5">
        {!isLive && (
          <div className="flex items-center gap-3">
            <span className="text-[11px] font-mono tabular-nums text-slate-300 w-11">
              {formatClock(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.5}
              value={Math.min(currentTime, duration || 100)}
              onChange={(e) => {
                const t = Number(e.target.value);
                if (videoRef.current) videoRef.current.currentTime = t;
                setCurrentTime(t);
              }}
              aria-label="Seek video"
              className="flex-1 accent-red-600 h-1.5 cursor-pointer"
            />
            <span className="text-[11px] font-mono tabular-nums text-slate-400 w-11 text-right">
              {formatClock(duration)}
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Left Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {hasPreviousEpisode && (
              <button
                onClick={onPreviousEpisode}
                title="Episode Sebelumnya"
                className="p-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={togglePlay}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 hover:bg-red-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            {hasNextEpisode && (
              <button
                onClick={onNextEpisode}
                title="Episode Berikutnya"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 border border-slate-800 px-2.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <span>Next Ep</span>
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            )}

            <div className="flex items-center gap-1.5 pl-1">
              <button
                onClick={() => setMuted((m) => !m)}
                aria-label="Toggle Mute"
                className="p-1.5 text-slate-300 hover:text-white cursor-pointer"
              >
                {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
                aria-label="Volume"
                className="w-16 sm:w-20 accent-blue-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Right Controls: Subtitle, Audio, Quality, Speed, PiP, Fullscreen */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2 py-1 text-slate-200">
              <Subtitles className="w-3.5 h-3.5 text-blue-400" />
              <select
                value={selectedSubCode}
                onChange={(e) => setSelectedSubCode(e.target.value)}
                aria-label="Pilih Subtitle"
                className="bg-transparent text-xs text-white focus:outline-none cursor-pointer"
              >
                <option value="off" className="bg-slate-900">Sub: Off</option>
                {subtitles.map((s) => (
                  <option key={s.id} value={s.languageCode} className="bg-slate-900">
                    {s.languageLabel}
                  </option>
                ))}
              </select>
            </label>

            <select
              value={selectedAudio}
              onChange={(e) => setSelectedAudio(e.target.value)}
              aria-label="Pilih Bahasa Audio"
              className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 cursor-pointer"
            >
              {audioLanguages.map((lang) => (
                <option key={lang} value={lang}>
                  Audio: {lang}
                </option>
              ))}
            </select>

            <select
              value={selectedQuality}
              onChange={(e) => handleQualityChange(e.target.value)}
              aria-label="Kualitas Video"
              className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 cursor-pointer"
            >
              {QUALITY_OPTIONS.map((q) => {
                const supported =
                  q === 'Auto' ||
                  Boolean(qualityUrls?.[q]) ||
                  hlsLevels.some((l) => `${l.height}p` === q);
                return (
                  <option key={q} value={q} disabled={!supported}>
                    {q}
                    {!supported ? ' (Tidak tersedia)' : ''}
                  </option>
                );
              })}
            </select>

            <select
              value={playbackRate}
              onChange={(e) => setPlaybackRate(Number(e.target.value))}
              aria-label="Kecepatan Video"
              className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-xs text-slate-200 cursor-pointer"
            >
              {SPEED_OPTIONS.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}x
                </option>
              ))}
            </select>

            {typeof document !== 'undefined' && document.pictureInPictureEnabled && (
              <button
                onClick={togglePiP}
                title="Picture-in-Picture"
                className="p-2 rounded-lg border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>
            )}

            <button
              onClick={toggleFullscreen}
              title="Fullscreen"
              className="p-2 rounded-lg border border-slate-800 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
