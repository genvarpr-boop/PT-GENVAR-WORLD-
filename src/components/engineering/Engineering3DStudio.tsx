import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  Box,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Layers,
  Plus,
  RotateCw,
  Save,
} from 'lucide-react';
import type { Engineering3DModelPreset } from '../../types/ecosystem.ts';

interface CustomPartSpec {
  id: string;
  kind: 'wheel' | 'solar_wing' | 'sensor_pod' | 'battery_pack';
  x: number;
  y: number;
  z: number;
}

interface Engineering3DStudioProps {
  initialPreset?: Engineering3DModelPreset;
  title?: string;
  onSaveAsset?: (payload: {
    title: string;
    modelPreset: string;
    partsJson: CustomPartSpec[];
    materialConfigJson: Record<string, unknown>;
    thumbnailData: string;
  }) => Promise<void>;
}

const PRESET_OPTIONS: Array<{ id: Engineering3DModelPreset; label: string }> = [
  { id: 'car', label: 'EV Sedan / Vehicle' },
  { id: 'ev_motor', label: 'Electric Motor' },
  { id: 'robot_arm', label: '6-DOF Robot Arm' },
  { id: 'factory_machine', label: 'CNC / Factory Machine' },
  { id: 'rocket_civil', label: 'Civilian Rocket' },
  { id: 'satellite', label: 'Earth Observation Sat' },
  { id: 'smart_city_block', label: 'Smart City District' },
  { id: 'agri_tractor', label: 'Smart Agri Tractor' },
  { id: 'medical_monitor', label: 'Biomedical Console' },
];

const MATERIAL_PALETTES = [
  { id: 'aero_blue', label: 'Royal Aero Blue', color: 0x2563eb, metalness: 0.78, roughness: 0.24 },
  { id: 'emerald_eco', label: 'Emerald Eco Alloy', color: 0x10b981, metalness: 0.65, roughness: 0.28 },
  { id: 'titanium_silver', label: 'Titanium Brushed', color: 0xcbd5e1, metalness: 0.88, roughness: 0.22 },
  { id: 'carbon_matte', label: 'Carbon Composite', color: 0x1e293b, metalness: 0.3, roughness: 0.62 },
  { id: 'solar_gold', label: 'Aerospace Gold Foil', color: 0xeab308, metalness: 0.9, roughness: 0.18 },
];

function buildCompositeAssembly(
  preset: Engineering3DModelPreset,
  primaryMat: THREE.MeshPhysicalMaterial,
  darkAlloyMat: THREE.MeshStandardMaterial,
  glassMat: THREE.MeshPhysicalMaterial,
  emissiveAccentMat: THREE.MeshStandardMaterial,
  explodeFactor: number
): THREE.Group {
  const root = new THREE.Group();
  const addPart = (mesh: THREE.Object3D, explodeDir: THREE.Vector3) => {
    mesh.position.addScaledVector(explodeDir, explodeFactor * 0.75);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  };

  if (preset === 'car') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 1.55), primaryMat);
    chassis.position.y = 0.55;
    addPart(chassis, new THREE.Vector3(0, 0, 0));

    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.52, 1.32), glassMat);
    cabin.position.set(-0.1, 1.05, 0);
    addPart(cabin, new THREE.Vector3(0, 0.9, 0));

    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.08, 1.24), darkAlloyMat);
    roof.position.set(-0.12, 1.34, 0);
    addPart(roof, new THREE.Vector3(0, 1.3, 0));

    const batteryPack = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.25), emissiveAccentMat);
    batteryPack.position.set(0, 0.24, 0);
    addPart(batteryPack, new THREE.Vector3(0, -0.8, 0));

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.24, 24);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelPositions: Array<[number, number, number]> = [
      [1.05, 0.36, 0.82],
      [1.05, 0.36, -0.82],
      [-1.05, 0.36, 0.82],
      [-1.05, 0.36, -0.82],
    ];
    wheelPositions.forEach(([wx, wy, wz]) => {
      const wheel = new THREE.Mesh(wheelGeo, darkAlloyMat);
      wheel.position.set(wx, wy, wz);
      addPart(wheel, new THREE.Vector3(0, 0, Math.sign(wz) * 0.8));
    });
  } else if (preset === 'ev_motor') {
    const stator = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.3, 32), primaryMat);
    stator.rotation.z = Math.PI / 2;
    stator.position.y = 1.1;
    addPart(stator, new THREE.Vector3(0, 0.2, 0));

    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.55, 24), emissiveAccentMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.y = 1.1;
    addPart(rotor, new THREE.Vector3(1.2, 0, 0));

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.5, 20), darkAlloyMat);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.y = 1.1;
    addPart(shaft, new THREE.Vector3(1.6, 0, 0));

    const mount = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 1.4), darkAlloyMat);
    mount.position.set(0, 0.14, 0);
    addPart(mount, new THREE.Vector3(0, -0.6, 0));

    for (let i = -2; i <= 2; i++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.05, 2.05), darkAlloyMat);
      fin.position.set(i * 0.22, 1.1, 0);
      addPart(fin, new THREE.Vector3(i * 0.15, 0.5, 0));
    }
  } else if (preset === 'rocket_civil') {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.54, 2.8, 28), primaryMat);
    core.position.y = 1.65;
    addPart(core, new THREE.Vector3(0, 0, 0));

    const stage2 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 1.15, 28), darkAlloyMat);
    stage2.position.y = 3.65;
    addPart(stage2, new THREE.Vector3(0, 0.9, 0));

    const fairing = new THREE.Mesh(new THREE.ConeGeometry(0.48, 1.15, 28), primaryMat);
    fairing.position.y = 4.82;
    addPart(fairing, new THREE.Vector3(0, 1.6, 0));

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 0.45, 20), emissiveAccentMat);
    nozzle.position.y = 0.15;
    addPart(nozzle, new THREE.Vector3(0, -0.8, 0));

    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.68, 0.45), darkAlloyMat);
      fin.position.set(Math.cos(angle) * 0.62, 0.65, Math.sin(angle) * 0.62);
      fin.rotation.y = -angle;
      addPart(fin, new THREE.Vector3(Math.cos(angle) * 0.7, 0, Math.sin(angle) * 0.7));
    }
  } else if (preset === 'satellite') {
    const bus = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), primaryMat);
    bus.position.y = 1.45;
    addPart(bus, new THREE.Vector3(0, 0, 0));

    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.12, 0.25, 24), emissiveAccentMat);
    dish.position.set(0, 2.18, 0);
    addPart(dish, new THREE.Vector3(0, 0.9, 0));

    const wingGeo = new THREE.BoxGeometry(2.0, 0.05, 0.82);
    const wingL = new THREE.Mesh(wingGeo, darkAlloyMat);
    wingL.position.set(-1.75, 1.45, 0);
    addPart(wingL, new THREE.Vector3(-0.9, 0, 0));

    const wingR = new THREE.Mesh(wingGeo, darkAlloyMat);
    wingR.position.set(1.75, 1.45, 0);
    addPart(wingR, new THREE.Vector3(0.9, 0, 0));

    const optics = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 20), glassMat);
    optics.rotation.x = Math.PI / 2;
    optics.position.set(0, 1.45, 0.65);
    addPart(optics, new THREE.Vector3(0, 0, 0.8));
  } else if (preset === 'robot_arm') {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.45, 24), darkAlloyMat);
    base.position.y = 0.25;
    addPart(base, new THREE.Vector3(0, -0.3, 0));

    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.6, 20), primaryMat);
    shoulder.position.y = 0.78;
    addPart(shoulder, new THREE.Vector3(0, 0.2, 0));

    const arm1 = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.45, 0.32), primaryMat);
    arm1.position.set(0.25, 1.65, 0);
    arm1.rotation.z = -0.3;
    addPart(arm1, new THREE.Vector3(0.3, 0.6, 0));

    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 20), emissiveAccentMat);
    elbow.position.set(0.48, 2.35, 0);
    addPart(elbow, new THREE.Vector3(0.5, 0.9, 0));

    const arm2 = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.24, 0.24), darkAlloyMat);
    arm2.position.set(1.12, 2.52, 0);
    arm2.rotation.z = 0.22;
    addPart(arm2, new THREE.Vector3(0.9, 1.0, 0));

    const gripper = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.06, 12, 24, Math.PI * 1.4), emissiveAccentMat);
    gripper.position.set(1.85, 2.66, 0);
    addPart(gripper, new THREE.Vector3(1.3, 1.0, 0));
  } else if (preset === 'factory_machine') {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, 1.8), darkAlloyMat);
    bed.position.y = 0.4;
    addPart(bed, new THREE.Vector3(0, -0.4, 0));

    const enclosure = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.65, 1.55), primaryMat);
    enclosure.position.set(-0.15, 1.55, 0);
    addPart(enclosure, new THREE.Vector3(0, 0.5, 0));

    const windowGlass = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.95, 0.12), glassMat);
    windowGlass.position.set(-0.2, 1.65, 0.78);
    addPart(windowGlass, new THREE.Vector3(0, 0.5, 0.9));

    const spindleHead = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.85, 20), emissiveAccentMat);
    spindleHead.position.set(-0.2, 1.75, 0);
    addPart(spindleHead, new THREE.Vector3(0, 1.1, 0));

    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.85, 0.25), darkAlloyMat);
    panel.position.set(1.25, 1.6, 0.45);
    addPart(panel, new THREE.Vector3(0.8, 0.3, 0.4));
  } else if (preset === 'smart_city_block') {
    const ground = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.18, 3.8), darkAlloyMat);
    ground.position.y = 0.09;
    addPart(ground, new THREE.Vector3(0, -0.4, 0));

    const heights = [2.4, 1.7, 2.9, 1.4, 2.0];
    const coords: Array<[number, number]> = [
      [-1.0, -1.0],
      [1.0, -1.0],
      [0, 0.1],
      [-1.05, 1.05],
      [1.05, 1.0],
    ];
    heights.forEach((h, i) => {
      const bldg = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, h, 0.75),
        i % 2 === 0 ? primaryMat : glassMat
      );
      bldg.position.set(coords[i][0], h / 2 + 0.18, coords[i][1]);
      addPart(bldg, new THREE.Vector3(coords[i][0] * 0.4, 0.6, coords[i][1] * 0.4));

      const solarCap = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.06, 0.68), emissiveAccentMat);
      solarCap.position.set(coords[i][0], h + 0.22, coords[i][1]);
      addPart(solarCap, new THREE.Vector3(coords[i][0] * 0.4, 1.1, coords[i][1] * 0.4));
    });
  } else if (preset === 'agri_tractor') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.85, 1.2), primaryMat);
    body.position.set(0.15, 0.95, 0);
    addPart(body, new THREE.Vector3(0, 0.3, 0));

    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.05, 1.1), glassMat);
    cab.position.set(-0.45, 1.85, 0);
    addPart(cab, new THREE.Vector3(0, 1.0, 0));

    const rearWheelGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.36, 24);
    rearWheelGeo.rotateX(Math.PI / 2);
    const frontWheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.26, 24);
    frontWheelGeo.rotateX(Math.PI / 2);

    [
      [-0.75, 0.62, 0.78, rearWheelGeo],
      [-0.75, 0.62, -0.78, rearWheelGeo],
      [1.05, 0.4, 0.7, frontWheelGeo],
      [1.05, 0.4, -0.7, frontWheelGeo],
    ].forEach(([x, y, z, geo]) => {
      const m = new THREE.Mesh(geo as THREE.BufferGeometry, darkAlloyMat);
      m.position.set(x as number, y as number, z as number);
      addPart(m, new THREE.Vector3(0, 0, Math.sign(z as number) * 0.7));
    });

    const radarPod = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.14, 16), emissiveAccentMat);
    radarPod.position.set(-0.45, 2.48, 0);
    addPart(radarPod, new THREE.Vector3(0, 1.5, 0));
  } else {
    // medical_monitor
    const cart = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.75, 0.16, 24), darkAlloyMat);
    cart.position.y = 0.1;
    addPart(cart, new THREE.Vector3(0, -0.4, 0));

    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.45, 16), darkAlloyMat);
    stand.position.y = 0.85;
    addPart(stand, new THREE.Vector3(0, 0, 0));

    const casing = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.15, 0.32), primaryMat);
    casing.position.set(0, 1.85, 0);
    addPart(casing, new THREE.Vector3(0, 0.6, 0));

    const screen = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.9, 0.06), glassMat);
    screen.position.set(0, 1.85, 0.18);
    addPart(screen, new THREE.Vector3(0, 0.6, 0.7));

    const sensorModule = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.35, 0.22), emissiveAccentMat);
    sensorModule.position.set(0.95, 1.55, 0);
    addPart(sensorModule, new THREE.Vector3(0.8, 0.4, 0));
  }

  return root;
}

export const Engineering3DStudio: React.FC<Engineering3DStudioProps> = ({
  initialPreset = 'car',
  title = 'GENVAR 3D CAD DESIGN STUDIO',
  onSaveAsset,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  const [preset, setPreset] = useState<Engineering3DModelPreset>(initialPreset);
  const [paletteId, setPaletteId] = useState<string>('aero_blue');
  const [scale, setScale] = useState<number>(1);
  const [explodeFactor, setExplodeFactor] = useState<number>(0);
  const [autoRotate, setAutoRotate] = useState<boolean>(true);
  const [wireframe, setWireframe] = useState<boolean>(false);
  const [customParts, setCustomParts] = useState<CustomPartSpec[]>([]);
  const [assetName, setAssetName] = useState<string>('Konsep Teknik 3D PT GENVAR WORLD');
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [statusMsg, setStatusMsg] = useState<string>('');

  useEffect(() => {
    setPreset(initialPreset);
  }, [initialPreset]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 400;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    const gl = renderer.getContext();
    const rendererInfo = String(gl?.getParameter(gl.RENDERER) || '');
    const isSoftwareGl = /SwiftShader|llvmpipe|Software/i.test(rendererInfo);

    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060f1f);
    scene.fog = new THREE.FogExp2(0x060f1f, 0.045);
    sceneRef.current = scene;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTex = pmrem.fromScene(roomEnv, 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(4.5, 3.2, 5.2);
    cameraRef.current = camera;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.0;
    controls.maxDistance = 18;
    controls.autoRotate = autoRotate;
    controls.autoRotateSpeed = 1.5;

    // 3-Point studio lighting + grid floor
    scene.add(new THREE.HemisphereLight(0xbfe0ff, 0x0b162c, 0.55));
    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.0);
    keyLight.position.set(5, 8, 6);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rimLight.position.set(-5, 4, -5);
    scene.add(rimLight);

    const grid = new THREE.GridHelper(16, 32, 0x1d4ed8, 0x132645);
    scene.add(grid);

    const palette = MATERIAL_PALETTES.find((p) => p.id === paletteId) || MATERIAL_PALETTES[0];
    const primaryMat = new THREE.MeshPhysicalMaterial({
      color: palette.color,
      metalness: palette.metalness,
      roughness: palette.roughness,
      clearcoat: 0.75,
      clearcoatRoughness: 0.15,
      wireframe,
    });
    const darkAlloyMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.7,
      roughness: 0.35,
      wireframe,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      metalness: 0.1,
      roughness: 0.08,
      transmission: 0.65,
      transparent: true,
      opacity: 0.82,
      wireframe,
    });
    const emissiveAccentMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.55,
      metalness: 0.5,
      roughness: 0.3,
      wireframe,
    });

    const assembly = buildCompositeAssembly(
      preset,
      primaryMat,
      darkAlloyMat,
      glassMat,
      emissiveAccentMat,
      explodeFactor
    );
    assembly.scale.setScalar(scale);

    // Custom added parts
    customParts.forEach((cp) => {
      let mesh: THREE.Mesh;
      if (cp.kind === 'wheel') {
        const g = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 20);
        g.rotateX(Math.PI / 2);
        mesh = new THREE.Mesh(g, darkAlloyMat);
      } else if (cp.kind === 'solar_wing') {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.65), primaryMat);
      } else if (cp.kind === 'sensor_pod') {
        mesh = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), emissiveAccentMat);
      } else {
        mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.3, 0.45), emissiveAccentMat);
      }
      mesh.position.set(cp.x, cp.y, cp.z);
      assembly.add(mesh);
    });

    scene.add(assembly);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 400;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      envTex.dispose();
      roomEnv.dispose();
      pmrem.dispose();
      primaryMat.dispose();
      darkAlloyMat.dispose();
      glassMat.dispose();
      emissiveAccentMat.dispose();
      renderer.dispose();
    };
  }, [preset, paletteId, scale, explodeFactor, autoRotate, wireframe, customParts]);

  const handleAddPart = (kind: CustomPartSpec['kind']) => {
    const idx = customParts.length;
    setCustomParts((prev) => [
      ...prev,
      {
        id: `${kind}-${Date.now()}`,
        kind,
        x: Number((((idx % 4) - 1.5) * 0.9).toFixed(2)),
        y: Number((1.2 + Math.floor(idx / 4) * 0.55).toFixed(2)),
        z: 1.05,
      },
    ]);
  };

  const handleSnapshot = () => {
    const renderer = rendererRef.current;
    if (!renderer) return;
    const dataUrl = renderer.domElement.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `genvar-3d-${preset}-${Date.now()}.png`;
    a.click();
    setStatusMsg('Snapshot 3D PNG diunduh.');
  };

  const handleExportObj = () => {
    const scene = sceneRef.current;
    if (!scene) return;
    const lines: string[] = [`# PT GENVAR WORLD 3D CAD EXPORT (${preset})`];
    let vOffset = 1;
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh && obj.geometry instanceof THREE.BufferGeometry) {
        const pos = obj.geometry.attributes.position;
        if (!pos) return;
        lines.push(`o ${obj.uuid.slice(0, 8)}`);
        const v = new THREE.Vector3();
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
          lines.push(`v ${v.x.toFixed(4)} ${v.y.toFixed(4)} ${v.z.toFixed(4)}`);
        }
        const index = obj.geometry.index;
        if (index) {
          for (let i = 0; i < index.count; i += 3) {
            lines.push(
              `f ${index.getX(i) + vOffset} ${index.getX(i + 1) + vOffset} ${
                index.getX(i + 2) + vOffset
              }`
            );
          }
        }
        vOffset += pos.count;
      }
    });
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `genvar-cad-${preset}.obj`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Model 3D diekspor ke format CAD .OBJ.');
  };

  const handleSaveCloud = async () => {
    if (!onSaveAsset) return;
    setSaving(true);
    setStatusMsg('');
    try {
      const thumb = rendererRef.current
        ? rendererRef.current.domElement.toDataURL('image/png')
        : '';
      await onSaveAsset({
        title: assetName.trim() || `Model 3D ${preset}`,
        modelPreset: preset,
        partsJson: customParts,
        materialConfigJson: { paletteId, scale, explodeFactor, wireframe },
        thumbnailData: thumb,
      });
      setStatusMsg('Model 3D CAD tersimpan ke database PostgreSQL PT GENVAR WORLD.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Gagal menyimpan aset 3D.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800 bg-[#081326] overflow-hidden shadow-xl">
      <div className="px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#0B1A33]">
        <div className="flex items-center gap-2">
          <Box className="w-4 h-4 text-cyan-400" />
          <h3 className="text-xs sm:text-sm font-bold text-white">{title}</h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setAutoRotate((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer flex items-center gap-1 ${
              autoRotate
                ? 'border-cyan-500 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <RotateCw className="w-3 h-3" />
            Putar
          </button>
          <button
            onClick={() => setWireframe((v) => !v)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer flex items-center gap-1 ${
              wireframe
                ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-300'
            }`}
          >
            <Layers className="w-3 h-3" />
            Wireframe
          </button>
          <button
            onClick={handleSnapshot}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer flex items-center gap-1"
          >
            <Camera className="w-3 h-3" />
            PNG
          </button>
          <button
            onClick={handleExportObj}
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800 cursor-pointer flex items-center gap-1"
          >
            <Download className="w-3 h-3" />
            .OBJ
          </button>
          <button
            onClick={() => setDockCollapsed((v) => !v)}
            className="px-2 py-1 rounded-lg text-[11px] border border-slate-700 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            title="Lipat / Buka Panel Kontrol"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* 3D WebGL Canvas Stage */}
      <div className="relative h-[340px] sm:h-[420px] w-full bg-[#060f1f]">
        <div ref={mountRef} className="w-full h-full" />
        <div className="pointer-events-none absolute top-3 left-3 rounded-lg bg-slate-950/75 border border-slate-800 px-2.5 py-1 text-[10px] text-slate-300">
          Seret untuk orbit · Scroll untuk zoom · Klik kanan untuk geser (Digital CAD Preview)
        </div>
      </div>

      {/* Collapsible Bottom Control Dock */}
      {!dockCollapsed && (
        <div className="p-4 border-t border-slate-800 bg-[#0B1A33] space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Model Teknik 3D
              </label>
              <select
                value={preset}
                onChange={(e) => setPreset(e.target.value as Engineering3DModelPreset)}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
              >
                {PRESET_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Material & Finishing PBR
              </label>
              <select
                value={paletteId}
                onChange={(e) => setPaletteId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white"
              >
                {MATERIAL_PALETTES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Skala Model: {scale.toFixed(2)}x
              </label>
              <input
                type="range"
                min={0.5}
                max={1.6}
                step={0.05}
                value={scale}
                onChange={(e) => setScale(Number(e.target.value))}
                className="w-full accent-cyan-400"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                Exploded View (Bongkar Komponen): {Math.round(explodeFactor * 100)}%
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={explodeFactor}
                onChange={(e) => setExplodeFactor(Number(e.target.value))}
                className="w-full accent-emerald-400"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-1">Tambah Komponen Rakitan:</span>
              <button
                onClick={() => handleAddPart('sensor_pod')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-cyan-200 cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Sensor
              </button>
              <button
                onClick={() => handleAddPart('solar_wing')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-emerald-200 cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Panel Surya
              </button>
              <button
                onClick={() => handleAddPart('battery_pack')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-200 cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Modul Baterai
              </button>
              <button
                onClick={() => handleAddPart('wheel')}
                className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer inline-flex items-center gap-1"
              >
                <Plus className="w-3 h-3" /> Roda
              </button>
              {customParts.length > 0 && (
                <button
                  onClick={() => setCustomParts([])}
                  className="px-2 py-1 rounded-lg border border-red-800/60 text-[11px] text-red-300 cursor-pointer"
                >
                  Reset Tambahan ({customParts.length})
                </button>
              )}
            </div>

            {onSaveAsset && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  placeholder="Nama proyek 3D..."
                  className="rounded-lg border border-slate-700 bg-[#071224] px-2.5 py-1.5 text-xs text-white w-44 sm:w-56"
                />
                <button
                  disabled={saving}
                  onClick={handleSaveCloud}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan 3D'}
                </button>
              </div>
            )}
          </div>

          {statusMsg && (
            <p className="text-[11px] text-emerald-300 font-medium">{statusMsg}</p>
          )}
        </div>
      )}
    </div>
  );
};
