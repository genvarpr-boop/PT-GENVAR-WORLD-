import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Bot, Building2, Layers, Pause, Play, RotateCcw } from 'lucide-react';

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export const GenvarRobotics3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const jointsRef = useRef({ baseDeg: 25, shoulderDeg: -22, elbowDeg: 45, gripperOpen: 0.65, autoPatrol: true });
  const [baseDeg, setBaseDeg] = useState(25);
  const [shoulderDeg, setShoulderDeg] = useState(-22);
  const [elbowDeg, setElbowDeg] = useState(45);
  const [gripperOpen, setGripperOpen] = useState(0.65);
  const [autoPatrol, setAutoPatrol] = useState(true);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    jointsRef.current = { baseDeg, shoulderDeg, elbowDeg, gripperOpen, autoPatrol };
  }, [baseDeg, shoulderDeg, elbowDeg, gripperOpen, autoPatrol]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || 680;
    const height = container.clientHeight || 380;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#06101F');
    scene.fog = new THREE.Fog('#06101F', 18, 45);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(5.5, 4.4, 7.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.set(0, 1.8, 0);
    controls.minDistance = 4;
    controls.maxDistance = 18;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    const hemi = new THREE.HemisphereLight('#93C5FD', '#0F172A', 0.9);
    scene.add(hemi);
    const keyLight = new THREE.DirectionalLight('#FFF7ED', 1.5);
    keyLight.position.set(7, 12, 8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.bias = -0.0005;
    }
    scene.add(keyLight);

    const disposables: Array<{ dispose: () => void }> = [];

    // Lab Floor
    const floorGeo = new THREE.CircleGeometry(14, 48);
    const floorMat = new THREE.MeshStandardMaterial({ color: '#0B1A33', roughness: 0.78, metalness: 0.2 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);
    disposables.push(floorGeo, floorMat);

    const grid = new THREE.GridHelper(20, 20, '#2563EB', '#1E293B');
    grid.position.y = 0.02;
    scene.add(grid);

    // Composite 6-Part Robotic Arm Hierarchy
    const pedestalGeo = new THREE.CylinderGeometry(1.15, 1.35, 0.45, 32);
    const darkMetal = new THREE.MeshStandardMaterial({ color: '#1E293B', roughness: 0.45, metalness: 0.85 });
    const royalBlueMat = new THREE.MeshPhysicalMaterial({ color: '#2563EB', roughness: 0.25, metalness: 0.6, clearcoat: 0.8 });
    const emeraldAccentMat = new THREE.MeshStandardMaterial({
      color: '#10B981',
      emissive: '#059669',
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.5,
    });
    const chromeMat = new THREE.MeshStandardMaterial({ color: '#E2E8F0', roughness: 0.18, metalness: 0.92 });
    disposables.push(pedestalGeo, darkMetal, royalBlueMat, emeraldAccentMat, chromeMat);

    const pedestal = new THREE.Mesh(pedestalGeo, darkMetal);
    pedestal.position.y = 0.225;
    scene.add(pedestal);

    const baseTurret = new THREE.Group();
    baseTurret.position.y = 0.45;
    scene.add(baseTurret);

    const turretRingGeo = new THREE.CylinderGeometry(0.85, 0.95, 0.5, 24);
    const turretMesh = new THREE.Mesh(turretRingGeo, royalBlueMat);
    turretMesh.position.y = 0.25;
    baseTurret.add(turretMesh);
    disposables.push(turretRingGeo);

    // Shoulder Pivot
    const shoulderPivot = new THREE.Group();
    shoulderPivot.position.y = 0.6;
    baseTurret.add(shoulderPivot);

    const jointCapGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.72, 20);
    const shoulderJoint = new THREE.Mesh(jointCapGeo, chromeMat);
    shoulderJoint.rotation.z = Math.PI / 2;
    shoulderPivot.add(shoulderJoint);
    disposables.push(jointCapGeo);

    const upperArmGeo = new THREE.BoxGeometry(0.42, 2.2, 0.42);
    const upperArm = new THREE.Mesh(upperArmGeo, royalBlueMat);
    upperArm.position.y = 1.1;
    upperArm.castShadow = !isSoftwareGl;
    shoulderPivot.add(upperArm);
    disposables.push(upperArmGeo);

    // Elbow Pivot
    const elbowPivot = new THREE.Group();
    elbowPivot.position.y = 2.2;
    shoulderPivot.add(elbowPivot);

    const elbowJoint = new THREE.Mesh(jointCapGeo, chromeMat);
    elbowJoint.rotation.z = Math.PI / 2;
    elbowJoint.scale.setScalar(0.82);
    elbowPivot.add(elbowJoint);

    const forearmGeo = new THREE.BoxGeometry(0.32, 1.85, 0.32);
    const forearm = new THREE.Mesh(forearmGeo, darkMetal);
    forearm.position.y = 0.925;
    forearm.castShadow = !isSoftwareGl;
    elbowPivot.add(forearm);
    disposables.push(forearmGeo);

    // Gripper Head
    const wristGroup = new THREE.Group();
    wristGroup.position.y = 1.9;
    elbowPivot.add(wristGroup);

    const wristHubGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.24, 16);
    const wristHub = new THREE.Mesh(wristHubGeo, emeraldAccentMat);
    wristGroup.add(wristHub);
    disposables.push(wristHubGeo);

    const clawGeo = new THREE.BoxGeometry(0.08, 0.52, 0.14);
    const leftClaw = new THREE.Mesh(clawGeo, chromeMat);
    leftClaw.position.set(-0.2, 0.32, 0);
    wristGroup.add(leftClaw);
    const rightClaw = new THREE.Mesh(clawGeo, chromeMat);
    rightClaw.position.set(0.2, 0.32, 0);
    wristGroup.add(rightClaw);
    disposables.push(clawGeo);

    // Autonomous Inspection Rover on Circular Track
    const roverGroup = new THREE.Group();
    const chassisGeo = new THREE.BoxGeometry(1.1, 0.35, 1.5);
    const chassis = new THREE.Mesh(chassisGeo, royalBlueMat);
    chassis.position.y = 0.38;
    roverGroup.add(chassis);
    const sensorGeo = new THREE.CylinderGeometry(0.16, 0.18, 0.3, 16);
    const sensorHead = new THREE.Mesh(sensorGeo, emeraldAccentMat);
    sensorHead.position.set(0, 0.68, 0.35);
    roverGroup.add(sensorHead);
    const wheelGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.18, 16);
    [
      [-0.6, 0.22, 0.48],
      [0.6, 0.22, 0.48],
      [-0.6, 0.22, -0.48],
      [0.6, 0.22, -0.48],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, darkMetal);
      w.rotation.z = Math.PI / 2;
      w.position.set(wx, wy, wz);
      roverGroup.add(w);
    });
    scene.add(roverGroup);
    disposables.push(chassisGeo, sensorGeo, wheelGeo);

    let frameId = 0;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const j = jointsRef.current;
      const targetBase = j.autoPatrol
        ? THREE.MathUtils.degToRad(j.baseDeg) + Math.sin(t * 0.7) * 0.45
        : THREE.MathUtils.degToRad(j.baseDeg);
      const targetShoulder = j.autoPatrol
        ? THREE.MathUtils.degToRad(j.shoulderDeg) + Math.sin(t * 1.1) * 0.16
        : THREE.MathUtils.degToRad(j.shoulderDeg);
      const targetElbow = j.autoPatrol
        ? THREE.MathUtils.degToRad(j.elbowDeg) + Math.cos(t * 1.2) * 0.2
        : THREE.MathUtils.degToRad(j.elbowDeg);

      baseTurret.rotation.y = THREE.MathUtils.damp(baseTurret.rotation.y, targetBase, 6, dt);
      shoulderPivot.rotation.z = THREE.MathUtils.damp(shoulderPivot.rotation.z, targetShoulder, 6, dt);
      elbowPivot.rotation.z = THREE.MathUtils.damp(elbowPivot.rotation.z, targetElbow, 6, dt);
      const clawOffset = 0.08 + j.gripperOpen * 0.22;
      leftClaw.position.x = -clawOffset;
      rightClaw.position.x = clawOffset;

      const orbitAngle = j.autoPatrol ? t * 0.55 : 0.8;
      roverGroup.position.set(Math.cos(orbitAngle) * 3.8, 0, Math.sin(orbitAngle) * 3.8);
      roverGroup.rotation.y = -orbitAngle;

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 680;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Bot className="w-4 h-4 text-emerald-400" />
          <span className="text-xs font-bold text-white">
            SIMULATOR ROBOTIKA 3D (Lengan 6-DOF & Rover Otonom)
          </span>
        </div>
        <span className="text-[11px] text-amber-300">
          Hardware Kontroler Fisik: BELUM TERHUBUNG (Mode Simulasi Kinematika)
        </span>
      </div>

      {webglFallback ? (
        <div className="h-[300px] flex items-center justify-center text-xs text-slate-300 p-6">
          Peramban belum mendukung akselerasi WebGL untuk simulator robotika 3D.
        </div>
      ) : (
        <div ref={mountRef} className="w-full h-[320px] sm:h-[370px]" />
      )}

      {/* Dock below canvas (no overlap) */}
      <div className="p-4 bg-[#071224] border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
        <label className="text-[11px] text-slate-300 space-y-1">
          <span className="flex justify-between">
            <span>Rotasi Base</span>
            <span className="font-mono-tabular text-blue-300">{baseDeg}°</span>
          </span>
          <input
            type="range"
            min={-180}
            max={180}
            value={baseDeg}
            onChange={(e) => setBaseDeg(Number(e.target.value))}
            className="w-full accent-blue-500"
          />
        </label>
        <label className="text-[11px] text-slate-300 space-y-1">
          <span className="flex justify-between">
            <span>Sudut Bahu</span>
            <span className="font-mono-tabular text-blue-300">{shoulderDeg}°</span>
          </span>
          <input
            type="range"
            min={-65}
            max={65}
            value={shoulderDeg}
            onChange={(e) => setShoulderDeg(Number(e.target.value))}
            className="w-full accent-blue-500"
          />
        </label>
        <label className="text-[11px] text-slate-300 space-y-1">
          <span className="flex justify-between">
            <span>Sudut Siku</span>
            <span className="font-mono-tabular text-blue-300">{elbowDeg}°</span>
          </span>
          <input
            type="range"
            min={-95}
            max={95}
            value={elbowDeg}
            onChange={(e) => setElbowDeg(Number(e.target.value))}
            className="w-full accent-blue-500"
          />
        </label>
        <label className="text-[11px] text-slate-300 space-y-1">
          <span className="flex justify-between">
            <span>Bukaan Gripper</span>
            <span className="font-mono-tabular text-emerald-300">{Math.round(gripperOpen * 100)}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={gripperOpen}
            onChange={(e) => setGripperOpen(Number(e.target.value))}
            className="w-full accent-emerald-500"
          />
        </label>
        <div className="flex items-center gap-2 justify-end">
          <button
            onClick={() => setAutoPatrol((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold text-white cursor-pointer ${
              autoPatrol ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-blue-600 hover:bg-blue-500'
            }`}
          >
            {autoPatrol ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoPatrol ? 'Jeda Gerak' : 'Auto Patroli'}
          </button>
          <button
            onClick={() => {
              setBaseDeg(25);
              setShoulderDeg(-22);
              setElbowDeg(45);
              setGripperOpen(0.65);
            }}
            className="p-2 rounded-xl border border-slate-700 bg-[#0B1A33] text-slate-300 hover:text-white cursor-pointer"
            title="Reset Posisi Sendi"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

export const GenvarDigitalTwin3D: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [twinMode, setTwinMode] = useState<'building' | 'environment' | 'city'>('building');
  const [sunAngle, setSunAngle] = useState(55);
  const [windStress, setWindStress] = useState(20);
  const [thermalOverlay, setThermalOverlay] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [webglFallback, setWebglFallback] = useState(false);

  const stateRef = useRef({ sunAngle, windStress, thermalOverlay, wireframe });
  useEffect(() => {
    stateRef.current = { sunAngle, windStress, thermalOverlay, wireframe };
  }, [sunAngle, windStress, thermalOverlay, wireframe]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || 680;
    const height = container.clientHeight || 380;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#071224');
    scene.fog = new THREE.Fog('#071224', 24, 60);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 140);
    camera.position.set(11, 8.5, 13.5);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.target.set(0, 2, 0);
    controls.minDistance = 6;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI / 2 - 0.04;

    const hemi = new THREE.HemisphereLight('#93C5FD', '#0F172A', 0.85);
    scene.add(hemi);
    const sunLight = new THREE.DirectionalLight('#FFF7ED', 1.6);
    scene.add(sunLight);

    const disposables: Array<{ dispose: () => void }> = [];
    const reactiveMaterials: THREE.MeshStandardMaterial[] = [];

    const groundGeo = new THREE.PlaneGeometry(36, 36);
    const groundMat = new THREE.MeshStandardMaterial({
      color: twinMode === 'environment' ? '#064E3B' : '#0B1A33',
      roughness: 0.85,
      metalness: 0.1,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    disposables.push(groundGeo, groundMat);

    const grid = new THREE.GridHelper(30, 30, '#2563EB', '#1E293B');
    grid.position.y = 0.02;
    scene.add(grid);

    const swayTargets: THREE.Object3D[] = [];

    if (twinMode === 'building') {
      const towerMat = new THREE.MeshStandardMaterial({ color: '#1D4ED8', roughness: 0.28, metalness: 0.65 });
      const glassMat = new THREE.MeshStandardMaterial({ color: '#38BDF8', roughness: 0.15, metalness: 0.85 });
      reactiveMaterials.push(towerMat, glassMat);
      disposables.push(towerMat, glassMat);

      for (let f = 0; f < 6; f++) {
        const floorSlab = new THREE.BoxGeometry(4.2 - f * 0.2, 0.72, 3.6 - f * 0.15);
        const m = new THREE.Mesh(floorSlab, f % 2 === 0 ? towerMat : glassMat);
        m.position.y = 0.4 + f * 0.82;
        scene.add(m);
        disposables.push(floorSlab);
      }
      const spireGeo = new THREE.CylinderGeometry(0.06, 0.12, 2.2, 12);
      const spire = new THREE.Mesh(spireGeo, glassMat);
      spire.position.y = 6.2;
      scene.add(spire);
      swayTargets.push(spire);
      disposables.push(spireGeo);
    } else if (twinMode === 'environment') {
      const trunkMat = new THREE.MeshStandardMaterial({ color: '#78350F', roughness: 0.9, metalness: 0.05 });
      const leafMat = new THREE.MeshStandardMaterial({ color: '#10B981', roughness: 0.75, metalness: 0.1 });
      const riverGeo = new THREE.BoxGeometry(4, 0.08, 28);
      const riverMat = new THREE.MeshStandardMaterial({ color: '#0284C7', roughness: 0.15, metalness: 0.6 });
      const river = new THREE.Mesh(riverGeo, riverMat);
      river.position.y = 0.04;
      scene.add(river);
      reactiveMaterials.push(leafMat, riverMat);
      disposables.push(trunkMat, leafMat, riverGeo, riverMat);

      const trunkGeo = new THREE.CylinderGeometry(0.14, 0.22, 1.4, 8);
      const crownGeo = new THREE.ConeGeometry(0.95, 2.1, 8);
      disposables.push(trunkGeo, crownGeo);
      [
        [-5, -4], [-7, 2], [-4.5, 5], [5.2, -3], [6.8, 3], [4.4, 6], [-6, -8], [5.8, -7],
      ].forEach(([tx, tz]) => {
        const tree = new THREE.Group();
        const tr = new THREE.Mesh(trunkGeo, trunkMat);
        tr.position.y = 0.7;
        const cr = new THREE.Mesh(crownGeo, leafMat);
        cr.position.y = 2.1;
        tree.add(tr, cr);
        tree.position.set(tx, 0, tz);
        scene.add(tree);
        swayTargets.push(tree);
      });
    } else {
      const blockMat = new THREE.MeshStandardMaterial({ color: '#2563EB', roughness: 0.35, metalness: 0.6 });
      const ecoMat = new THREE.MeshStandardMaterial({ color: '#10B981', roughness: 0.35, metalness: 0.4 });
      reactiveMaterials.push(blockMat, ecoMat);
      disposables.push(blockMat, ecoMat);

      const cityCoords = [
        [-6, -6, 4.5], [-2, -6, 6.2], [2, -6, 3.8], [6, -6, 5.1],
        [-6, 0, 5.6], [0, 0, 7.8], [6, 0, 4.2],
        [-6, 6, 3.4], [-2, 6, 4.9], [3, 6, 5.8], [6.5, 6, 3.1],
      ];
      cityCoords.forEach(([cx, cz, ch], idx) => {
        const bGeo = new THREE.BoxGeometry(2.2, ch, 2.2);
        const m = new THREE.Mesh(bGeo, idx % 3 === 0 ? ecoMat : blockMat);
        m.position.set(cx, ch / 2, cz);
        scene.add(m);
        disposables.push(bGeo);
      });
    }

    let frameId = 0;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const poll = () => {
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      const t = clock.elapsedTime;
      const st = stateRef.current;
      const rad = THREE.MathUtils.degToRad(st.sunAngle);
      sunLight.position.set(Math.cos(rad) * 16, Math.max(2, Math.sin(rad) * 18), 10);

      reactiveMaterials.forEach((mat) => {
        mat.wireframe = st.wireframe;
        mat.emissive.set(st.thermalOverlay ? '#EA580C' : '#000000');
        mat.emissiveIntensity = st.thermalOverlay ? 0.35 : 0;
      });

      const windAmp = (st.windStress / 100) * 0.08;
      swayTargets.forEach((obj, i) => {
        obj.rotation.z = Math.sin(t * 2.2 + i) * windAmp;
      });

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 680;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      envTex.dispose();
      pmrem.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [twinMode]);

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#0B1A33] overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="w-4 h-4 text-blue-400" />
          <span className="text-xs font-bold text-white">
            GENVAR DIGITAL TWIN 3D (Gedung Pintar, Lingkungan & Kota)
          </span>
        </div>
        <span className="text-[11px] text-amber-300">
          Sensor IoT Hardware: BELUM TERHUBUNG (Mode Manual / Simulasi)
        </span>
      </div>

      <div className="px-4 py-2.5 bg-[#071224] border-b border-slate-800 flex flex-wrap gap-2">
        {[
          { id: 'building', label: 'Gedung Pintar 3D', icon: Building2 },
          { id: 'environment', label: 'Lingkungan & DAS 3D', icon: Layers },
          { id: 'city', label: 'Smart City Grid 3D', icon: Layers },
        ].map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.id}
              onClick={() => setTwinMode(m.id as typeof twinMode)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                twinMode === m.id
                  ? 'bg-blue-600 text-white'
                  : 'border border-slate-800 bg-[#0B1A33] text-slate-300'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {m.label}
            </button>
          );
        })}
      </div>

      {webglFallback ? (
        <div className="h-[300px] flex items-center justify-center text-xs text-slate-300 p-6">
          Peramban belum mendukung akselerasi WebGL untuk Digital Twin 3D.
        </div>
      ) : (
        <div ref={mountRef} className="w-full h-[320px] sm:h-[370px]" />
      )}

      <div className="p-4 bg-[#071224] border-t border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
        <label className="text-[11px] text-slate-300 space-y-1">
          <span className="flex justify-between">
            <span>Sudut Matahari</span>
            <span className="font-mono-tabular text-amber-300">{sunAngle}°</span>
          </span>
          <input
            type="range"
            min={10}
            max={170}
            value={sunAngle}
            onChange={(e) => setSunAngle(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </label>
        <label className="text-[11px] text-slate-300 space-y-1">
          <span className="flex justify-between">
            <span>Beban Angin</span>
            <span className="font-mono-tabular text-blue-300">{windStress}%</span>
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={windStress}
            onChange={(e) => setWindStress(Number(e.target.value))}
            className="w-full accent-blue-500"
          />
        </label>
        <button
          onClick={() => setThermalOverlay((v) => !v)}
          className={`rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer border ${
            thermalOverlay
              ? 'border-amber-500 bg-amber-950/60 text-amber-200'
              : 'border-slate-700 bg-[#0B1A33] text-slate-300'
          }`}
        >
          Overlay Termal: {thermalOverlay ? 'Aktif' : 'Nonaktif'}
        </button>
        <button
          onClick={() => setWireframe((v) => !v)}
          className={`rounded-xl px-3 py-2 text-xs font-semibold cursor-pointer border ${
            wireframe
              ? 'border-emerald-500 bg-emerald-950/60 text-emerald-200'
              : 'border-slate-700 bg-[#0B1A33] text-slate-300'
          }`}
        >
          Struktur Wireframe: {wireframe ? 'Aktif' : 'Solid'}
        </button>
      </div>
    </div>
  );
};
