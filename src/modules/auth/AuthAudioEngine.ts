let portalAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!portalAudioCtx) {
    portalAudioCtx = new Ctx();
  }
  if (portalAudioCtx.state === 'suspended') {
    portalAudioCtx.resume().catch(() => {});
  }
  return portalAudioCtx;
}

export type PortalSfxType =
  | 'page_open'
  | 'click'
  | 'qr_scan'
  | 'verify_success'
  | 'notify'
  | 'login_success';

function playTone(
  ctx: AudioContext,
  freqStart: number,
  freqEnd: number,
  duration: number,
  delay = 0,
  volume = 0.04,
  type: OscillatorType = 'sine'
) {
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playPortalSfx(sfx: PortalSfxType, enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    switch (sfx) {
      case 'page_open':
        playTone(ctx, 280, 560, 0.24, 0, 0.032, 'sine');
        playTone(ctx, 420, 840, 0.28, 0.07, 0.025, 'triangle');
        break;
      case 'click':
        playTone(ctx, 760, 1080, 0.055, 0, 0.028, 'triangle');
        break;
      case 'qr_scan':
        playTone(ctx, 980, 1320, 0.09, 0, 0.035, 'sine');
        playTone(ctx, 1320, 1760, 0.11, 0.08, 0.035, 'sine');
        break;
      case 'verify_success':
        playTone(ctx, 523.25, 523.25, 0.12, 0, 0.035, 'sine');
        playTone(ctx, 659.25, 659.25, 0.14, 0.08, 0.035, 'sine');
        playTone(ctx, 783.99, 783.99, 0.2, 0.16, 0.035, 'triangle');
        break;
      case 'notify':
        playTone(ctx, 640, 880, 0.12, 0, 0.03, 'sine');
        break;
      case 'login_success':
        playTone(ctx, 440, 440, 0.14, 0, 0.036, 'sine');
        playTone(ctx, 554.37, 554.37, 0.14, 0.08, 0.036, 'sine');
        playTone(ctx, 659.25, 659.25, 0.18, 0.16, 0.038, 'triangle');
        playTone(ctx, 880, 880, 0.3, 0.24, 0.04, 'sine');
        break;
    }
  } catch {
    // Browser blocked audio before gesture; safe no-op
  }
}
