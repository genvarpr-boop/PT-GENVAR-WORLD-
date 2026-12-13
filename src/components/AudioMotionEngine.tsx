import React, { useEffect, useRef, useState } from 'react';
import { Music, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useSiteConfig } from '../context/SiteConfigContext.tsx';

let sharedAudioCtx: AudioContext | null = null;

function ensureAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function playInteractiveSfx(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(920, ctx.currentTime + 0.06);
    gain.gain.setValueAtTime(0.03, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.08);
  } catch {
    // Ignore browser audio errors before interaction
  }
}

export const AudioMotionEngine: React.FC = () => {
  const { activeConfig } = useSiteConfig();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(0.28);
  const [showSlider, setShowSlider] = useState(false);

  const masterGainRef = useRef<GainNode | null>(null);
  const oscNodesRef = useRef<OscillatorNode[]>([]);

  const stopAmbientPad = () => {
    oscNodesRef.current.forEach((osc) => {
      try {
        osc.stop();
        osc.disconnect();
      } catch {
        // already stopped
      }
    });
    oscNodesRef.current = [];
    if (masterGainRef.current) {
      try {
        masterGainRef.current.disconnect();
      } catch {
        // ignore
      }
      masterGainRef.current = null;
    }
    setIsPlaying(false);
  };

  const startAmbientPad = () => {
    const ctx = ensureAudioContext();
    if (!ctx) return;
    stopAmbientPad();

    const masterGain = ctx.createGain();
    masterGain.gain.value = isMuted ? 0 : volume * 0.14;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 540;

    filter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Warm futuristic broadcast chord: C3 - G3 - B3 - E4
    const freqs = [130.81, 196.0, 246.94, 329.63];
    const oscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = f;
      osc.detune.value = (idx - 1.5) * 3.5;
      osc.connect(filter);
      osc.start();
      return osc;
    });

    masterGainRef.current = masterGain;
    oscNodesRef.current = oscs;
    setIsPlaying(true);
  };

  useEffect(() => {
    if (masterGainRef.current && sharedAudioCtx) {
      masterGainRef.current.gain.setTargetAtTime(
        isMuted ? 0 : volume * 0.14,
        sharedAudioCtx.currentTime,
        0.08
      );
    }
  }, [volume, isMuted]);

  useEffect(() => {
    return () => {
      stopAmbientPad();
    };
  }, []);

  const togglePlay = () => {
    if (isPlaying) {
      stopAmbientPad();
    } else {
      startAmbientPad();
    }
  };

  return (
    <div className="relative flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1A33] px-2 py-1 text-xs">
      <button
        type="button"
        onClick={togglePlay}
        title={
          isPlaying
            ? 'Jeda Musik Latar GJTV'
            : 'Putar Musik Latar Ambient (Opsional)'
        }
        aria-label={isPlaying ? 'Pause Ambient Music' : 'Play Ambient Music'}
        className={`p-1 rounded-md transition-colors cursor-pointer ${
          isPlaying
            ? 'bg-emerald-600/20 text-emerald-300 hover:bg-emerald-600/30'
            : 'text-slate-300 hover:bg-slate-800 hover:text-white'
        }`}
      >
        {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
      </button>

      <button
        type="button"
        onClick={() => {
          setIsMuted((m) => !m);
          playInteractiveSfx(activeConfig.uiSfxEnabled);
        }}
        title={isMuted ? 'Bunyikan Audio' : 'Bisukan Audio'}
        aria-label={isMuted ? 'Unmute' : 'Mute'}
        className="p-1 rounded-md text-slate-300 hover:bg-slate-800 hover:text-white cursor-pointer"
      >
        {isMuted || volume === 0 ? (
          <VolumeX className="w-3.5 h-3.5 text-rose-400" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 text-blue-400" />
        )}
      </button>

      <button
        type="button"
        onClick={() => setShowSlider((v) => !v)}
        className="hidden xl:inline-flex items-center gap-1 px-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
        title="Pengaturan Volume Audio"
      >
        <Music className="w-3 h-3 text-emerald-400" />
        <span>{Math.round((isMuted ? 0 : volume) * 100)}%</span>
      </button>

      {showSlider && (
        <div className="absolute right-0 top-10 z-50 w-52 rounded-xl border border-slate-700 bg-[#0B1A33] p-3 shadow-2xl space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-white">
            <span>Audio & SFX Kontrol</span>
            <span className="text-emerald-400 font-mono-tabular">
              {Math.round(volume * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => {
              setVolume(Number(e.target.value));
              if (isMuted) setIsMuted(false);
            }}
            className="w-full accent-blue-500 cursor-pointer"
          />
          <p className="text-[10px] text-slate-400 leading-relaxed">
            Musik latar bersifat opsional dan hanya diputar saat Anda menekan Play sesuai kebijakan browser.
          </p>
        </div>
      )}
    </div>
  );
};
