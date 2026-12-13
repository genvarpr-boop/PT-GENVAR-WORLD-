import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Building,
  Compass,
  MessageSquare,
  Orbit,
  Pause,
  Play,
  Plus,
  Send,
  User,
} from 'lucide-react';
import type { MegaSpaceSceneItem } from '../../types/ecosystem.ts';
import { megaApiFetch } from './mega-types.ts';
import { useAuth } from '../../context/AuthContext.tsx';

interface PlanetSpec {
  id: string;
  name: string;
  color: string;
  radius: number;
  orbitRadius: number;
  speed: number;
  period: string;
  fact: string;
  hasRings?: boolean;
  hasMoon?: boolean;
}

const SOLAR_PLANETS: PlanetSpec[] = [
  { id: 'mercury', name: 'Merkurius', color: '#94A3B8', radius: 0.38, orbitRadius: 4.5, speed: 1.55, period: '88 hari', fact: 'Planet terkecil dan terdekat dengan Matahari dengan suhu ekstrem siang-malam.' },
  { id: 'venus', name: 'Venus', color: '#FBBF24', radius: 0.62, orbitRadius: 6.4, speed: 1.15, period: '225 hari', fact: 'Memiliki atmosfer CO2 tebal dengan rotasi berlawanan arah (retrograde).' },
  { id: 'earth', name: 'Bumi + Bulan', color: '#2563EB', radius: 0.68, orbitRadius: 8.8, speed: 0.92, period: '365,25 hari', fact: 'Satu-satunya planet dengan air cair di permukaan dan Bulan sebagai satelit alami.', hasMoon: true },
  { id: 'mars', name: 'Mars', color: '#EF4444', radius: 0.5, orbitRadius: 11.2, speed: 0.72, period: '687 hari', fact: 'Planet Merah yang memiliki gunung berapi tertinggi di Tata Surya (Olympus Mons).' },
  { id: 'jupiter', name: 'Jupiter', color: '#F59E0B', radius: 1.45, orbitRadius: 15.0, speed: 0.45, period: '11,86 tahun', fact: 'Planet terbesar di Tata Surya dengan badai raksasa Great Red Spot.' },
  { id: 'saturn', name: 'Saturnus', color: '#FDE68A', radius: 1.2, orbitRadius: 19.5, speed: 0.34, period: '29,4 tahun', fact: 'Dikenal dengan sistem cincin es & debu kosmik paling menonjol.', hasRings: true },
  { id: 'uranus', name: 'Uranus', color: '#38BDF8', radius: 0.9, orbitRadius: 23.8, speed: 0.24, period: '84 tahun', fact: 'Raksasa es berwarna biru sian dengan kemiringan sumbu rotasi 98 derajat.' },
  { id: 'neptune', name: 'Neptunus', color: '#3B82F6', radius: 0.88, orbitRadius: 27.8, speed: 0.18, period: '164,8 tahun', fact: 'Planet terjauh dengan angin supersonik terkuat di Tata Surya.' },
];

export const GenvarSpace3D: React.FC = () => {
  const { firebaseUser, dbUser, isAdmin, isOwner } = useAuth();
  const [spaceMode, setSpaceMode] = useState<'solar' | 'plaza'>('solar');

  // Solar System State
  const solarMountRef = useRef<HTMLDivElement | null>(null);
  const [selectedPlanetId, setSelectedPlanetId] = useState<string>('earth');
  const [solarPaused, setSolarPaused] = useState(false);
  const [solarSpeed, setSolarSpeed] = useState(1);
  const solarControlRef = useRef({ paused: false, speed: 1, selectedPlanetId: 'earth' });

  // Virtual Plaza State
  const mountRef = useRef<HTMLDivElement | null>(null);
  const avatarPosRef = useRef({ x: 0, z: 5 });
  const avatarMeshRef = useRef<THREE.Group | null>(null);
  const buildingsRef = useRef<MegaSpaceSceneItem[]>([]);

  const [scenes, setScenes] = useState<MegaSpaceSceneItem[]>([]);
  const [activeRoom, setActiveRoom] = useState('plaza_utama');
  const [avatarColor, setAvatarColor] = useState('#2563EB');
  const [avatarName, setAvatarName] = useState(dbUser?.displayName || 'Warga GENVAR');
  const [chatInput, setChatInput] = useState('');
  const [newBuildingName, setNewBuildingName] = useState('');
  const [newBuildingColor, setNewBuildingColor] = useState('#059669');
  const [webglFallback, setWebglFallback] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    solarControlRef.current = { paused: solarPaused, speed: solarSpeed, selectedPlanetId };
  }, [solarPaused, solarSpeed, selectedPlanetId]);

  const loadSpace = async () => {
    try {
      const data = await megaApiFetch<{ scenes: MegaSpaceSceneItem[] }>('/api/mega/space');
      setScenes(data.scenes || []);
      buildingsRef.current = (data.scenes || []).filter((s) => s.sceneKind === 'building');
    } catch {
      // Ignore transient
    }
  };

  useEffect(() => {
    loadSpace();
  }, []);

  useEffect(() => {
    if (dbUser?.displayName) setAvatarName(dbUser.displayName);
  }, [dbUser?.displayName]);

  const buildings = scenes.filter((s) => s.sceneKind === 'building');
  const avatars = scenes.filter((s) => s.sceneKind === 'avatar');
  const chats = scenes.filter((s) => s.sceneKind === 'chat');

  // Effect A: Interactive 3D Solar System Scene (Sun + 8 Planets + Moon + Saturn Rings)
  useEffect(() => {
    if (spaceMode !== 'solar') return;
    const container = solarMountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFallback(true);
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererInfo = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(rendererInfo);

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.setSize(width, height);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#030816');
    scene.fog = new THREE.Fog('#030816', 50, 140);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 250);
    camera.position.set(0, 24, 38);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.minDistance = 8;
    controls.maxDistance = 85;

    const hemi = new THREE.HemisphereLight('#93C5FD', '#020617', 0.45);
    scene.add(hemi);
    const sunPointLight = new THREE.PointLight('#FEF08A', 2.6, 120, 0.4);
    scene.add(sunPointLight);

    const disposables: Array<{ dispose: () => void }> = [];

    // Instanced Starfield
    const starGeo = new THREE.SphereGeometry(0.12, 6, 6);
    const starMat = new THREE.MeshBasicMaterial({ color: '#E2E8F0' });
    const stars = new THREE.InstancedMesh(starGeo, starMat, 180);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 180; i++) {
      const r = 45 + (i % 40);
      const theta = i * 2.39996;
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 180);
      dummy.position.set(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
      dummy.updateMatrix();
      stars.setMatrixAt(i, dummy.matrix);
    }
    stars.computeBoundingSphere();
    scene.add(stars);
    disposables.push(starGeo, starMat);

    // Sun
    const sunGeo = new THREE.SphereGeometry(2.5, 32, 32);
    const sunMat = new THREE.MeshStandardMaterial({
      color: '#FBBF24',
      emissive: '#F59E0B',
      emissiveIntensity: 1.5,
      roughness: 0.3,
    });
    const sunMesh = new THREE.Mesh(sunGeo, sunMat);
    scene.add(sunMesh);
    disposables.push(sunGeo, sunMat);

    // Planets + Orbit Rings
    const planetObjects: Array<{
      spec: PlanetSpec;
      pivot: THREE.Group;
      mesh: THREE.Mesh;
      moonPivot?: THREE.Group;
    }> = [];

    SOLAR_PLANETS.forEach((p, idx) => {
      const ringGeo = new THREE.RingGeometry(p.orbitRadius - 0.04, p.orbitRadius + 0.04, 72);
      const ringMat = new THREE.MeshBasicMaterial({
        color: '#1E3A8A',
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
      });
      const orbitRing = new THREE.Mesh(ringGeo, ringMat);
      orbitRing.rotation.x = -Math.PI / 2;
      scene.add(orbitRing);
      disposables.push(ringGeo, ringMat);

      const pivot = new THREE.Group();
      pivot.rotation.y = idx * 0.95;
      scene.add(pivot);

      const pGeo = new THREE.SphereGeometry(p.radius, 24, 24);
      const pMat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.55,
        metalness: 0.15,
      });
      const mesh = new THREE.Mesh(pGeo, pMat);
      mesh.position.set(p.orbitRadius, 0, 0);
      pivot.add(mesh);
      disposables.push(pGeo, pMat);

      let moonPivot: THREE.Group | undefined;
      if (p.hasMoon) {
        moonPivot = new THREE.Group();
        moonPivot.position.set(p.orbitRadius, 0, 0);
        const moonGeo = new THREE.SphereGeometry(0.18, 12, 12);
        const moonMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.85 });
        const moonMesh = new THREE.Mesh(moonGeo, moonMat);
        moonMesh.position.set(1.3, 0.1, 0);
        moonPivot.add(moonMesh);
        pivot.add(moonPivot);
        disposables.push(moonGeo, moonMat);
      }

      if (p.hasRings) {
        const satRingGeo = new THREE.RingGeometry(p.radius * 1.35, p.radius * 2.25, 48);
        const satRingMat = new THREE.MeshStandardMaterial({
          color: '#FDE68A',
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.8,
          roughness: 0.6,
        });
        const satRing = new THREE.Mesh(satRingGeo, satRingMat);
        satRing.rotation.x = Math.PI / 2.4;
        mesh.add(satRing);
        disposables.push(satRingGeo, satRingMat);
      }

      planetObjects.push({ spec: p, pivot, mesh, moonPivot });
    });

    let rafId = 0;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const glCtx = renderer.getContext() as WebGL2RenderingContext;
      const sync = glCtx.fenceSync?.(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      glCtx.flush();
      if (!sync) {
        rafId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        const state = glCtx.getSyncParameter(sync, glCtx.SYNC_STATUS);
        if (state === glCtx.UNSIGNALED) rafId = window.setTimeout(poll, 5);
        else {
          glCtx.deleteSync(sync);
          rafId = window.setTimeout(cb, 80);
        }
      };
      rafId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const ctrl = solarControlRef.current;
      sunMesh.rotation.y += dt * 0.2;
      if (!ctrl.paused) {
        planetObjects.forEach((obj) => {
          obj.pivot.rotation.y += dt * obj.spec.speed * 0.38 * ctrl.speed;
          obj.mesh.rotation.y += dt * 0.8;
          if (obj.moonPivot) {
            obj.moonPivot.rotation.y += dt * 2.2 * ctrl.speed;
          }
        });
      }
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [spaceMode]);

  // Effect B: Existing Interactive Virtual Plaza 3D Scene (WASD + Buildings + Avatars)
  useEffect(() => {
    if (spaceMode !== 'plaza') return;
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglFallback(true);
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererInfo = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(rendererInfo);

    const width = container.clientWidth || 720;
    const height = container.clientHeight || 420;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071224');
    scene.fog = new THREE.Fog('#071224', 22, 65);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 150);
    camera.position.set(0, 11, 20);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.maxPolarAngle = Math.PI / 2 - 0.08;
    controls.minDistance = 6;
    controls.maxDistance = 42;

    const hemi = new THREE.HemisphereLight('#93C5FD', '#0F172A', 0.9);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight('#FFFFFF', 1.4);
    dir.position.set(14, 22, 12);
    scene.add(dir);

    const floorGeo = new THREE.CircleGeometry(32, 64);
    const floorMat = new THREE.MeshStandardMaterial({ color: '#0B1A33', roughness: 0.75, metalness: 0.2 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    scene.add(floor);

    const grid = new THREE.GridHelper(56, 28, '#1D4ED8', '#1E293B');
    grid.position.y = 0.02;
    scene.add(grid);

    const ringGeo = new THREE.RingGeometry(4.5, 4.75, 48);
    const ringMat = new THREE.MeshBasicMaterial({ color: '#10B981', side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    scene.add(ring);

    const disposables: Array<{ dispose: () => void }> = [floorGeo, floorMat, ringGeo, ringMat];
    const dynamicBuildings =
      buildings.length > 0
        ? buildings
        : [
            { id: 1, label: 'Menara Siaran GJTV HD', posX: 0, posZ: -10, colorHex: '#1D4ED8', roomSlug: 'plaza_utama' },
            { id: 2, label: 'Kampus GENVAR Education', posX: -12, posZ: 2, colorHex: '#059669', roomSlug: 'kampus_edukasi' },
            { id: 3, label: 'Expo Teknologi & AI', posX: 12, posZ: 2, colorHex: '#2563EB', roomSlug: 'pameran_tech' },
            { id: 4, label: 'Paviliun Komunitas', posX: 0, posZ: 12, colorHex: '#0EA5E9', roomSlug: 'lounge_komunitas' },
          ];

    dynamicBuildings.forEach((b, idx) => {
      const group = new THREE.Group();
      const h = idx === 0 ? 7.5 : 4.8;
      const bodyGeo = new THREE.BoxGeometry(3.8, h, 3.8);
      const bodyMat = new THREE.MeshStandardMaterial({
        color: b.colorHex || '#1D4ED8',
        roughness: 0.3,
        metalness: 0.55,
      });
      const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
      bodyMesh.position.y = h / 2;
      group.add(bodyMesh);

      const roofGeo = new THREE.ConeGeometry(2.9, 1.5, 4);
      const roofMat = new THREE.MeshStandardMaterial({
        color: '#E2E8F0',
        emissive: b.colorHex || '#2563EB',
        emissiveIntensity: 0.25,
        metalness: 0.7,
        roughness: 0.25,
      });
      const roofMesh = new THREE.Mesh(roofGeo, roofMat);
      roofMesh.position.y = h + 0.85;
      roofMesh.rotation.y = Math.PI / 4;
      group.add(roofMesh);

      group.position.set(b.posX || 0, 0, b.posZ || 0);
      scene.add(group);
      disposables.push(bodyGeo, bodyMat, roofGeo, roofMat);
    });

    const avatarGroup = new THREE.Group();
    const torsoGeo = new THREE.CapsuleGeometry(0.45, 0.9, 6, 12);
    const torsoMat = new THREE.MeshStandardMaterial({ color: avatarColor, roughness: 0.35, metalness: 0.3 });
    const torso = new THREE.Mesh(torsoGeo, torsoMat);
    torso.position.y = 1.05;
    avatarGroup.add(torso);

    const headGeo = new THREE.SphereGeometry(0.36, 16, 16);
    const headMat = new THREE.MeshStandardMaterial({ color: '#F8FAFC', roughness: 0.25, metalness: 0.2 });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.y = 2.05;
    avatarGroup.add(head);

    const haloGeo = new THREE.TorusGeometry(0.46, 0.04, 8, 24);
    const haloMat = new THREE.MeshBasicMaterial({ color: '#10B981' });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.rotation.x = Math.PI / 2;
    halo.position.y = 2.55;
    avatarGroup.add(halo);

    avatarGroup.position.set(avatarPosRef.current.x, 0, avatarPosRef.current.z);
    scene.add(avatarGroup);
    avatarMeshRef.current = avatarGroup;
    disposables.push(torsoGeo, torsoMat, headGeo, headMat, haloGeo, haloMat);

    avatars.slice(0, 12).forEach((av) => {
      if (dbUser && av.userId === dbUser.id) return;
      const g = new THREE.Group();
      const meshGeo = new THREE.CapsuleGeometry(0.38, 0.75, 4, 8);
      const meshMat = new THREE.MeshStandardMaterial({ color: av.colorHex || '#10B981' });
      const m = new THREE.Mesh(meshGeo, meshMat);
      m.position.y = 0.9;
      g.add(m);
      g.position.set(av.posX || 2, 0, av.posZ || 2);
      scene.add(g);
      disposables.push(meshGeo, meshMat);
    });

    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName || '')) return;
      keys.add(e.key.toLowerCase());
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    let rafId = 0;
    const clock = new THREE.Clock();
    const afterDraw = (cb: () => void) => {
      const glCtx = renderer.getContext() as WebGL2RenderingContext;
      const sync = glCtx.fenceSync?.(glCtx.SYNC_GPU_COMMANDS_COMPLETE, 0);
      glCtx.flush();
      if (!sync) {
        rafId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        const state = glCtx.getSyncParameter(sync, glCtx.SYNC_STATUS);
        if (state === glCtx.UNSIGNALED) rafId = window.setTimeout(poll, 5);
        else {
          glCtx.deleteSync(sync);
          rafId = window.setTimeout(cb, 80);
        }
      };
      rafId = window.setTimeout(poll, 5);
    };

    const animate = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const speed = 7.5 * dt;
      let moved = false;
      if (keys.has('w') || keys.has('arrowup')) {
        avatarPosRef.current.z -= speed;
        moved = true;
      }
      if (keys.has('s') || keys.has('arrowdown')) {
        avatarPosRef.current.z += speed;
        moved = true;
      }
      if (keys.has('a') || keys.has('arrowleft')) {
        avatarPosRef.current.x -= speed;
        moved = true;
      }
      if (keys.has('d') || keys.has('arrowright')) {
        avatarPosRef.current.x += speed;
        moved = true;
      }
      avatarPosRef.current.x = Math.max(-24, Math.min(24, avatarPosRef.current.x));
      avatarPosRef.current.z = Math.max(-24, Math.min(24, avatarPosRef.current.z));
      if (avatarMeshRef.current) {
        avatarMeshRef.current.position.x = avatarPosRef.current.x;
        avatarMeshRef.current.position.z = avatarPosRef.current.z;
        if (moved) {
          avatarMeshRef.current.position.y = Math.abs(Math.sin(clock.elapsedTime * 10)) * 0.12;
        }
      }
      controls.update();
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(animate);
      else rafId = requestAnimationFrame(animate);
    };
    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.clearTimeout(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [spaceMode, scenes.length, avatarColor]);

  const stepAvatar = (dx: number, dz: number) => {
    avatarPosRef.current.x = Math.max(-24, Math.min(24, avatarPosRef.current.x + dx));
    avatarPosRef.current.z = Math.max(-24, Math.min(24, avatarPosRef.current.z + dz));
    if (avatarMeshRef.current) {
      avatarMeshRef.current.position.set(avatarPosRef.current.x, 0, avatarPosRef.current.z);
    }
  };

  const teleportToRoom = (b: MegaSpaceSceneItem) => {
    setActiveRoom(b.roomSlug);
    avatarPosRef.current.x = b.posX;
    avatarPosRef.current.z = b.posZ + 4;
    if (avatarMeshRef.current) {
      avatarMeshRef.current.position.set(avatarPosRef.current.x, 0, avatarPosRef.current.z);
    }
    setStatusMsg(`Memasuki zona virtual: ${b.label}`);
  };

  const saveAvatarPresence = async () => {
    if (!firebaseUser) {
      setStatusMsg('Masuk terlebih dahulu untuk menyimpan avatar 3D Anda.');
      return;
    }
    try {
      await megaApiFetch('/api/mega/space', {
        method: 'POST',
        body: JSON.stringify({
          sceneKind: 'avatar',
          roomSlug: activeRoom,
          label: avatarName,
          posX: Number(avatarPosRef.current.x.toFixed(2)),
          posY: 0,
          posZ: Number(avatarPosRef.current.z.toFixed(2)),
          colorHex: avatarColor,
        }),
      });
      setStatusMsg('Posisi & warna avatar 3D tersimpan ke database.');
      loadSpace();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan avatar.');
    }
  };

  const sendRoomChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !chatInput.trim()) return;
    try {
      await megaApiFetch('/api/mega/space', {
        method: 'POST',
        body: JSON.stringify({
          sceneKind: 'chat',
          roomSlug: activeRoom,
          label: avatarName,
          colorHex: avatarColor,
          message: chatInput.trim(),
        }),
      });
      setChatInput('');
      loadSpace();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal mengirim chat ruang.');
    }
  };

  const addBuilding = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBuildingName.trim()) return;
    try {
      await megaApiFetch('/api/mega/space', {
        method: 'POST',
        body: JSON.stringify({
          sceneKind: 'building',
          roomSlug: `zone_${Date.now().toString(36)}`,
          label: newBuildingName.trim(),
          posX: Number((Math.random() * 24 - 12).toFixed(1)),
          posY: 0,
          posZ: Number((Math.random() * 20 - 10).toFixed(1)),
          colorHex: newBuildingColor,
        }),
      });
      setNewBuildingName('');
      loadSpace();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal membangun gedung 3D.');
    }
  };

  const activePlanet = SOLAR_PLANETS.find((p) => p.id === selectedPlanetId) || SOLAR_PLANETS[2];

  return (
    <div className="space-y-4">
      {/* Mode Toggle: Solar System 3D vs Plaza 3D */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setSpaceMode('solar')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            spaceMode === 'solar'
              ? 'bg-blue-600 text-white'
              : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
          }`}
        >
          <Orbit className="w-4 h-4 text-amber-300" />
          Tata Surya & Planet 3D (Matahari + 8 Planet + Bulan)
        </button>
        <button
          onClick={() => setSpaceMode('plaza')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold cursor-pointer transition-colors ${
            spaceMode === 'plaza'
              ? 'bg-emerald-600 text-white'
              : 'border border-slate-800 bg-[#0B1A33] text-slate-300 hover:text-white'
          }`}
        >
          <Building className="w-4 h-4 text-emerald-200" />
          Plaza Virtual PT GENVAR WORLD 3D (Avatar & Gedung)
        </button>
      </div>

      {spaceMode === 'solar' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#030816] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Orbit className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold text-white">
                  GENVAR SPACE & SOLAR SYSTEM 3D INTERAKTIF
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-blue-300">
                Putar & Zoom Ruang Angkasa
              </span>
            </div>

            {webglFallback ? (
              <div className="h-[360px] flex items-center justify-center p-6 text-center text-xs text-slate-300">
                WebGL tidak tersedia di peramban ini. Pilih planet di samping untuk membaca data astronomi.
              </div>
            ) : (
              <div ref={solarMountRef} className="w-full h-[380px] sm:h-[430px]" />
            )}

            <div className="p-3 bg-[#0B1A33] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setSolarPaused((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
              >
                {solarPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                {solarPaused ? 'Lanjutkan Orbit' : 'Jeda Orbit'}
              </button>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <span>Kecepatan Orbit:</span>
                <input
                  type="range"
                  min={0.2}
                  max={3}
                  step={0.2}
                  value={solarSpeed}
                  onChange={(e) => setSolarSpeed(Number(e.target.value))}
                  className="w-32 accent-emerald-500"
                />
                <span className="font-mono-tabular text-emerald-400">{solarSpeed.toFixed(1)}×</span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-amber-300">
                Ensiklopedia Tata Surya (8 Planet)
              </h4>
              <div className="grid grid-cols-2 gap-1.5">
                {SOLAR_PLANETS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setSelectedPlanetId(p.id)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs cursor-pointer transition-colors flex items-center gap-2 ${
                      selectedPlanetId === p.id
                        ? 'border-blue-500 bg-blue-950/60 text-white font-semibold'
                        : 'border-slate-800 bg-[#071224] text-slate-300 hover:border-blue-500'
                    }`}
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: p.color }} />
                    <span className="truncate">{p.name}</span>
                  </button>
                ))}
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#071224] p-3.5 space-y-1.5 text-xs">
                <p className="text-sm font-bold text-white">{activePlanet.name}</p>
                <p className="text-[11px] font-mono-tabular text-emerald-400">
                  Periode Orbit: {activePlanet.period}
                </p>
                <p className="text-slate-300 leading-relaxed">{activePlanet.fact}</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#071224] overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Compass className="w-4 h-4 text-emerald-400" />
                <span className="text-xs font-bold text-white">
                  GENVAR SPACE 3D PLAZA · Gunakan WASD / Panah atau Tombol Gerak
                </span>
              </div>
              <span className="text-[11px] font-mono-tabular text-blue-300">
                Zona: {activeRoom}
              </span>
            </div>

            {webglFallback ? (
              <div className="h-[360px] flex items-center justify-center p-6 text-center text-xs text-slate-300">
                Peramban tidak mengaktifkan akselerasi WebGL. Anda tetap dapat berpindah ruangan dan berinteraksi di daftar zona di samping.
              </div>
            ) : (
              <div ref={mountRef} className="w-full h-[380px] sm:h-[420px]" />
            )}

            <div className="p-3 bg-[#0B1A33] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <button onClick={() => stepAvatar(-1.5, 0)} className="p-2 rounded-lg bg-slate-800 hover:bg-blue-600 text-white cursor-pointer" title="Kiri (A)">
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button onClick={() => stepAvatar(0, -1.5)} className="p-2 rounded-lg bg-slate-800 hover:bg-blue-600 text-white cursor-pointer" title="Maju (W)">
                  <ArrowUp className="w-4 h-4" />
                </button>
                <button onClick={() => stepAvatar(0, 1.5)} className="p-2 rounded-lg bg-slate-800 hover:bg-blue-600 text-white cursor-pointer" title="Mundur (S)">
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button onClick={() => stepAvatar(1.5, 0)} className="p-2 rounded-lg bg-slate-800 hover:bg-blue-600 text-white cursor-pointer" title="Kanan (D)">
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={avatarName}
                  onChange={(e) => setAvatarName(e.target.value)}
                  placeholder="Nama Avatar"
                  className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white w-36"
                />
                <input
                  type="color"
                  value={avatarColor}
                  onChange={(e) => setAvatarColor(e.target.value)}
                  className="w-8 h-8 rounded cursor-pointer border border-slate-700 bg-transparent"
                  title="Warna Avatar 3D"
                />
                <button
                  onClick={saveAvatarPresence}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                >
                  <User className="w-3.5 h-3.5" />
                  Simpan Avatar
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
                <Building className="w-4 h-4" />
                Gedung & Ruangan Virtual ({buildings.length})
              </h4>
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {buildings.map((b) => (
                  <button
                    key={b.id}
                    onClick={() => teleportToRoom(b)}
                    className={`w-full text-left rounded-xl border px-3 py-2 text-xs transition-colors cursor-pointer flex items-center justify-between ${
                      activeRoom === b.roomSlug
                        ? 'border-emerald-500 bg-emerald-950/40 text-white'
                        : 'border-slate-800 bg-[#071224] text-slate-300 hover:border-blue-500'
                    }`}
                  >
                    <span className="font-semibold truncate">{b.label}</span>
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: b.colorHex }}
                    />
                  </button>
                ))}
              </div>

              {(isAdmin || isOwner) && (
                <form onSubmit={addBuilding} className="pt-2 border-t border-slate-800 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newBuildingName}
                    onChange={(e) => setNewBuildingName(e.target.value)}
                    placeholder="Tambah gedung 3D baru..."
                    className="flex-1 rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
                  />
                  <input
                    type="color"
                    value={newBuildingColor}
                    onChange={(e) => setNewBuildingColor(e.target.value)}
                    className="w-7 h-7 rounded border border-slate-700 bg-transparent"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 hover:bg-blue-500 p-1.5 text-white cursor-pointer"
                    title="Bangun Gedung 3D"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
              )}
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] p-4 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4" />
                Komunikasi Ruang Plaza ({chats.length})
              </h4>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {chats.length === 0 ? (
                  <p className="text-xs text-slate-400">Belum ada pesan di zona ini.</p>
                ) : (
                  chats.map((c) => (
                    <div key={c.id} className="rounded-lg bg-[#071224] border border-slate-800 p-2 text-xs">
                      <span className="font-bold text-blue-300">{c.label}: </span>
                      <span className="text-slate-200">{c.message}</span>
                    </div>
                  ))
                )}
              </div>
              <form onSubmit={sendRoomChat} className="flex items-center gap-2">
                <input
                  type="text"
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder={firebaseUser ? 'Kirim pesan di ruang 3D...' : 'Masuk untuk kirim pesan'}
                  disabled={!firebaseUser}
                  className="flex-1 rounded-lg border border-slate-700 bg-[#071224] px-3 py-1.5 text-xs text-white"
                />
                <button
                  type="submit"
                  disabled={!firebaseUser}
                  className="rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-50 px-3 py-1.5 text-white cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>

            {statusMsg && (
              <p className="text-xs text-emerald-300 bg-emerald-950/40 border border-emerald-800 rounded-xl px-3 py-2">
                {statusMsg}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
