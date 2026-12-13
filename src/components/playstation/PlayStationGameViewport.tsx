import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  ExternalLink,
  FileCheck2,
  FolderOpen,
  LogOut,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Save,
  ShieldAlert,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  PlayStationCatalogItem,
  PlayStationControllerConfig,
} from '../../types/ecosystem.ts';
import type { ControllerInputState } from './VirtualPsController.tsx';

export interface PlayableSnapshotState {
  score: number;
  hp: number;
  px: number;
  py: number;
  extra?: Record<string, unknown>;
}

interface PlayStationGameViewportProps {
  game: PlayStationCatalogItem;
  inputRef: React.MutableRefObject<ControllerInputState>;
  config: PlayStationControllerConfig;
  onUpdateConfig: (partial: Partial<PlayStationControllerConfig>) => void;
  paused: boolean;
  onTogglePause: () => void;
  homeMenuOpen: boolean;
  onCloseHomeMenu: () => void;
  onSaveGame?: (snapshot: PlayableSnapshotState) => void;
  onLoadGame?: () => void;
  loadedSaveState?: PlayableSnapshotState | null;
  loadToken?: number;
  hasSavedSlot?: boolean;
  saveStatusText?: string;
  onScoreTick?: (score: number) => void;
  onExitGame?: () => void;
}

function playSynthTone(
  audioCtxRef: React.MutableRefObject<AudioContext | null>,
  enabled: boolean,
  volume: number,
  freq: number,
  durationSec = 0.08,
  type: OscillatorType = 'triangle'
) {
  if (!enabled || volume <= 0 || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    const vol = Math.min(0.25, (volume / 100) * 0.14);
    gain.gain.setValueAtTime(vol, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + durationSec);
  } catch {}
}

export const PlayStationGameViewport: React.FC<PlayStationGameViewportProps> = ({
  game,
  inputRef,
  config,
  onUpdateConfig,
  paused,
  onTogglePause,
  homeMenuOpen,
  onCloseHomeMenu,
  onSaveGame,
  onLoadGame,
  loadedSaveState,
  loadToken = 0,
  hasSavedSlot = false,
  saveStatusText = '',
  onScoreTick,
  onExitGame,
}) => {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const latestSnapshotRef = useRef<PlayableSnapshotState>({
    score: 0,
    hp: 100,
    px: 420,
    py: 260,
  });

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [hudStats, setHudStats] = useState({ score: 0, primaryMetric: 'READY', hp: 100 });
  const [restartToken, setRestartToken] = useState(0);

  // User-owned local game file verification state (runs locally in browser only)
  const [loadedFileInfo, setLoadedFileInfo] = useState<{
    name: string;
    sizeMb: string;
    ext: string;
    headerSignature: string;
    verdict: string;
  } | null>(null);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (!document.fullscreenElement) {
        await el.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      setIsFullscreen((v) => !v);
    }
  };

  // Real playable 60 FPS interactive game engine for all 6 playable game genres
  useEffect(() => {
    if (game.playMode !== 'browser_playable') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let score = loadedSaveState && loadToken > 0 ? loadedSaveState.score : 0;
    let hp = loadedSaveState && loadToken > 0 ? loadedSaveState.hp : 100;
    let px = loadedSaveState && loadToken > 0 ? loadedSaveState.px : 420;
    let py = loadedSaveState && loadToken > 0 ? loadedSaveState.py : 260;

    let fireCooldown = 0;
    let frameTick = 0;
    let speed = 180;
    let trackOffset = 0;
    let cameraWide = false;
    let prevTri = false;

    // Football engine state
    let ballX = 420;
    let ballY = 210;
    let ballVx = 0;
    let ballVy = 0;
    let keeperY = 210;
    let keeperDir = 1;
    let goals = 0;
    let aiGoals = 0;

    // Dojo fighter engine state
    let enemyX = 620;
    let enemyY = 270;
    let enemyHp = 100;
    let playerAttackTimer = 0;
    let enemyAttackCooldown = 0;

    const obstacles: Array<{ x: number; y: number; vx: number; vy: number; r: number; hp: number }> = [];
    const bullets: Array<{ x: number; y: number; vx: number; vy: number }> = [];
    const crystals: Array<{ x: number; y: number }> = [
      { x: 220, y: 140 },
      { x: 640, y: 180 },
      { x: 520, y: 310 },
    ];

    const engineKey = game.playableEngineKey || 'neon_drift_ps';
    if (engineKey === 'football_arena_ps' && !(loadedSaveState && loadToken > 0)) {
      px = 200;
      py = 210;
    } else if (engineKey === 'dojo_fighter_ps' && !(loadedSaveState && loadToken > 0)) {
      px = 210;
      py = 270;
    }

    const dprScale =
      config.videoQuality === 'low'
        ? 1
        : config.videoQuality === 'high' || config.videoQuality === 'fps60'
        ? 1.5
        : 1.25;
    canvas.width = Math.round(840 * dprScale);
    canvas.height = Math.round(420 * dprScale);

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const w = 840;
      const h = 420;
      ctx.save();
      ctx.scale(dprScale, dprScale);

      const inp = inputRef.current;

      if (inp.triangle && !prevTri) {
        cameraWide = !cameraWide;
        playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 540, 0.07, 'sine');
      }
      prevTri = inp.triangle;

      if (!paused && !homeMenuOpen) {
        frameTick += 1;
        if (fireCooldown > 0) fireCooldown -= dt;
        if (playerAttackTimer > 0) playerAttackTimer -= dt;
        if (enemyAttackCooldown > 0) enemyAttackCooldown -= dt;

        const moveX =
          (inp.right ? 1 : 0) -
          (inp.left ? 1 : 0) +
          (Math.abs(inp.lx) > 0.18 ? inp.lx : 0);
        const moveY =
          (inp.down ? 1 : 0) -
          (inp.up ? 1 : 0) +
          (Math.abs(inp.ly) > 0.18 ? inp.ly : 0);

        if (engineKey === 'neon_drift_ps') {
          const accel =
            inp.cross || inp.r2 || inp.up
              ? 280
              : inp.square || inp.l2 || inp.down
              ? -340
              : -90;
          const nitro = inp.circle ? 1.45 : 1;
          speed = Math.max(70, Math.min(440 * nitro, speed + accel * dt));
          px = Math.max(195, Math.min(645, px + moveX * 290 * dt));
          trackOffset = (trackOffset + speed * dt * 1.4) % 80;
          score += Math.round((speed / 24) * dt * 10);

          if (inp.circle && frameTick % 12 === 0) {
            playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 220, 0.06, 'sawtooth');
          }

          if (frameTick % 44 === 0 && obstacles.length < 5) {
            obstacles.push({
              x: 210 + Math.random() * 420,
              y: -30,
              vx: 0,
              vy: 140 + Math.random() * 80,
              r: 22,
              hp: 1,
            });
          }

          for (let i = obstacles.length - 1; i >= 0; i--) {
            const o = obstacles[i];
            o.y += (o.vy + speed * 0.45) * dt;
            if (Math.hypot(o.x - px, o.y - 340) < 34) {
              hp = Math.max(10, hp - 12);
              speed = 110;
              obstacles.splice(i, 1);
              playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 110, 0.14, 'square');
              continue;
            }
            if (o.y > h + 40) {
              score += 50;
              obstacles.splice(i, 1);
            }
          }
        } else if (engineKey === 'cyber_arena_ps' || engineKey === 'retro_orbit_ps') {
          const dashBoost = inp.circle ? 2.1 : 1;
          px = Math.max(36, Math.min(w - 36, px + moveX * 260 * dashBoost * dt));
          py = Math.max(36, Math.min(h - 36, py + moveY * 240 * dashBoost * dt));

          const aimLen = Math.hypot(inp.rx, inp.ry);
          const aimX = aimLen > 0.25 ? inp.rx / aimLen : 0;
          const aimY = aimLen > 0.25 ? inp.ry / aimLen : -1;

          if ((inp.cross || inp.r2 || inp.r1 || aimLen > 0.35) && fireCooldown <= 0) {
            bullets.push({ x: px, y: py, vx: aimX * 520, vy: aimY * 520 });
            fireCooldown = 0.16;
            playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 680, 0.05, 'triangle');
          }

          if (frameTick % 40 === 0 && obstacles.length < 7) {
            const side = Math.floor(Math.random() * 4);
            const sx =
              side === 0 ? Math.random() * w : side === 1 ? w + 20 : side === 2 ? Math.random() * w : -20;
            const sy =
              side === 0 ? -20 : side === 1 ? Math.random() * h : side === 2 ? h + 20 : Math.random() * h;
            const ang = Math.atan2(py - sy, px - sx);
            obstacles.push({
              x: sx,
              y: sy,
              vx: Math.cos(ang) * 95,
              vy: Math.sin(ang) * 95,
              r: 18,
              hp: 1,
            });
          }

          for (let i = bullets.length - 1; i >= 0; i--) {
            const b = bullets[i];
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            if (b.x < -10 || b.x > w + 10 || b.y < -10 || b.y > h + 10) {
              bullets.splice(i, 1);
            }
          }

          for (let i = obstacles.length - 1; i >= 0; i--) {
            const o = obstacles[i];
            const ang = Math.atan2(py - o.y, px - o.x);
            o.x += Math.cos(ang) * 85 * dt;
            o.y += Math.sin(ang) * 85 * dt;

            let destroyed = false;
            for (let j = bullets.length - 1; j >= 0; j--) {
              if (Math.hypot(bullets[j].x - o.x, bullets[j].y - o.y) < o.r + 6) {
                bullets.splice(j, 1);
                obstacles.splice(i, 1);
                score += 100;
                destroyed = true;
                playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 880, 0.07, 'sine');
                break;
              }
            }
            if (destroyed) continue;

            if (Math.hypot(o.x - px, o.y - py) < o.r + 16) {
              if (!(inp.square || inp.l1)) {
                hp = Math.max(5, hp - 10);
              }
              obstacles.splice(i, 1);
            }
          }
        } else if (engineKey === 'football_arena_ps') {
          // 2D GENVAR Super Striker Cup
          const sprint = inp.circle || inp.r1 ? 1.45 : 1;
          px = Math.max(48, Math.min(w - 48, px + moveX * 260 * sprint * dt));
          py = Math.max(48, Math.min(h - 48, py + moveY * 260 * sprint * dt));

          // Keeper patrols right goal
          keeperY += keeperDir * 155 * dt;
          if (keeperY > 280) keeperDir = -1;
          if (keeperY < 140) keeperDir = 1;

          // Kick / dribble ball
          const distBall = Math.hypot(ballX - px, ballY - py);
          if (distBall < 28) {
            const ang = Math.atan2(ballY - py, ballX - px);
            const kickPower = inp.cross || inp.r2 ? 520 : inp.square ? 360 : 210;
            ballVx = Math.cos(ang) * kickPower;
            ballVy = Math.sin(ang) * kickPower;
            if (inp.cross || inp.r2) {
              playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 320, 0.06, 'triangle');
            }
          }

          ballX += ballVx * dt;
          ballY += ballVy * dt;
          ballVx *= Math.pow(0.28, dt);
          ballVy *= Math.pow(0.28, dt);

          // Bounce off pitch boundaries
          if (ballY < 32) {
            ballY = 32;
            ballVy = Math.abs(ballVy);
          }
          if (ballY > h - 32) {
            ballY = h - 32;
            ballVy = -Math.abs(ballVy);
          }

          // Keeper block
          if (Math.hypot(ballX - 796, ballY - keeperY) < 26) {
            ballVx = -Math.abs(ballVx) - 180;
            playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 200, 0.08, 'square');
          }

          // Right goal scored!
          if (ballX > w - 34 && ballY > 140 && ballY < 280) {
            goals += 1;
            score += 250;
            ballX = w / 2;
            ballY = h / 2;
            ballVx = -40;
            ballVy = 0;
            playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 920, 0.16, 'sine');
          } else if (ballX > w - 34) {
            ballX = w - 34;
            ballVx = -Math.abs(ballVx);
          }

          // Left goal AI point
          if (ballX < 34 && ballY > 140 && ballY < 280) {
            aiGoals += 1;
            hp = Math.max(10, hp - 10);
            ballX = w / 2;
            ballY = h / 2;
            ballVx = 40;
            ballVy = 0;
          } else if (ballX < 34) {
            ballX = 34;
            ballVx = Math.abs(ballVx);
          }
        } else if (engineKey === 'dojo_fighter_ps') {
          // 2D Shadow Dojo Martial Clash
          px = Math.max(52, Math.min(w - 52, px + moveX * 260 * dt));
          py = Math.max(120, Math.min(h - 64, py + moveY * 180 * dt));

          // AI Opponent approaches
          const dx = px - enemyX;
          const dy = py - enemyY;
          const dist = Math.hypot(dx, dy);
          if (dist > 64) {
            enemyX += (dx / dist) * 105 * dt;
            enemyY += (dy / dist) * 80 * dt;
          } else if (enemyAttackCooldown <= 0) {
            enemyAttackCooldown = 1.1;
            if (!(inp.l1 || inp.l2)) {
              hp = Math.max(0, hp - 8);
              playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 140, 0.1, 'square');
            } else {
              score += 30;
              playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 480, 0.05, 'sine');
            }
          }

          const wantsStrike = inp.square || inp.cross || inp.circle || inp.triangle;
          if (wantsStrike && fireCooldown <= 0) {
            fireCooldown = 0.25;
            playerAttackTimer = 0.18;
            const dmg = inp.triangle ? 22 : inp.cross ? 14 : 10;
            if (dist < 88) {
              enemyHp -= dmg;
              score += dmg * 10;
              playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 640, 0.07, 'triangle');
              if (enemyHp <= 0) {
                score += 500;
                enemyHp = 100;
                enemyX = px < w / 2 ? w - 120 : 120;
                playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 880, 0.15, 'sine');
              }
            } else {
              playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 300, 0.04, 'sine');
            }
          }
        } else {
          // RPG Crystal Grid Chronicles
          px = Math.max(40, Math.min(w - 40, px + moveX * 220 * dt));
          py = Math.max(40, Math.min(h - 40, py + moveY * 220 * dt));
          for (let i = 0; i < crystals.length; i++) {
            const c = crystals[i];
            if (Math.hypot(c.x - px, c.y - py) < 28) {
              score += 150;
              hp = Math.min(100, hp + 10);
              c.x = 80 + Math.random() * (w - 160);
              c.y = 70 + Math.random() * (h - 140);
              playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 760, 0.09, 'sine');
            }
          }
          if (inp.cross && fireCooldown <= 0) {
            fireCooldown = 0.25;
            score += 20;
            playSynthTone(audioCtxRef, config.soundEnabled, config.volume, 520, 0.06, 'triangle');
          }
        }

        latestSnapshotRef.current = { score, hp, px: Math.round(px), py: Math.round(py) };

        if (frameTick % 8 === 0) {
          setHudStats({
            score,
            primaryMetric:
              engineKey === 'neon_drift_ps'
                ? `${Math.round(speed * 0.65)} KM/H`
                : engineKey === 'football_arena_ps'
                ? `SKOR ${goals} - ${aiGoals}`
                : engineKey === 'dojo_fighter_ps'
                ? `LAWAN ${enemyHp}%`
                : engineKey === 'rpg_quest_ps'
                ? `${crystals.length} KRISTAL`
                : `${obstacles.length} TARGET`,
            hp,
          });
          if (onScoreTick && frameTick % 48 === 0) {
            onScoreTick(score);
          }
        }
      }

      // Render Obsidian / Electric Neon Blue / White Frame
      ctx.fillStyle = '#040710';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = 'rgba(0, 112, 243, 0.22)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx <= w; gx += 42) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
        ctx.stroke();
      }
      for (let gy = 0; gy <= h; gy += 42) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
        ctx.stroke();
      }

      if (engineKey === 'neon_drift_ps') {
        const leftEdge = cameraWide ? 160 : 190;
        const rightEdge = cameraWide ? 680 : 650;
        ctx.fillStyle = '#0A1224';
        ctx.fillRect(leftEdge, 0, rightEdge - leftEdge, h);

        ctx.strokeStyle = '#00B4FF';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(leftEdge, 0);
        ctx.lineTo(leftEdge, h);
        ctx.moveTo(rightEdge, 0);
        ctx.lineTo(rightEdge, h);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let dy = -80 + trackOffset; dy < h; dy += 80) {
          ctx.fillRect(w / 2 - 4, dy, 8, 44);
        }

        for (const o of obstacles) {
          ctx.fillStyle = '#E11D48';
          ctx.fillRect(o.x - 16, o.y - 26, 32, 52);
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(o.x - 10, o.y - 12, 20, 14);
        }

        ctx.fillStyle = inp.circle ? '#00B4FF' : '#0070F3';
        ctx.fillRect(px - 18, 314, 36, 56);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(px - 12, 328, 24, 18);
      } else if (engineKey === 'football_arena_ps') {
        // Neon Football Pitch
        ctx.fillStyle = '#071F18';
        ctx.fillRect(28, 26, w - 56, h - 52);
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(28, 26, w - 56, h - 52);
        ctx.beginPath();
        ctx.moveTo(w / 2, 26);
        ctx.lineTo(w / 2, h - 26);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(w / 2, h / 2, 54, 0, Math.PI * 2);
        ctx.stroke();

        // Goals
        ctx.fillStyle = '#00B4FF';
        ctx.fillRect(16, 140, 14, 140);
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(w - 30, 140, 14, 140);

        // Keeper
        ctx.fillStyle = '#F59E0B';
        ctx.fillRect(790, keeperY - 18, 12, 36);

        // Player striker
        ctx.fillStyle = '#0070F3';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Ball
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ballX, ballY, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (engineKey === 'dojo_fighter_ps') {
        // Dojo floor
        ctx.fillStyle = '#0B1325';
        ctx.fillRect(40, h - 90, w - 80, 60);
        ctx.strokeStyle = '#00B4FF';
        ctx.lineWidth = 2;
        ctx.strokeRect(40, h - 90, w - 80, 60);

        // Player Fighter
        ctx.fillStyle = '#0070F3';
        ctx.fillRect(px - 16, py - 42, 32, 56);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(px, py - 56, 13, 0, Math.PI * 2);
        ctx.fill();

        if (playerAttackTimer > 0) {
          ctx.fillStyle = '#00B4FF';
          ctx.fillRect(enemyX >= px ? px + 16 : px - 52, py - 30, 36, 14);
        }
        if (inp.l1 || inp.l2) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py - 24, 38, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Rival Dojo Fighter
        ctx.fillStyle = '#E11D48';
        ctx.fillRect(enemyX - 16, enemyY - 42, 32, 56);
        ctx.fillStyle = '#FDE68A';
        ctx.beginPath();
        ctx.arc(enemyX, enemyY - 56, 13, 0, Math.PI * 2);
        ctx.fill();
      } else {
        if (engineKey === 'rpg_quest_ps') {
          for (const c of crystals) {
            ctx.fillStyle = '#00B4FF';
            ctx.beginPath();
            ctx.moveTo(c.x, c.y - 16);
            ctx.lineTo(c.x + 12, c.y);
            ctx.lineTo(c.x, c.y + 16);
            ctx.lineTo(c.x - 12, c.y);
            ctx.closePath();
            ctx.fill();
          }
        }

        ctx.fillStyle = '#FFFFFF';
        for (const b of bullets) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }

        for (const o of obstacles) {
          ctx.fillStyle = '#0B162D';
          ctx.strokeStyle = '#00B4FF';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }

        if (inp.square || inp.l1) {
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py, 28, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#0070F3';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      ctx.restore();
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    config.soundEnabled,
    config.videoQuality,
    config.volume,
    game.playMode,
    game.playableEngineKey,
    homeMenuOpen,
    inputRef,
    loadToken,
    loadedSaveState,
    onScoreTick,
    paused,
    restartToken,
  ]);

  const handleLocalFileInspect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
    let headerSignature = 'Standar Binary';
    let verdict =
      'File diterima untuk pemeriksaan lokal (tidak diunggah ke server).';

    try {
      const slice = await file.slice(0, 36864).arrayBuffer();
      const bytes = new Uint8Array(slice);
      const decoder = new TextDecoder('latin1');
      const headStr = decoder.decode(bytes.slice(0, 64));
      const isoStr = bytes.length > 32776 ? decoder.decode(bytes.slice(32768, 32776)) : '';
      if (headStr.includes('PBP')) {
        headerSignature = 'Sony PBP Header Terdeteksi';
        verdict =
          'Format PS1/PSP EBOOT.PBP valid. Siap dijalankan pada core DuckStation / RetroArch lokal Anda.';
      } else if (isoStr.includes('CD001')) {
        headerSignature = 'ISO-9660 CD001 Sector Terdeteksi';
        verdict = `Image disk ${game.consoleGen} valid. Siap dimuat pada core emulator legal Anda dengan BIOS dump konsol pribadi.`;
      } else if (['bin', 'cue', 'chd', 'img', 'iso'].includes(ext)) {
        headerSignature = `Container .${ext.toUpperCase()} (${sizeMb} MB)`;
        verdict =
          'Ekstensi valid. Pastikan file BIOS hasil dump konsol asli Anda siap pada aplikasi emulator yang dipilih.';
      } else {
        headerSignature = `Ekstensi .${ext.toUpperCase() || 'UNKNOWN'}`;
        verdict = 'Format ini bukan image disk PS1/PS2 standar (.bin, .cue, .iso, .chd, .pbp).';
      }
    } catch {
      verdict = 'Tidak dapat membaca header file lokal.';
    }

    setLoadedFileInfo({
      name: file.name,
      sizeMb,
      ext,
      headerSignature,
      verdict,
    });
  };

  return (
    <div
      ref={stageRef}
      className={`rounded-2xl border border-[#0070F3]/40 bg-[#050811] overflow-hidden ${
        isFullscreen ? 'fixed inset-0 z-50 rounded-none flex flex-col justify-between p-4 bg-black' : ''
      }`}
    >
      {/* Top Viewport Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-slate-800 bg-[#070B16]">
        <div className="min-w-0">
          <p className="text-[11px] font-mono-tabular text-[#00B4FF] truncate">
            {game.consoleGen} · {game.genre}
            {saveStatusText ? ` · ${saveStatusText}` : ''}
          </p>
          <h3 className="text-sm sm:text-base font-bold font-display text-white truncate">
            {game.title}
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {game.playMode === 'browser_playable' && (
            <>
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1221] px-2.5 py-1.5 text-xs font-semibold text-white hover:border-[#0070F3] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {paused ? (
                  <Play className="w-3.5 h-3.5 text-[#00B4FF]" />
                ) : (
                  <Pause className="w-3.5 h-3.5 text-[#00B4FF]" />
                )}
                {paused ? 'RESUME' : 'PAUSE'}
              </button>
              <button
                type="button"
                onClick={() => setRestartToken((t) => t + 1)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1221] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-[#0070F3] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                RESTART
              </button>
              {onSaveGame && (
                <button
                  type="button"
                  onClick={() => onSaveGame(latestSnapshotRef.current)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-600/60 bg-emerald-950/60 px-2.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-900/60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  SAVE GAME
                </button>
              )}
              {onLoadGame && (
                <button
                  type="button"
                  onClick={onLoadGame}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                    hasSavedSlot
                      ? 'border-cyan-500/60 bg-cyan-950/60 text-cyan-200 hover:bg-cyan-900/60'
                      : 'border-slate-700 bg-[#0B1221] text-slate-400 hover:text-white'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  LOAD GAME
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => onUpdateConfig({ soundEnabled: !config.soundEnabled })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1221] px-2.5 py-1.5 text-xs text-slate-200 hover:border-[#0070F3] whitespace-nowrap shrink-0 cursor-pointer"
            title="Suara"
          >
            {config.soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#00B4FF]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span className="hidden sm:inline">
              {config.soundEnabled ? `${config.volume}%` : 'SOUND OFF'}
            </span>
          </button>

          <select
            aria-label="Kualitas Tampilan"
            value={config.videoQuality}
            onChange={(e) =>
              onUpdateConfig({
                videoQuality: e.target.value as PlayStationControllerConfig['videoQuality'],
              })
            }
            className="rounded-lg border border-slate-700 bg-[#0B1221] px-2 py-1.5 text-xs text-slate-200"
          >
            <option value="low">Hemat</option>
            <option value="auto">Otomatis</option>
            <option value="high">HD</option>
            <option value="fps60">60 FPS</option>
          </select>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0070F3] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#0060D5] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">{isFullscreen ? 'EXIT FS' : 'FULLSCREEN'}</span>
          </button>

          {onExitGame && (
            <button
              type="button"
              onClick={onExitGame}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-700/60 bg-rose-950/60 px-2.5 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-900/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">EXIT GAME</span>
            </button>
          )}
        </div>
      </div>

      {/* Screen Area */}
      <div className="relative bg-[#040710] flex items-center justify-center">
        {game.playMode === 'browser_playable' ? (
          <>
            <canvas
              ref={canvasRef}
              className="w-full max-h-[460px] aspect-[2/1] object-contain block"
            />
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none text-xs font-mono-tabular">
              <div className="rounded-lg bg-black/75 border border-[#0070F3]/40 px-3 py-1.5 text-white">
                SKOR: <span className="text-[#00B4FF] font-bold">{hudStats.score}</span> ·{' '}
                {hudStats.primaryMetric}
              </div>
              <div className="rounded-lg bg-black/75 border border-slate-700 px-3 py-1.5 text-white">
                ENERGI: <span className="text-[#00B4FF] font-bold">{hudStats.hp}%</span>
              </div>
            </div>

            {(paused || homeMenuOpen) && (
              <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-6">
                <div className="max-w-md w-full rounded-2xl border border-[#0070F3]/60 bg-[#070B16] p-6 text-center space-y-4">
                  <p className="text-xs font-mono-tabular text-[#00B4FF]">
                    {homeMenuOpen ? 'MENU SISTEM HOME CONSOLE' : 'PERMAINAN DIJEDA'}
                  </p>
                  <h4 className="text-lg font-bold font-display text-white">{game.title}</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Gunakan tombol D-Pad / Analog pada Virtual Controller, Keyboard (WASD/Arrow + Z/X/C/V), atau Controller Bluetooth fisik Anda.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (homeMenuOpen) onCloseHomeMenu();
                        else onTogglePause();
                      }}
                      className="rounded-xl bg-[#0070F3] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0060D5] cursor-pointer"
                    >
                      RESUME GAME
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRestartToken((t) => t + 1);
                        if (homeMenuOpen) onCloseHomeMenu();
                        else if (paused) onTogglePause();
                      }}
                      className="rounded-xl border border-slate-700 bg-[#0B1221] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-[#0070F3] cursor-pointer"
                    >
                      RESTART
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        ) : game.playMode === 'user_rom_compatible' ? (
          <div className="w-full p-6 sm:p-8 space-y-4">
            <div className="max-w-2xl mx-auto rounded-2xl border border-[#0070F3]/40 bg-[#070B16] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#0070F3]/15 border border-[#0070F3]/40 flex items-center justify-center shrink-0">
                  <Upload className="w-5 h-5 text-[#00B4FF]" />
                </div>
                <div>
                  <h4 className="text-base font-bold font-display text-white">
                    Pemeriksa & Loader File Game {game.consoleGen} Milik Pengguna
                  </h4>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {game.compatibilityNote}
                  </p>
                </div>
              </div>

              <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-slate-700 hover:border-[#0070F3] bg-[#050811] p-6 cursor-pointer transition-colors">
                <FileCheck2 className="w-7 h-7 text-[#00B4FF]" />
                <span className="text-xs font-semibold text-white text-center">
                  Pilih File Backup {game.consoleGen} Milik Sendiri (.bin / .cue / .iso / .chd / .pbp)
                </span>
                <input
                  type="file"
                  accept=".bin,.cue,.iso,.chd,.pbp,.img"
                  onChange={handleLocalFileInspect}
                  className="hidden"
                />
              </label>

              {loadedFileInfo && (
                <div className="rounded-xl border border-[#0070F3]/40 bg-[#0B1221] p-4 space-y-1.5 text-xs">
                  <p className="font-bold text-white flex items-center gap-2">
                    <FolderOpen className="w-4 h-4 text-[#00B4FF]" />
                    {loadedFileInfo.name} · {loadedFileInfo.sizeMb} MB
                  </p>
                  <p className="font-mono-tabular text-[#00B4FF]">{loadedFileInfo.headerSignature}</p>
                  <p className="text-slate-300">{loadedFileInfo.verdict}</p>
                </div>
              )}

              {game.officialUrl && (
                <div className="flex justify-end">
                  <a
                    href={game.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0070F3] px-4 py-2 text-xs font-bold text-white hover:bg-[#0060D5]"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Buka Core Emulator Resmi ({game.consoleGen})
                  </a>
                </div>
              )}
            </div>
          </div>
        ) : game.playMode === 'upcoming_console' ? (
          <div className="w-full p-6 sm:p-8">
            <div className="max-w-2xl mx-auto rounded-2xl border border-amber-500/40 bg-[#070B16] p-6 space-y-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-6 h-6 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-mono-tabular text-amber-300">
                    {game.consoleGen} · STATUS RESMI NEXT-GEN
                  </p>
                  <h4 className="text-lg font-bold font-display text-white mt-1">
                    {game.title}
                  </h4>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    {game.compatibilityNote}
                  </p>
                </div>
              </div>
              {game.officialUrl && (
                <a
                  href={game.officialUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1221] px-4 py-2 text-xs font-semibold text-white hover:border-[#0070F3]"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#00B4FF]" />
                  Situs Resmi PlayStation
                </a>
              )}
            </div>
          </div>
        ) : (
          <div className="w-full p-6 sm:p-8">
            <div className="max-w-2xl mx-auto rounded-2xl border border-[#0070F3]/40 bg-[#070B16] p-6 space-y-4">
              <p className="text-xs font-mono-tabular text-[#00B4FF]">
                {game.consoleGen} · INTEGRASI & PELUNCURAN RESMI
              </p>
              <h4 className="text-lg font-bold font-display text-white">{game.title}</h4>
              <p className="text-xs text-slate-300 leading-relaxed">{game.compatibilityNote}</p>
              <div className="flex flex-wrap gap-3">
                {game.playMode === 'ps_remote_play' && (
                  <a
                    href="psremoteplay://"
                    className="inline-flex items-center gap-2 rounded-xl bg-[#0070F3] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#0060D5]"
                  >
                    Buka PS Remote Play (psremoteplay://)
                  </a>
                )}
                {game.officialUrl && (
                  <a
                    href={game.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0B1221] px-4 py-2.5 text-xs font-semibold text-white hover:border-[#0070F3]"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#00B4FF]" />
                    {game.playMode === 'ps_remote_play'
                      ? 'Panduan PS Remote Play Resmi Sony'
                      : game.playMode === 'desktop_emulator_bridge'
                      ? 'Buka Situs Resmi RPCS3'
                      : 'Buka Halaman Resmi Penerbit / Store'}
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
