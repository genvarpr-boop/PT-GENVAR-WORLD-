import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { db, pool } from '../db/index.ts';
import {
  gameAnalytics,
  gameAssets,
  gameCategories,
  gamePublications,
  games,
  gameVersions,
  megaModuleConfigs,
} from '../db/schema.ts';
import { ensureGamingBootstrap } from './gaming-catalog-seed.ts';

let gwBootstrapPromise: Promise<void> | null = null;

export const GAME_WORLD_26_CATEGORIES = [
  { code: 'A', slug: 'adventure', name: 'A. ADVENTURE', description: 'Petualangan dunia luas, cerita epik, dan eksplorasi karakter.' },
  { code: 'B', slug: 'action', name: 'B. ACTION', description: 'Aksi cepat, pertarungan taktis, dan misi adrenalin tinggi.' },
  { code: 'C', slug: 'racing', name: 'C. RACING', description: 'Balap sirkuit 3D, jalan raya, drift, dan kejuaraan kecepatan.' },
  { code: 'D', slug: 'football', name: 'D. FOOTBALL', description: 'Sepak bola liga, penalti, strategi tim, dan piala dunia.' },
  { code: 'E', slug: 'basketball', name: 'E. BASKETBALL', description: 'Pertandingan basket 3v3, liga profesional, dan slam dunk.' },
  { code: 'F', slug: 'sports', name: 'F. SPORTS', description: 'Beragam olahraga dunia: tenis, bulu tangkis, atletik, dan tinju.' },
  { code: 'G', slug: 'simulation', name: 'G. SIMULATION', description: 'Simulasi kehidupan, kendaraan, penerbangan, dan manajemen nyata.' },
  { code: 'H', slug: 'farming', name: 'H. FARMING', description: 'Pertanian modern, traktor, peternakan, irigasi, dan panen raya.' },
  { code: 'I', slug: 'building', name: 'I. BUILDING', description: 'Merancang struktur, arsitektur kreatif, dan membangun markas.' },
  { code: 'J', slug: 'construction', name: 'J. CONSTRUCTION', description: 'Alat berat, ekskavator, jembatan, dan proyek infrastruktur.' },
  { code: 'K', slug: 'city-building', name: 'K. CITY BUILDING', description: 'Tata kota futuristik, transportasi, energi bersih, dan warga.' },
  { code: 'L', slug: 'open-world', name: 'L. OPEN WORLD', description: 'Dunia terbuka bebas dijelajahi dengan misi dan ekosistem hidup.' },
  { code: 'M', slug: 'role-playing', name: 'M. ROLE PLAYING', description: 'RPG karakter, level skill, perlengkapan, dan alur cerita mendalam.' },
  { code: 'N', slug: 'survival', name: 'N. SURVIVAL', description: 'Bertahan hidup di alam liar, merakit alat, dan membangun perlindungan.' },
  { code: 'O', slug: 'strategy', name: 'O. STRATEGY', description: 'Strategi waktu nyata, manajemen sumber daya, dan taktik komando.' },
  { code: 'P', slug: 'puzzle', name: 'P. PUZZLE', description: 'Asah otak, logika, mekanik cerdas, dan teka-teki ruang.' },
  { code: 'Q', slug: 'education', name: 'Q. EDUCATION', description: 'Pembelajaran interaktif anak, sains, matematika, bahasa, dan sejarah.' },
  { code: 'R', slug: 'horror', name: 'R. HORROR', description: 'Misteri menegangkan, pelarian ruang gelap, dan ketegangan psikologis.' },
  { code: 'S', slug: 'arcade', name: 'S. ARCADE', description: 'Permainan cepat klasik bergaya kabinet arcade dengan skor tertinggi.' },
  { code: 'T', slug: 'classic', name: 'T. CLASSIC', description: 'Permainan legendaris abadi yang mudah dipahami semua usia.' },
  { code: 'U', slug: 'retro', name: 'U. RETRO', description: 'Nuansa pixel art 8-bit / 16-bit dengan chiptune autentik.' },
  { code: 'V', slug: 'multiplayer', name: 'V. MULTIPLAYER', description: 'Ruang bermain bersama teman secara daring real-time.' },
  { code: 'W', slug: 'battle-arena', name: 'W. BATTLE ARENA', description: 'Pertarungan arena tim kompetitif dan turnamen kejuaraan.' },
  { code: 'X', slug: 'animal-world', name: 'X. ANIMAL WORLD', description: 'Merawat satwa, safari nusantara, dan ekosistem hewan interaktif.' },
  { code: 'Y', slug: 'space-exploration', name: 'Y. SPACE EXPLORATION', description: 'Eksplorasi planet, pesawat antariksa, dan koloni orbit.' },
  { code: 'Z', slug: 'virtual-world', name: 'Z. VIRTUAL WORLD', description: 'Dunia sosial virtual, avatar 3D, dan ruang komunitas digital.' },
] as const;

export interface PlayableGameSpec {
  title: string;
  genre: string;
  themeColor?: string;
  accentColor?: string;
  playerName?: string;
  objective?: string;
  speed?: number;
  levels?: number;
  difficulty?: 'easy' | 'normal' | 'hard';
}

export function buildPlayableHtmlFromSpec(spec: PlayableGameSpec): string {
  const safeTitle = (spec.title || 'GENVAR GAME WORLD').replace(/[<>&"]/g, '');
  const safeGenre = (spec.genre || 'Racing').replace(/[<>&"]/g, '');
  const safeObjective = (spec.objective || 'Kumpulkan skor tertinggi & hindari rintangan!').replace(/[<>&"]/g, '');
  const primary = /^#[0-9a-fA-F]{6}$/.test(spec.themeColor || '') ? spec.themeColor! : '#2563EB';
  const accent = /^#[0-9a-fA-F]{6}$/.test(spec.accentColor || '') ? spec.accentColor! : '#10B981';
  const maxLevels = Math.max(1, Math.min(30, Number(spec.levels) || 5));
  const baseSpeed = Math.max(2, Math.min(10, Number(spec.speed) || 5));
  const modeType = /rac|balap|car|mobil/i.test(safeGenre)
    ? 'racing'
    : /farm|tani|kebun|animal|hewan/i.test(safeGenre)
    ? 'farming'
    : /city|build|kota|konstruk/i.test(safeGenre)
    ? 'city'
    : /space|angkas|roket/i.test(safeGenre)
    ? 'space'
    : /foot|bola|sport|basket/i.test(safeGenre)
    ? 'sports'
    : 'arcade';

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no" />
<meta http-equiv="Content-Security-Policy" content="default-src 'unsafe-inline' data: blob:; connect-src 'none';" />
<title>${safeTitle} — GENVAR GAME WORLD</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;font-family:system-ui,-apple-system,sans-serif;user-select:none}
  body{background:#061021;color:#fff;display:flex;flex-direction:column;height:100vh;overflow:hidden}
  .hud{display:flex;justify-content:space-between;align-items:center;padding:8px 14px;background:#0b1a33;border-bottom:2px solid ${primary};font-size:12px;gap:8px;flex-wrap:wrap}
  .badge{background:${primary};padding:3px 9px;border-radius:8px;font-weight:800}
  .accent{color:${accent};font-weight:800}
  canvas{flex:1;width:100%;height:100%;display:block;touch-action:none}
  .controls{display:flex;justify-content:space-between;align-items:center;padding:8px 14px;background:#081326;border-top:1px solid #1e293b;gap:8px}
  button{background:${primary};color:#fff;border:none;padding:8px 14px;border-radius:10px;font-weight:800;font-size:12px;cursor:pointer}
  button.sec{background:#1e293b}
  button.act{background:${accent};color:#052e16}
</style>
</head>
<body>
<div class="hud">
  <div><span class="badge">${safeGenre}</span> <strong>${safeTitle}</strong></div>
  <div>SKOR: <span id="score" class="accent">0</span> • LEVEL: <span id="lvl">1/${maxLevels}</span> • NYAWA: <span id="hp">3</span></div>
</div>
<canvas id="c"></canvas>
<div class="controls">
  <div style="font-size:11px;color:#cbd5e1">${safeObjective}</div>
  <div style="display:flex;gap:6px">
    <button id="leftBtn" class="sec">◀</button>
    <button id="actBtn" class="act">AKSI</button>
    <button id="rightBtn" class="sec">▶</button>
    <button id="pauseBtn" class="sec">PAUSE</button>
    <button id="resetBtn">RESTART</button>
  </div>
</div>
<script>
(function(){
  const canvas = document.getElementById('c');
  const ctx = canvas.getContext('2d');
  const mode = '${modeType}';
  let W = 800, H = 450, paused = false, score = 0, hp = 3, level = 1, tick = 0;
  let px = 0.5, py = 0.82, vx = 0;
  const items = [];
  const hazards = [];
  const buildings = [];
  let audioCtx = null;

  function playTone(freq, dur){
    try{
      if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.frequency.value = freq; o.type = 'triangle';
      g.gain.setValueAtTime(0.08, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
      o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
    }catch(e){}
  }

  function resize(){
    W = canvas.width = canvas.clientWidth || 800;
    H = canvas.height = canvas.clientHeight || 420;
  }
  window.addEventListener('resize', resize); resize();

  function spawn(){
    if(Math.random() < 0.045 + level*0.004){
      items.push({ x: 0.12 + Math.random()*0.76, y: -0.05, r: 14, kind: 'good' });
    }
    if(Math.random() < 0.03 + level*0.005){
      hazards.push({ x: 0.12 + Math.random()*0.76, y: -0.06, r: 16 });
    }
  }

  function actionBoost(){
    playTone(540, 0.12);
    if(mode === 'city' || mode === 'farming'){
      buildings.push({ x: px*W, y: py*H - 36, label: mode === 'city' ? 'GEDUNG' : 'PANEN' });
      score += 25;
    } else if(mode === 'sports'){
      items.push({ x: px, y: py - 0.08, r: 12, kind: 'ball', vy: -0.02 });
    } else {
      score += 5;
    }
  }

  const keys = {};
  window.addEventListener('keydown', e => {
    keys[e.key] = true;
    if(e.key === ' '){ actionBoost(); }
    if(e.key === 'p' || e.key === 'P'){ paused = !paused; }
  });
  window.addEventListener('keyup', e => { keys[e.key] = false; });

  canvas.addEventListener('pointerdown', e => {
    const r = canvas.getBoundingClientRect();
    const nx = (e.clientX - r.left)/r.width;
    px = Math.max(0.08, Math.min(0.92, nx));
    actionBoost();
  });
  canvas.addEventListener('pointermove', e => {
    if(e.buttons){
      const r = canvas.getBoundingClientRect();
      px = Math.max(0.08, Math.min(0.92, (e.clientX - r.left)/r.width));
    }
  });

  document.getElementById('leftBtn').onclick = () => { px = Math.max(0.08, px - 0.08); };
  document.getElementById('rightBtn').onclick = () => { px = Math.min(0.92, px + 0.08); };
  document.getElementById('actBtn').onclick = actionBoost;
  document.getElementById('pauseBtn').onclick = () => { paused = !paused; document.getElementById('pauseBtn').textContent = paused ? 'RESUME' : 'PAUSE'; };
  document.getElementById('resetBtn').onclick = () => { score = 0; hp = 3; level = 1; items.length = 0; hazards.length = 0; buildings.length = 0; paused = false; };

  window.addEventListener('message', e => {
    if(!e.data || typeof e.data !== 'object') return;
    if(e.data.type === 'GENVAR_PAUSE') paused = Boolean(e.data.paused);
    if(e.data.type === 'GENVAR_RESTART'){ score = 0; hp = 3; level = 1; items.length = 0; hazards.length = 0; paused = false; }
    if(e.data.type === 'GENVAR_LOAD' && e.data.state){
      score = Number(e.data.state.score) || 0;
      level = Number(e.data.state.level) || 1;
      hp = Number(e.data.state.hp) || 3;
    }
  });

  function reportState(){
    try{ window.parent.postMessage({ type: 'GENVAR_GAME_STATE', score, level, hp }, '*'); }catch(e){}
  }

  function loop(){
    requestAnimationFrame(loop);
    if(paused) return;
    tick++;
    if(keys['ArrowLeft'] || keys['a'] || keys['A']) vx = -0.013;
    else if(keys['ArrowRight'] || keys['d'] || keys['D']) vx = 0.013;
    else vx *= 0.8;
    px = Math.max(0.08, Math.min(0.92, px + vx));

    spawn();

    // Draw background
    ctx.fillStyle = mode === 'space' ? '#040814' : mode === 'farming' ? '#08261a' : '#061226';
    ctx.fillRect(0,0,W,H);

    // Track / Grid lines
    ctx.strokeStyle = mode === 'racing' ? 'rgba(59,130,246,0.35)' : 'rgba(16,185,129,0.22)';
    ctx.lineWidth = 2;
    const offset = (tick * ${baseSpeed}) % 60;
    for(let y = offset; y < H; y += 60){
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }
    if(mode === 'racing'){
      ctx.fillStyle = '#0f172a'; ctx.fillRect(W*0.12, 0, W*0.76, H);
      ctx.strokeStyle = '#fbbf24'; ctx.setLineDash([22,18]);
      ctx.beginPath(); ctx.moveTo(W*0.5, 0); ctx.lineTo(W*0.5, H); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Buildings for city/farming
    for(const b of buildings){
      ctx.fillStyle = '${accent}'; ctx.fillRect(b.x-16, b.y-16, 32, 32);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 9px sans-serif'; ctx.fillText(b.label, b.x-16, b.y-20);
    }

    const spd = (0.005 + ${baseSpeed}*0.0007 + level*0.0006);
    for(let i = items.length-1; i>=0; i--){
      const it = items[i];
      it.y += (it.vy || spd);
      const ix = it.x * W, iy = it.y * H;
      ctx.fillStyle = '${accent}';
      ctx.beginPath(); ctx.arc(ix, iy, it.r, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = 'bold 11px sans-serif'; ctx.fillText('+10', ix-10, iy+4);
      if(Math.hypot(ix - px*W, iy - py*H) < 30){
        score += 10; playTone(760, 0.09); items.splice(i,1);
        level = Math.min(${maxLevels}, 1 + Math.floor(score / 100));
        reportState();
        continue;
      }
      if(it.y > 1.1 || it.y < -0.2) items.splice(i,1);
    }

    for(let i = hazards.length-1; i>=0; i--){
      const hz = hazards[i];
      hz.y += spd * 1.15;
      const hx = hz.x * W, hy = hz.y * H;
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(hx-14, hy-14, 28, 28);
      if(Math.hypot(hx - px*W, hy - py*H) < 28){
        hp--; playTone(180, 0.25); hazards.splice(i,1);
        if(hp <= 0){ hp = 3; score = Math.max(0, score - 40); }
        reportState();
        continue;
      }
      if(hz.y > 1.1) hazards.splice(i,1);
    }

    // Player Avatar / Vehicle
    const cx = px * W, cy = py * H;
    ctx.fillStyle = '${primary}';
    ctx.fillRect(cx - 20, cy - 16, 40, 32);
    ctx.fillStyle = '${accent}';
    ctx.fillRect(cx - 12, cy - 22, 24, 8);

    document.getElementById('score').textContent = String(score);
    document.getElementById('lvl').textContent = level + '/${maxLevels}';
    document.getElementById('hp').textContent = String(hp);
    if(tick % 120 === 0) reportState();
  }
  loop();
})();
</script>
</body>
</html>`;
}

export const GENVAR_ORIGINAL_10_GAMES = [
  {
    slug: 'genvar-racing-world',
    gameIdCode: 'GVO-001',
    title: 'GENVAR RACING WORLD',
    genreCode: 'C',
    categorySlug: 'racing',
    developer: 'PT GENVAR WORLD — Official Studio',
    description:
      'Game balap resmi pertama PT GENVAR WORLD dengan 20 lintasan futuristik, mode turbo, skor real-time, kontrol sentuh & keyboard, dan penyimpanan progres akun.',
    levels: 20,
    speed: 7,
    themeColor: '#2563EB',
    accentColor: '#10B981',
    objective: 'Pecahkan rekor lap & kumpulkan booster di 20 lintasan GENVAR Racing!',
    gameMode: 'Single & Championship',
    isFeatured: true,
    isTrending: true,
    isEditorsChoice: true,
  },
  {
    slug: 'genvar-farming-world',
    gameIdCode: 'GVO-002',
    title: 'GENVAR FARMING WORLD',
    genreCode: 'H',
    categorySlug: 'farming',
    developer: 'PT GENVAR WORLD — Agritech Game Studio',
    description: 'Simulasi pertanian dunia terbuka dengan traktor, sawah, perkebunan Nusantara, dan panen otomatis.',
    levels: 12,
    speed: 4,
    themeColor: '#059669',
    accentColor: '#FBBF24',
    objective: 'Tanam benih, rawat lahan sawah, dan panen komoditas unggulan!',
    gameMode: 'Single Player',
    isFeatured: true,
  },
  {
    slug: 'genvar-animal-world',
    gameIdCode: 'GVO-003',
    title: 'GENVAR ANIMAL WORLD',
    genreCode: 'X',
    categorySlug: 'animal-world',
    developer: 'PT GENVAR WORLD — Nature Lab',
    description: 'Eksplorasi habitat satwa dunia & Nusantara dengan sistem perawatan dan edukasi konservasi.',
    levels: 10,
    speed: 4,
    themeColor: '#10B981',
    accentColor: '#38BDF8',
    objective: 'Lindungi satwa langka dan jaga keseimbangan ekosistem!',
    gameMode: 'Single Player',
  },
  {
    slug: 'genvar-city-builder',
    gameIdCode: 'GVO-004',
    title: 'GENVAR CITY BUILDER',
    genreCode: 'K',
    categorySlug: 'city-building',
    developer: 'PT GENVAR WORLD — Urban Systems',
    description: 'Bangun kota pintar modern bebas emisi, jaringan transportasi, pembangkit surya, dan kawasan hijau.',
    levels: 15,
    speed: 3,
    themeColor: '#0284C7',
    accentColor: '#10B981',
    objective: 'Tekan AKSI untuk mendirikan zona gedung kota pintar & raih skor warga!',
    gameMode: 'Single Player',
    isTrending: true,
  },
  {
    slug: 'genvar-open-world',
    gameIdCode: 'GVO-005',
    title: 'GENVAR OPEN WORLD',
    genreCode: 'L',
    categorySlug: 'open-world',
    developer: 'PT GENVAR WORLD — Frontier Studio',
    description: 'Petualangan dunia terbuka multi-zona dengan misi penjelajahan dan kendaraan masa depan.',
    levels: 15,
    speed: 5,
    themeColor: '#1D4ED8',
    accentColor: '#34D399',
    objective: 'Jelajahi sektor dunia terbuka dan selesaikan misi utama!',
    gameMode: 'Single & Co-op',
  },
  {
    slug: 'genvar-football',
    gameIdCode: 'GVO-006',
    title: 'GENVAR FOOTBALL',
    genreCode: 'D',
    categorySlug: 'football',
    developer: 'PT GENVAR WORLD — Sports Division',
    description: 'Pertandingan sepak bola kompetitif dengan sistem tendangan penalti, umpan cepat, dan turnamen piala.',
    levels: 10,
    speed: 6,
    themeColor: '#16A34A',
    accentColor: '#FACC15',
    objective: 'Tekan AKSI untuk menembak bola & cetak gol ke gawang lawan!',
    gameMode: 'Single & Tournament',
    isNewRelease: true,
  },
  {
    slug: 'genvar-adventure',
    gameIdCode: 'GVO-007',
    title: 'GENVAR ADVENTURE',
    genreCode: 'A',
    categorySlug: 'adventure',
    developer: 'PT GENVAR WORLD — Story Studio',
    description: 'Petualangan karakter utama menembus portal waktu Nusantara dan mengumpulkan artefak bersejarah.',
    levels: 12,
    speed: 5,
    themeColor: '#2563EB',
    accentColor: '#A855F7',
    objective: 'Kumpulkan relik kuno & hindari jebakan ruang!',
    gameMode: 'Story Mode',
  },
  {
    slug: 'genvar-space-explorer',
    gameIdCode: 'GVO-008',
    title: 'GENVAR SPACE EXPLORER',
    genreCode: 'Y',
    categorySlug: 'space-exploration',
    developer: 'PT GENVAR WORLD — Aerospace Interactive',
    description: 'Kemudikan pesawat antariksa menjelajahi sabuk asteroid, stasiun orbit, dan planet baru.',
    levels: 18,
    speed: 6,
    themeColor: '#1E3A8A',
    accentColor: '#38BDF8',
    objective: 'Hindari hujan meteor & kumpulkan sel energi bintang!',
    gameMode: 'Single Player',
    isEditorsChoice: true,
  },
  {
    slug: 'genvar-survival',
    gameIdCode: 'GVO-009',
    title: 'GENVAR SURVIVAL',
    genreCode: 'N',
    categorySlug: 'survival',
    developer: 'PT GENVAR WORLD — Survival Lab',
    description: 'Bertahan di pulau terpencil, kumpulkan sumber daya alam, dan bangun perisai energi.',
    levels: 12,
    speed: 5,
    themeColor: '#0F766E',
    accentColor: '#F59E0B',
    objective: 'Kumpulkan suplai bertahan hidup & hindari badai bahaya!',
    gameMode: 'Single & Survival',
  },
  {
    slug: 'genvar-life-simulator',
    gameIdCode: 'GVO-010',
    title: 'GENVAR LIFE SIMULATOR',
    genreCode: 'G',
    categorySlug: 'simulation',
    developer: 'PT GENVAR WORLD — Life Tech',
    description: 'Simulasi karier, rumah masa depan, teknologi ramah lingkungan, dan komunitas kreator.',
    levels: 10,
    speed: 4,
    themeColor: '#0284C7',
    accentColor: '#10B981',
    objective: 'Kumpulkan pencapaian karier & kelola energi kehidupan digital!',
    gameMode: 'Single Player',
    isNewRelease: true,
  },
];

export const GAME_WORLD_SEED_ASSETS = [
  {
    title: 'Template: Racing Circuit 3D Starter',
    assetType: 'Template',
    category: 'Game Templates',
    description: 'Template game balap mobil 20 lintasan lengkap dengan HUD skor, level & kontrol sentuh.',
    priceIdr: 0,
    isFree: true,
    dataPayloadJson: { genre: 'Racing', levels: 20, speed: 7, themeColor: '#2563EB', accentColor: '#10B981' },
  },
  {
    title: 'Template: Open Farming Nusantara',
    assetType: 'Template',
    category: 'Game Templates',
    description: 'Template pertanian terbuka lengkap dengan panen, lahan sawah, dan sistem skor.',
    priceIdr: 0,
    isFree: true,
    dataPayloadJson: { genre: 'Farming', levels: 12, speed: 4, themeColor: '#059669', accentColor: '#FBBF24' },
  },
  {
    title: 'Pack Karakter: Cyber Hero & Robot GENVA',
    assetType: 'Character Pack',
    category: 'Character Packs',
    description: 'Set sprite & profil karakter futuristik biru-hijau PT GENVAR WORLD siap pakai.',
    priceIdr: 49000,
    isFree: false,
    dataPayloadJson: { characters: ['GENVA-01', 'NARA-02', 'Racer-X'] },
  },
  {
    title: 'Pack Peta: Futuristic Mega City Terrain',
    assetType: 'Map Pack',
    category: 'Map Packs',
    description: 'Paket layout peta kota modern dengan grid jalan tol, pelabuhan, dan menara energi.',
    priceIdr: 79000,
    isFree: false,
    dataPayloadJson: { gridWidth: 64, gridHeight: 64, biome: 'SmartCity' },
  },
  {
    title: 'Pack Audio: Arcade Synth & Engine FX',
    assetType: 'Sound Pack',
    category: 'Sound Packs',
    description: 'Koleksi preset frekuensi Web Audio untuk deru mesin, koin, alarm, dan kemenangan.',
    priceIdr: 29000,
    isFree: false,
    dataPayloadJson: { presets: ['turbo_boost', 'coin_chime', 'level_clear', 'collision'] },
  },
  {
    title: 'Template: Space Explorer Orbit Mission',
    assetType: 'Template',
    category: 'Game Templates',
    description: 'Template eksplorasi luar angkasa dengan sabuk asteroid dan pengumpul energi bintang.',
    priceIdr: 0,
    isFree: true,
    dataPayloadJson: { genre: 'Space Exploration', levels: 15, speed: 6, themeColor: '#1E3A8A', accentColor: '#38BDF8' },
  },
];

const ALLOWED_EXTS = new Set([
  '.html', '.htm', '.css', '.js', '.json', '.glb', '.gltf',
  '.png', '.jpg', '.jpeg', '.svg', '.mp3', '.wav', '.ogg', '.txt', '.md',
]);

const BLOCKED_EXTS = new Set([
  '.exe', '.bat', '.cmd', '.sh', '.msi', '.dll', '.so', '.vbs', '.ps1', '.php', '.py',
]);

const DANGEROUS_PATTERNS: Array<{ re: RegExp; note: string }> = [
  { re: /document\.cookie/i, note: 'Akses document.cookie terdeteksi dan diblokir di sandbox.' },
  { re: /window\.parent\.|top\.location/i, note: 'Upaya akses window.parent/top.location terdeteksi.' },
  { re: /\/api\/admin|\/api\/auth/i, note: 'Panggilan ke endpoint internal sistem terdeteksi.' },
  { re: /localStorage|sessionStorage/i, note: 'Akses storage lokal terisolasi (sandbox tanpa allow-same-origin).' },
];

export async function inspectAndSandboxUploadedGame(
  buffer: Buffer,
  originalFilename: string
): Promise<{
  ok: boolean;
  importType: string;
  filesSummary: Array<{ path: string; size: number; type: string }>;
  manifestJson: Record<string, unknown>;
  securityScanStatus: 'passed' | 'warning' | 'blocked';
  securityScanNotes: string;
  sandboxHtml: string;
  errorReason?: string;
}> {
  if (buffer.length > 15 * 1024 * 1024) {
    return {
      ok: false,
      importType: 'rejected',
      filesSummary: [],
      manifestJson: {},
      securityScanStatus: 'blocked',
      securityScanNotes: 'Ukuran file melebihi batas maksimum 15 MB.',
      sandboxHtml: '',
      errorReason: 'Ukuran file melebihi batas maksimum 15 MB.',
    };
  }

  const lowerName = originalFilename.toLowerCase();
  const warnings: string[] = [];

  if (lowerName.endsWith('.zip')) {
    try {
      const zip = await JSZip.loadAsync(buffer);
      const filesSummary: Array<{ path: string; size: number; type: string }> = [];
      let indexHtml = '';
      let inlineCss = '';
      let inlineJs = '';
      let manifestJson: Record<string, unknown> = {};

      for (const [entryPath, zipObj] of Object.entries(zip.files)) {
        const rawEntryName =
          (zipObj as unknown as { unsafeOriginalName?: string }).unsafeOriginalName || entryPath;
        if (
          rawEntryName.includes('..') ||
          rawEntryName.startsWith('/') ||
          rawEntryName.startsWith('\\') ||
          entryPath.includes('..') ||
          path.isAbsolute(entryPath)
        ) {
          return {
            ok: false,
            importType: 'zip_html5',
            filesSummary: [],
            manifestJson: {},
            securityScanStatus: 'blocked',
            securityScanNotes: `Path traversal terdeteksi pada arsip ZIP (${rawEntryName}).`,
            sandboxHtml: '',
            errorReason: 'Arsip ZIP mengandung jalur direktori tidak aman.',
          };
        }
        if (zipObj.dir) continue;
        const ext = path.extname(entryPath).toLowerCase();
        if (BLOCKED_EXTS.has(ext)) {
          return {
            ok: false,
            importType: 'zip_html5',
            filesSummary: [],
            manifestJson: {},
            securityScanStatus: 'blocked',
            securityScanNotes: `Ekstensi executable berbahaya (${ext}) ditolak oleh pemindai keamanan.`,
            sandboxHtml: '',
            errorReason: `File berbahaya (${ext}) tidak diizinkan.`,
          };
        }
        if (ext && !ALLOWED_EXTS.has(ext)) {
          warnings.push(`Ekstensi ${ext} (${entryPath}) diabaikan dari runtime web.`);
        }

        const contentBuf = await zipObj.async('nodebuffer');
        filesSummary.push({
          path: entryPath,
          size: contentBuf.length,
          type: ext || 'unknown',
        });

        if (entryPath.toLowerCase().endsWith('manifest.json') || entryPath.toLowerCase() === 'package.json') {
          try {
            manifestJson = JSON.parse(contentBuf.toString('utf8')) as Record<string, unknown>;
          } catch {
            warnings.push(`Gagal mem-parse JSON pada ${entryPath}.`);
          }
        }
        if (/index\.html?$/i.test(entryPath) && !indexHtml) {
          indexHtml = contentBuf.toString('utf8');
        } else if (ext === '.css' && inlineCss.length < 250_000) {
          inlineCss += `\n/* ${entryPath} */\n${contentBuf.toString('utf8')}`;
        } else if (ext === '.js' && inlineJs.length < 500_000) {
          inlineJs += `\n/* ${entryPath} */\n${contentBuf.toString('utf8')}`;
        }
      }

      const combinedCheck = `${indexHtml}\n${inlineJs}`;
      for (const pat of DANGEROUS_PATTERNS) {
        if (pat.re.test(combinedCheck)) {
          warnings.push(pat.note);
        }
      }

      const sandboxHtml = indexHtml
        ? `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'none';"><style>${inlineCss}</style></head><body>${indexHtml}<script>${inlineJs}</script></body></html>`
        : buildPlayableHtmlFromSpec({
            title: String(manifestJson.name || originalFilename.replace(/\.zip$/i, '')),
            genre: 'Imported Project',
            objective: 'Pratinjau arsip proyek (index.html tidak ditemukan, dimuat pada wrapper aman).',
          });

      return {
        ok: true,
        importType: 'zip_html5',
        filesSummary: filesSummary.slice(0, 120),
        manifestJson,
        securityScanStatus: warnings.length ? 'warning' : 'passed',
        securityScanNotes: warnings.length
          ? warnings.join(' ')
          : 'Arsip ZIP lolos pemindaian ekstensi, path safety & CSP sandbox.',
        sandboxHtml,
      };
    } catch {
      return {
        ok: false,
        importType: 'zip_html5',
        filesSummary: [],
        manifestJson: {},
        securityScanStatus: 'blocked',
        securityScanNotes: 'File ZIP rusak atau tidak dapat diekstrak.',
        sandboxHtml: '',
        errorReason: 'File ZIP rusak atau format tidak valid.',
      };
    }
  }

  // Single HTML / JS / JSON / Asset check
  const ext = path.extname(lowerName);
  if (BLOCKED_EXTS.has(ext)) {
    return {
      ok: false,
      importType: 'rejected',
      filesSummary: [],
      manifestJson: {},
      securityScanStatus: 'blocked',
      securityScanNotes: `File executable (${ext}) diblokir.`,
      sandboxHtml: '',
      errorReason: `File ${ext} ditolak demi keamanan sistem.`,
    };
  }

  const text = buffer.toString('utf8');
  for (const pat of DANGEROUS_PATTERNS) {
    if (pat.re.test(text)) warnings.push(pat.note);
  }

  let sandboxHtml = '';
  if (ext === '.html' || ext === '.htm') {
    sandboxHtml = `<meta http-equiv="Content-Security-Policy" content="default-src 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'none';">\n${text}`;
  } else if (ext === '.js') {
    sandboxHtml = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta http-equiv="Content-Security-Policy" content="default-src 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'none';"></head><body style="margin:0;background:#061021;color:#fff"><canvas id="c" width="800" height="450" style="width:100%;height:100vh"></canvas><script>${text}</script></body></html>`;
  } else {
    sandboxHtml = buildPlayableHtmlFromSpec({
      title: originalFilename,
      genre: 'Imported Asset / Project',
      objective: `Aset/Manifest ${originalFilename} tervalidasi di GENVAR Import Center.`,
    });
  }

  return {
    ok: true,
    importType: ext === '.html' || ext === '.htm' ? 'html5_single' : ext === '.js' ? 'js_module' : 'asset_or_manifest',
    filesSummary: [{ path: originalFilename, size: buffer.length, type: ext || 'file' }],
    manifestJson: ext === '.json' ? (() => { try { return JSON.parse(text); } catch { return {}; } })() : {},
    securityScanStatus: warnings.length ? 'warning' : 'passed',
    securityScanNotes: warnings.length
      ? warnings.join(' ')
      : 'Berkas lolos pemindaian keamanan & terisolasi dalam sandbox.',
    sandboxHtml,
  };
}

export async function ensureGameWorldBootstrap(): Promise<void> {
  if (gwBootstrapPromise) return gwBootstrapPromise;
  gwBootstrapPromise = (async () => {
    try {
      await ensureGamingBootstrap();

      const regRes = await pool.query<{ tbl: string | null }>(
        `SELECT to_regclass('public.game_projects')::text AS tbl`
      );
      if (!regRes.rows[0]?.tbl) {
        const sqlPath = path.resolve(
          process.cwd(),
          'supabase/migrations/20261126_020_genvar_game_world.sql'
        );
        if (fs.existsSync(sqlPath)) {
          const ddl = fs.readFileSync(sqlPath, 'utf8');
          const adminUser = process.env.SQL_ADMIN_USER;
          const adminPassword = process.env.SQL_ADMIN_PASSWORD;
          const sqlHost = process.env.SQL_HOST;
          const sqlDbName = process.env.SQL_DB_NAME;
          if (adminUser && adminPassword && sqlHost && sqlDbName) {
            const isUnixSocket = sqlHost.trim().startsWith('/');
            const sslEnabled =
              !isUnixSocket &&
              (/supabase\.(co|com)/i.test(sqlHost) || process.env.SQL_SSL === 'true');
            const adminPool = new Pool({
              host: sqlHost,
              port: Number(process.env.SQL_PORT) || 5432,
              user: adminUser,
              password: adminPassword,
              database: sqlDbName,
              ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
              max: 2,
              connectionTimeoutMillis: 15000,
            });
            try {
              await adminPool.query(ddl);
            } finally {
              await adminPool.end().catch(() => {});
            }
          } else {
            await pool.query(ddl);
          }
        }
      }

      // 1. Seed all 26 A-Z categories idempotently
      let sortIdx = 1;
      for (const cat of GAME_WORLD_26_CATEGORIES) {
        await db
          .insert(gameCategories)
          .values({
            slug: cat.slug,
            name: cat.name,
            description: cat.description,
            sortOrder: sortIdx++,
          })
          .onConflictDoNothing({ target: gameCategories.slug });
      }

      // 2. Seed GENVAR Original 10 Games (starting with GENVAR RACING WORLD)
      for (let i = 0; i < GENVAR_ORIGINAL_10_GAMES.length; i++) {
        const g = GENVAR_ORIGINAL_10_GAMES[i];
        const htmlBundle = buildPlayableHtmlFromSpec({
          title: g.title,
          genre: g.categorySlug,
          themeColor: g.themeColor,
          accentColor: g.accentColor,
          objective: g.objective,
          levels: g.levels,
          speed: g.speed,
        });

        await db
          .insert(games)
          .values({
            slug: g.slug,
            gameIdCode: g.gameIdCode,
            title: g.title,
            logoUrl: '',
            coverUrl: '',
            description: g.description,
            categorySlug: g.categorySlug,
            consoleGen: 'Browser',
            releaseYear: '2026',
            developer: g.developer,
            platformList: 'Web, Android, iOS, Desktop',
            allowedFileFormats: 'HTML5 / WebGL / GENVAR Studio',
            officialUrl: `/games/${g.slug}`,
            emulatorType: 'genvar_html5_sandbox',
            defaultGameCode: g.gameIdCode,
            playableEngineKey: g.slug,
            compatibilityStatus: 'playable_browser',
            compatibilityNote: 'Langsung dapat dimainkan di Android, iPhone, Tablet, Laptop & PC.',
            supportsMultiplayer: true,
            isPublished: true,
            isFeatured: Boolean(g.isFeatured),
            sortOrder: i + 1,
            createdByEmail: 'genvarpr@gmail.com',
            genreCode: g.genreCode,
            priceIdr: 0,
            isFree: true,
            isGenvarOriginal: true,
            isCreatorGame: false,
            fileSizeMb: 2.8,
            language: 'Indonesia / English',
            gameMode: g.gameMode,
            ratingAvg: 4.9,
            ratingCount: 12,
            status: 'PUBLISHED',
            htmlBundle,
            isEditorsChoice: Boolean(g.isEditorsChoice),
            isTrending: Boolean(g.isTrending),
            isNewRelease: Boolean(g.isNewRelease),
          })
          .onConflictDoNothing({ target: games.slug });

        const foundGame = await db
          .select({ id: games.id, slug: games.slug })
          .from(games)
          .where(eq(games.slug, g.slug))
          .limit(1);

        if (foundGame.length) {
          await db
            .insert(gamePublications)
            .values({
              gameId: foundGame[0].id,
              permanentSlug: g.slug,
              status: 'PUBLISHED',
              copyrightDeclared: true,
              privacyPolicyText: 'Resmi PT GENVAR WORLD — data skor disimpan aman.',
              reviewNotes: 'GENVAR Original Resmi Terverifikasi.',
              reviewedByEmail: 'genvarpr@gmail.com',
              publishedAt: new Date(),
            })
            .onConflictDoNothing({ target: gamePublications.permanentSlug });

          await db
            .insert(gameAnalytics)
            .values({
              gameId: foundGame[0].id,
              playsCount: 1,
              uniquePlayersCount: 1,
            })
            .onConflictDoNothing({ target: gameAnalytics.gameId });

          const verExist = await db
            .select({ id: gameVersions.id })
            .from(gameVersions)
            .where(eq(gameVersions.gameId, foundGame[0].id))
            .limit(1);
          if (!verExist.length) {
            await db.insert(gameVersions).values({
              gameId: foundGame[0].id,
              versionLabel: '1.0.0',
              changelog: 'Rilis resmi perdana di GENVAR GAME WORLD.',
              fileSizeMb: 2.8,
              htmlBundle,
              isLatest: true,
              createdByEmail: 'genvarpr@gmail.com',
            });
          }
        }
      }

      // 3. Seed Marketplace Asset Packs & Templates idempotently
      const existingAssets = await db.select({ id: gameAssets.id }).from(gameAssets).limit(1);
      if (!existingAssets.length) {
        for (const a of GAME_WORLD_SEED_ASSETS) {
          await db.insert(gameAssets).values({
            title: a.title,
            assetType: a.assetType,
            category: a.category,
            description: a.description,
            priceIdr: a.priceIdr,
            isFree: a.isFree,
            isPublished: true,
            dataPayloadJson: a.dataPayloadJson,
          });
        }
      }

      // 4. Register/Update Module 72 GENVAR GAME WORLD in mega_module_configs
      await db
        .insert(megaModuleConfigs)
        .values({
          slug: 'genvar_gaming',
          name: 'GENVAR GAME WORLD',
          tagline: 'CREATE YOUR GAME. PLAY YOUR WORLD. SHARE YOUR UNIVERSE.',
          description:
            'Global Gaming & Game Creation Universe — 26 Kategori A–Z, AI Game Generator, Manual Game Studio 2D/3D, Import ZIP/HTML5 Sandbox, Marketplace, Creator Monetization & Live Multiplayer.',
          categoryGroup: 'Hiburan & Gaming',
          iconKey: 'gamepad',
          primaryColor: '#2563EB',
          accentColor: '#10B981',
          sortOrder: 72,
          isEnabled: true,
          isCorePermanent: true,
          subcategoriesJson: [
            '26 Game Categories A-Z',
            'GENVAR AI Game Generator',
            'Manual 2D/3D Game Studio',
            'HTML5/ZIP Import Sandbox',
            'Game Marketplace & Creator Center',
          ],
        })
        .onConflictDoNothing({ target: megaModuleConfigs.slug });
    } catch (err) {
      console.error('[GAME_WORLD] Bootstrap error:', err);
    }
  })();
  return gwBootstrapPromise;
}
