import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Bluetooth, Gamepad2, Keyboard, Smartphone, Vibrate } from 'lucide-react';
import type { PlayStationControllerConfig } from '../../types/ecosystem.ts';

export interface ControllerInputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  cross: boolean;
  circle: boolean;
  square: boolean;
  triangle: boolean;
  l1: boolean;
  r1: boolean;
  l2: boolean;
  r2: boolean;
  l3: boolean;
  r3: boolean;
  start: boolean;
  select: boolean;
  home: boolean;
  lx: number; // -1 .. 1
  ly: number; // -1 .. 1
  rx: number; // -1 .. 1
  ry: number; // -1 .. 1
}

export const DEFAULT_CONTROLLER_INPUT: ControllerInputState = {
  up: false,
  down: false,
  left: false,
  right: false,
  cross: false,
  circle: false,
  square: false,
  triangle: false,
  l1: false,
  r1: false,
  l2: false,
  r2: false,
  l3: false,
  r3: false,
  start: false,
  select: false,
  home: false,
  lx: 0,
  ly: 0,
  rx: 0,
  ry: 0,
};

type ButtonKey = Exclude<keyof ControllerInputState, 'lx' | 'ly' | 'rx' | 'ry'>;

interface VirtualPsControllerProps {
  config: PlayStationControllerConfig;
  onInputChange: (state: ControllerInputState) => void;
  onHomePress?: () => void;
  onStartPress?: () => void;
  onGamepadStatusChange?: (info: { connected: boolean; name: string }) => void;
  compactMode?: boolean;
}

const KEY_BINDINGS: Record<string, ButtonKey> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  KeyZ: 'cross',
  KeyK: 'cross',
  Space: 'cross',
  KeyX: 'circle',
  KeyL: 'circle',
  KeyC: 'square',
  KeyJ: 'square',
  KeyV: 'triangle',
  KeyI: 'triangle',
  KeyQ: 'l1',
  KeyE: 'r1',
  Digit1: 'l2',
  Digit3: 'r2',
  KeyF: 'l3',
  KeyG: 'r3',
  Enter: 'start',
  ShiftRight: 'select',
  ShiftLeft: 'select',
  KeyH: 'home',
};

const AnalogStickPad: React.FC<{
  label: string;
  stickButtonLabel: 'L3' | 'R3';
  x: number;
  y: number;
  pressedStick: boolean;
  sizePx: number;
  onMoveStick: (nx: number, ny: number) => void;
  onToggleL3R3: (pressed: boolean) => void;
}> = ({ label, stickButtonLabel, x, y, pressedStick, sizePx, onMoveStick, onToggleL3R3 }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const computeAxis = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = dist > maxR ? maxR / dist : 1;
    const nx = Number(((dx * clamped) / maxR).toFixed(2));
    const ny = Number(((dy * clamped) / maxR).toFixed(2));
    onMoveStick(nx, ny);
  };

  return (
    <div className="flex flex-col items-center gap-1.5 select-none">
      <div
        ref={padRef}
        role="slider"
        aria-label={label}
        aria-valuetext={`X ${x.toFixed(1)}, Y ${y.toFixed(1)}`}
        onPointerDown={(e) => {
          e.preventDefault();
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          setDragging(true);
          computeAxis(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          computeAxis(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          setDragging(false);
          onMoveStick(0, 0);
        }}
        onPointerCancel={() => {
          setDragging(false);
          onMoveStick(0, 0);
        }}
        style={{ width: sizePx, height: sizePx }}
        className="relative rounded-full border-2 border-[#0070F3]/60 bg-[#070B16] shadow-inner touch-none flex items-center justify-center cursor-grab active:cursor-grabbing"
      >
        <div className="w-4/5 h-4/5 rounded-full border border-slate-800 pointer-events-none" />
        <div
          style={{
            transform: `translate(${x * (sizePx * 0.28)}px, ${y * (sizePx * 0.28)}px)`,
          }}
          className={`absolute w-9 h-9 rounded-full border-2 transition-transform duration-75 pointer-events-none flex items-center justify-center text-[10px] font-bold ${
            dragging || pressedStick
              ? 'bg-[#0070F3] border-white text-white shadow-[0_0_12px_rgba(0,180,255,0.65)]'
              : 'bg-slate-900 border-slate-600 text-slate-200'
          }`}
        >
          {stickButtonLabel}
        </div>
      </div>
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          onToggleL3R3(true);
        }}
        onPointerUp={() => onToggleL3R3(false)}
        onPointerLeave={() => onToggleL3R3(false)}
        onPointerCancel={() => onToggleL3R3(false)}
        className={`min-h-[30px] px-3 rounded-md border text-[10px] font-bold tracking-wide cursor-pointer touch-none transition-colors ${
          pressedStick
            ? 'bg-[#0070F3] border-white text-white'
            : 'bg-[#0B1221] border-slate-700 text-slate-300 hover:border-[#0070F3]'
        }`}
      >
        {stickButtonLabel}
      </button>
    </div>
  );
};

export const VirtualPsController: React.FC<VirtualPsControllerProps> = ({
  config,
  onInputChange,
  onHomePress,
  onStartPress,
  onGamepadStatusChange,
  compactMode = false,
}) => {
  const touchStateRef = useRef<ControllerInputState>({ ...DEFAULT_CONTROLLER_INPUT });
  const keyStateRef = useRef<Partial<Record<ButtonKey, boolean>>>({});
  const gamepadStateRef = useRef<ControllerInputState>({ ...DEFAULT_CONTROLLER_INPUT });
  const lastMergedJsonRef = useRef<string>('');
  const prevHomeRef = useRef(false);
  const prevStartRef = useRef(false);

  const [displayState, setDisplayState] = useState<ControllerInputState>({
    ...DEFAULT_CONTROLLER_INPUT,
  });
  const [gamepadInfo, setGamepadInfo] = useState<{ connected: boolean; name: string }>({
    connected: false,
    name: '',
  });
  const [showAllButtonsTester, setShowAllButtonsTester] = useState(false);

  const triggerHaptic = useCallback(() => {
    if (config.vibrationEnabled && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(14);
      } catch {}
    }
  }, [config.vibrationEnabled]);

  const emitMergedState = useCallback(() => {
    const t = touchStateRef.current;
    const k = keyStateRef.current;
    const g = gamepadStateRef.current;

    const btn = (key: ButtonKey): boolean => Boolean(t[key] || k[key] || g[key]);
    const pickAxis = (a: number, b: number) => (Math.abs(a) >= Math.abs(b) ? a : b);

    const merged: ControllerInputState = {
      up: btn('up'),
      down: btn('down'),
      left: btn('left'),
      right: btn('right'),
      cross: btn('cross'),
      circle: btn('circle'),
      square: btn('square'),
      triangle: btn('triangle'),
      l1: btn('l1'),
      r1: btn('r1'),
      l2: btn('l2'),
      r2: btn('r2'),
      l3: btn('l3'),
      r3: btn('r3'),
      start: btn('start'),
      select: btn('select'),
      home: btn('home'),
      lx: pickAxis(t.lx, g.lx),
      ly: pickAxis(t.ly, g.ly),
      rx: pickAxis(t.rx, g.rx),
      ry: pickAxis(t.ry, g.ry),
    };

    const sig = JSON.stringify(merged);
    if (sig !== lastMergedJsonRef.current) {
      lastMergedJsonRef.current = sig;
      setDisplayState(merged);
      onInputChange(merged);

      if (merged.home && !prevHomeRef.current) {
        onHomePress?.();
      }
      if (merged.start && !prevStartRef.current) {
        onStartPress?.();
      }
      prevHomeRef.current = merged.home;
      prevStartRef.current = merged.start;
    }
  }, [onHomePress, onInputChange, onStartPress]);

  const setTouchButton = useCallback(
    (key: ButtonKey, pressed: boolean) => {
      if (pressed && !touchStateRef.current[key]) {
        triggerHaptic();
      }
      touchStateRef.current = { ...touchStateRef.current, [key]: pressed };
      emitMergedState();
    },
    [emitMergedState, triggerHaptic]
  );

  const setTouchAxis = useCallback(
    (stick: 'left' | 'right', nx: number, ny: number) => {
      if (stick === 'left') {
        touchStateRef.current = { ...touchStateRef.current, lx: nx, ly: ny };
      } else {
        touchStateRef.current = { ...touchStateRef.current, rx: nx, ry: ny };
      }
      emitMergedState();
    },
    [emitMergedState]
  );

  // Keyboard listener (ignored inside inputs/textareas)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      const mapped = KEY_BINDINGS[e.code];
      if (mapped) {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
          e.preventDefault();
        }
        if (!keyStateRef.current[mapped]) {
          keyStateRef.current[mapped] = true;
          emitMergedState();
        }
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const mapped = KEY_BINDINGS[e.code];
      if (mapped) {
        keyStateRef.current[mapped] = false;
        emitMergedState();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [emitMergedState]);

  // Real Web Gamepad API (Bluetooth DualSense / DualShock 4 / USB Gamepad)
  useEffect(() => {
    let rafId = 0;
    const deadzone = 0.16;
    const normAxis = (v: number | undefined) => {
      const raw = v || 0;
      return Math.abs(raw) < deadzone ? 0 : Number(raw.toFixed(2));
    };

    const updatePads = () => {
      const pads = typeof navigator.getGamepads === 'function' ? navigator.getGamepads() : [];
      const activePad = Array.from(pads || []).find((p) => p && p.connected) || null;

      if (activePad) {
        const b = activePad.buttons;
        gamepadStateRef.current = {
          cross: Boolean(b[0]?.pressed),
          circle: Boolean(b[1]?.pressed),
          square: Boolean(b[2]?.pressed),
          triangle: Boolean(b[3]?.pressed),
          l1: Boolean(b[4]?.pressed),
          r1: Boolean(b[5]?.pressed),
          l2: Boolean(b[6]?.pressed),
          r2: Boolean(b[7]?.pressed),
          select: Boolean(b[8]?.pressed),
          start: Boolean(b[9]?.pressed),
          l3: Boolean(b[10]?.pressed),
          r3: Boolean(b[11]?.pressed),
          up: Boolean(b[12]?.pressed),
          down: Boolean(b[13]?.pressed),
          left: Boolean(b[14]?.pressed),
          right: Boolean(b[15]?.pressed),
          home: Boolean(b[16]?.pressed),
          lx: normAxis(activePad.axes[0]),
          ly: normAxis(activePad.axes[1]),
          rx: normAxis(activePad.axes[2]),
          ry: normAxis(activePad.axes[3]),
        };

        setGamepadInfo((prev) => {
          if (!prev.connected || prev.name !== activePad.id) {
            const next = { connected: true, name: activePad.id };
            onGamepadStatusChange?.(next);
            return next;
          }
          return prev;
        });
      } else {
        gamepadStateRef.current = { ...DEFAULT_CONTROLLER_INPUT };
        setGamepadInfo((prev) => {
          if (prev.connected) {
            const next = { connected: false, name: '' };
            onGamepadStatusChange?.(next);
            return next;
          }
          return prev;
        });
      }
      emitMergedState();
      rafId = requestAnimationFrame(updatePads);
    };

    rafId = requestAnimationFrame(updatePads);
    return () => cancelAnimationFrame(rafId);
  }, [emitMergedState, onGamepadStatusChange]);

  const scaleFactor = (config.buttonScale || 100) / 100;
  const controllerOpacity = (config.opacity || 85) / 100;
  const stickSize = Math.round((compactMode ? 74 : 84) * scaleFactor);
  const gapClass =
    config.layoutMode === 'compact'
      ? 'gap-2 max-w-2xl mx-auto'
      : config.layoutMode === 'wide'
      ? 'gap-6 w-full'
      : 'gap-4 max-w-4xl mx-auto';

  const makeShoulderBtn = (key: ButtonKey, label: string) => (
    <button
      type="button"
      onPointerDown={(e) => {
        e.preventDefault();
        setTouchButton(key, true);
      }}
      onPointerUp={() => setTouchButton(key, false)}
      onPointerLeave={() => setTouchButton(key, false)}
      onPointerCancel={() => setTouchButton(key, false)}
      style={{ transform: `scale(${scaleFactor})` }}
      className={`min-h-[42px] px-4 rounded-xl border text-xs font-bold tracking-wider touch-none select-none cursor-pointer transition-colors ${
        displayState[key]
          ? 'bg-[#0070F3] border-white text-white shadow-[0_0_14px_rgba(0,180,255,0.65)]'
          : 'bg-[#0B1221] border-slate-700 text-slate-100 hover:border-[#0070F3]'
      }`}
    >
      {label}
    </button>
  );

  const makeActionBtn = (
    key: ButtonKey,
    symbol: React.ReactNode,
    ariaLabel: string,
    accentRing: string
  ) => (
    <button
      type="button"
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.preventDefault();
        setTouchButton(key, true);
      }}
      onPointerUp={() => setTouchButton(key, false)}
      onPointerLeave={() => setTouchButton(key, false)}
      onPointerCancel={() => setTouchButton(key, false)}
      style={{
        width: Math.round(48 * scaleFactor),
        height: Math.round(48 * scaleFactor),
      }}
      className={`rounded-full border-2 flex items-center justify-center font-bold touch-none select-none cursor-pointer transition-all ${
        displayState[key]
          ? 'bg-[#0070F3] border-white text-white scale-95 shadow-[0_0_16px_rgba(0,180,255,0.8)]'
          : `bg-[#0B1221] ${accentRing} text-white hover:bg-[#101D36]`
      }`}
    >
      {symbol}
    </button>
  );

  const makeDpadBtn = (key: ButtonKey, arrow: string, ariaLabel: string) => (
    <button
      type="button"
      aria-label={ariaLabel}
      onPointerDown={(e) => {
        e.preventDefault();
        setTouchButton(key, true);
      }}
      onPointerUp={() => setTouchButton(key, false)}
      onPointerLeave={() => setTouchButton(key, false)}
      onPointerCancel={() => setTouchButton(key, false)}
      style={{
        width: Math.round(44 * scaleFactor),
        height: Math.round(44 * scaleFactor),
      }}
      className={`rounded-xl border flex items-center justify-center text-sm font-bold touch-none select-none cursor-pointer transition-colors ${
        displayState[key]
          ? 'bg-[#0070F3] border-white text-white shadow-[0_0_12px_rgba(0,180,255,0.7)]'
          : 'bg-[#0B1221] border-slate-700 text-slate-100 hover:border-[#0070F3]'
      }`}
    >
      {arrow}
    </button>
  );

  return (
    <div className="rounded-2xl border border-[#0070F3]/35 bg-[#050811] p-4 sm:p-5 space-y-4">
      {/* Hardware & Input Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800/90 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <Smartphone className="w-3.5 h-3.5 text-[#00B4FF]" />
            DualTouch Layar Sentuh
          </span>
          <span className="text-slate-600">·</span>
          <span className="inline-flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5 text-[#00B4FF]" />
            Keyboard (WASD / Arrow / Z-X-C-V / Q-E-1-3)
          </span>
          <span className="text-slate-600">·</span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              gamepadInfo.connected ? 'text-[#00B4FF]' : 'text-slate-400'
            }`}
          >
            <Bluetooth className="w-3.5 h-3.5" />
            {gamepadInfo.connected
              ? `Bluetooth/USB Aktif: ${gamepadInfo.name.slice(0, 34)}`
              : 'Bluetooth/USB Gamepad: Tekan tombol controller untuk pairing'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Vibrate className="w-3.5 h-3.5 text-[#00B4FF]" />
            {config.vibrationEnabled ? 'Getar Aktif' : 'Getar Mati'}
          </span>
          <button
            type="button"
            onClick={() => setShowAllButtonsTester((v) => !v)}
            className="rounded-lg border border-slate-700 bg-[#0B1221] px-2.5 py-1.5 text-[11px] font-semibold text-slate-200 hover:border-[#0070F3] cursor-pointer whitespace-nowrap"
          >
            {showAllButtonsTester ? 'Tutup Tester Tombol' : 'Uji Semua Tombol'}
          </button>
        </div>
      </div>

      {/* Main Controller Deck */}
      <div
        style={{ opacity: controllerOpacity }}
        className={`space-y-4 transition-opacity ${gapClass}`}
      >
        {/* Shoulder Row: L2 L1 ... R1 R2 */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {makeShoulderBtn('l2', 'L2')}
            {makeShoulderBtn('l1', 'L1')}
          </div>
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono-tabular text-slate-400">
            <Gamepad2 className="w-3.5 h-3.5 text-[#00B4FF]" />
            <span>GENVAR DUALSENSE VIRTUAL PAD</span>
          </div>
          <div className="flex items-center gap-2">
            {makeShoulderBtn('r1', 'R1')}
            {makeShoulderBtn('r2', 'R2')}
          </div>
        </div>

        {/* Middle Control Surface: D-Pad | Select / Home / Start | Action Symbols */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Left: D-Pad + Left Analog */}
          <div className="md:col-span-4 flex items-center justify-around gap-3">
            <div className="grid grid-cols-3 gap-1.5 items-center justify-items-center">
              <div />
              {makeDpadBtn('up', '▲', 'D-Pad Atas')}
              <div />
              {makeDpadBtn('left', '◀', 'D-Pad Kiri')}
              <div className="w-7 h-7 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-[10px] text-slate-500">
                +
              </div>
              {makeDpadBtn('right', '▶', 'D-Pad Kanan')}
              <div />
              {makeDpadBtn('down', '▼', 'D-Pad Bawah')}
              <div />
            </div>

            <AnalogStickPad
              label="Analog Kiri"
              stickButtonLabel="L3"
              x={displayState.lx}
              y={displayState.ly}
              pressedStick={displayState.l3}
              sizePx={stickSize}
              onMoveStick={(nx, ny) => setTouchAxis('left', nx, ny)}
              onToggleL3R3={(p) => setTouchButton('l3', p)}
            />
          </div>

          {/* Center System Buttons: SELECT/OPTIONS, HOME, START */}
          <div className="md:col-span-4 flex flex-wrap items-center justify-center gap-2.5 py-2">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                setTouchButton('select', true);
              }}
              onPointerUp={() => setTouchButton('select', false)}
              onPointerLeave={() => setTouchButton('select', false)}
              onPointerCancel={() => setTouchButton('select', false)}
              className={`min-h-[40px] px-3 rounded-xl border text-[11px] font-bold touch-none select-none cursor-pointer ${
                displayState.select
                  ? 'bg-[#0070F3] border-white text-white'
                  : 'bg-[#0B1221] border-slate-700 text-slate-200 hover:border-[#0070F3]'
              }`}
            >
              SELECT / OPTIONS
            </button>

            <button
              type="button"
              aria-label="Tombol HOME"
              onPointerDown={(e) => {
                e.preventDefault();
                setTouchButton('home', true);
              }}
              onPointerUp={() => setTouchButton('home', false)}
              onPointerLeave={() => setTouchButton('home', false)}
              onPointerCancel={() => setTouchButton('home', false)}
              className={`w-12 h-12 rounded-full border-2 flex items-center justify-center text-xs font-extrabold touch-none select-none cursor-pointer ${
                displayState.home
                  ? 'bg-[#0070F3] border-white text-white shadow-[0_0_16px_rgba(0,180,255,0.8)]'
                  : 'bg-[#070B16] border-[#0070F3] text-[#00B4FF] hover:bg-[#0B1528]'
              }`}
            >
              HOME
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                setTouchButton('start', true);
              }}
              onPointerUp={() => setTouchButton('start', false)}
              onPointerLeave={() => setTouchButton('start', false)}
              onPointerCancel={() => setTouchButton('start', false)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-[11px] font-bold touch-none select-none cursor-pointer ${
                displayState.start
                  ? 'bg-[#0070F3] border-white text-white'
                  : 'bg-[#0B1221] border-slate-700 text-slate-200 hover:border-[#0070F3]'
              }`}
            >
              START
            </button>
          </div>

          {/* Right: Right Analog + Face Buttons (Triangle, Square, Circle, Cross) */}
          <div className="md:col-span-4 flex items-center justify-around gap-3">
            <AnalogStickPad
              label="Analog Kanan"
              stickButtonLabel="R3"
              x={displayState.rx}
              y={displayState.ry}
              pressedStick={displayState.r3}
              sizePx={stickSize}
              onMoveStick={(nx, ny) => setTouchAxis('right', nx, ny)}
              onToggleL3R3={(p) => setTouchButton('r3', p)}
            />

            <div className="grid grid-cols-3 gap-1.5 items-center justify-items-center">
              <div />
              {makeActionBtn(
                'triangle',
                <span className="text-base text-emerald-300">△</span>,
                'Tombol Segitiga',
                'border-emerald-400/70'
              )}
              <div />
              {makeActionBtn(
                'square',
                <span className="text-base text-pink-300">□</span>,
                'Tombol Kotak',
                'border-pink-400/70'
              )}
              <div className="w-7 h-7" />
              {makeActionBtn(
                'circle',
                <span className="text-base text-rose-300">○</span>,
                'Tombol O',
                'border-rose-400/70'
              )}
              <div />
              {makeActionBtn(
                'cross',
                <span className="text-base text-sky-300">✕</span>,
                'Tombol X',
                'border-[#00B4FF]'
              )}
              <div />
            </div>
          </div>
        </div>
      </div>

      {/* Live Diagnostics Panel (Optional toggle to inspect every button & analog axis) */}
      {showAllButtonsTester && (
        <div className="rounded-xl border border-slate-800 bg-[#070B16] p-3.5 space-y-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2 text-slate-300">
            <span className="font-semibold text-white">Diagnostik Langsung Seluruh Tombol & Analog</span>
            <span className="font-mono-tabular text-[#00B4FF]">
              L-Stick ({displayState.lx.toFixed(2)}, {displayState.ly.toFixed(2)}) · R-Stick ({displayState.rx.toFixed(2)}, {displayState.ry.toFixed(2)})
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['up', 'Atas'],
                ['down', 'Bawah'],
                ['left', 'Kiri'],
                ['right', 'Kanan'],
                ['cross', '✕ (X)'],
                ['circle', '○ (O)'],
                ['square', '□ (Kotak)'],
                ['triangle', '△ (Segitiga)'],
                ['l1', 'L1'],
                ['r1', 'R1'],
                ['l2', 'L2'],
                ['r2', 'R2'],
                ['l3', 'L3'],
                ['r3', 'R3'],
                ['select', 'SELECT/OPT'],
                ['start', 'START'],
                ['home', 'HOME'],
              ] as Array<[ButtonKey, string]>
            ).map(([k, lbl]) => (
              <span
                key={k}
                className={`px-2 py-1 rounded-md font-mono-tabular border ${
                  displayState[k]
                    ? 'bg-[#0070F3] border-white text-white font-bold'
                    : 'bg-[#0B1221] border-slate-800 text-slate-400'
                }`}
              >
                {lbl}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
