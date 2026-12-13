import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export type StrategiSceneMode = 'campus' | 'boardroom' | 'golden_key' | 'network';

interface StrategiHq3DSceneProps {
  mode: StrategiSceneMode;
  onSelectMode?: (mode: StrategiSceneMode) => void;
}

export const StrategiHq3DScene: React.FC<StrategiHq3DSceneProps> = ({
  mode,
  onSelectMode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglError, setWebglError] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let frameId = 0;

    try {
      const width = container.clientWidth || 720;
      const height = container.clientHeight || 360;

      const scene = new THREE.Scene();
      scene.background = new THREE.Color(mode === 'network' ? 0x061228 : 0xf1f5f9);

      const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 150);
      if (mode === 'campus') {
        camera.position.set(11, 9, 12);
      } else if (mode === 'boardroom') {
        camera.position.set(6, 5.2, 7.5);
      } else if (mode === 'golden_key') {
        camera.position.set(0, 2.8, 6.8);
      } else {
        camera.position.set(0, 2.2, 6.2);
      }

      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setSize(width, height);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI * 0.48;
      controls.minDistance = 3.2;
      controls.maxDistance = 24;

      const ambient = new THREE.AmbientLight(0xffffff, mode === 'network' ? 0.5 : 0.75);
      scene.add(ambient);

      const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
      keyLight.position.set(10, 16, 10);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.width = 1024;
      keyLight.shadow.mapSize.height = 1024;
      scene.add(keyLight);

      const emeraldRim = new THREE.DirectionalLight(0x10b981, 0.55);
      emeraldRim.position.set(-8, 6, -8);
      scene.add(emeraldRim);

      const rootGroup = new THREE.Group();
      scene.add(rootGroup);

      const animatedNodes: Array<{ mesh: THREE.Object3D; baseY: number; phase: number }> = [];

      if (mode === 'campus') {
        // Base Corporate Plinth
        const plinth = new THREE.Mesh(
          new THREE.BoxGeometry(11.5, 0.5, 11.5),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.3 })
        );
        plinth.position.y = -0.25;
        plinth.receiveShadow = true;
        rootGroup.add(plinth);

        const courtyard = new THREE.Mesh(
          new THREE.BoxGeometry(10.8, 0.12, 10.8),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 })
        );
        courtyard.position.y = 0.06;
        courtyard.receiveShadow = true;
        rootGroup.add(courtyard);

        // PT GENVAR WORLD Main Glass HQ Tower
        const glassMat = new THREE.MeshPhysicalMaterial({
          color: 0x1d4ed8,
          metalness: 0.15,
          roughness: 0.12,
          transmission: 0.32,
          thickness: 0.6,
          clearcoat: 1.0,
        });
        const hqTower = new THREE.Mesh(new THREE.BoxGeometry(2.6, 5.4, 2.6), glassMat);
        hqTower.position.set(-0.5, 2.8, -0.5);
        hqTower.castShadow = true;
        rootGroup.add(hqTower);

        // Emerald Crown Roof
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(2.8, 0.25, 2.8),
          new THREE.MeshStandardMaterial({ color: 0x059669, metalness: 0.5, roughness: 0.25 })
        );
        crown.position.set(-0.5, 5.62, -0.5);
        rootGroup.add(crown);

        // Executive Terrace Wing
        const wing = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.0, 2.1), glassMat);
        wing.position.set(1.9, 1.6, -0.5);
        wing.castShadow = true;
        rootGroup.add(wing);

        // GJTV Broadcast Studio Wing + Antenna
        const gjtvWing = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 1.4, 2.2),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1 })
        );
        gjtvWing.position.set(-2.9, 0.82, 1.5);
        gjtvWing.castShadow = true;
        rootGroup.add(gjtvWing);

        const antenna = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.12, 1.9, 12),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, metalness: 0.8, roughness: 0.2 })
        );
        antenna.position.set(-3.2, 2.4, 1.5);
        rootGroup.add(antenna);

        // VAR ALAM NUSANTARA Stepped Rice Terrace Zone
        const terraceColors = [0x10b981, 0x059669, 0x34d399];
        for (let i = 0; i < 3; i++) {
          const step = new THREE.Mesh(
            new THREE.BoxGeometry(5.0 - i * 0.7, 0.28, 3.4 - i * 0.45),
            new THREE.MeshStandardMaterial({ color: terraceColors[i], roughness: 0.75 })
          );
          step.position.set(2.2 - i * 0.25, 0.22 + i * 0.26, 2.9 - i * 0.2);
          step.receiveShadow = true;
          rootGroup.add(step);
        }

        // River Water Ribbon
        const river = new THREE.Mesh(
          new THREE.BoxGeometry(4.4, 0.14, 0.55),
          new THREE.MeshPhysicalMaterial({ color: 0x38bdf8, roughness: 0.1, clearcoat: 1 })
        );
        river.position.set(2.2, 0.16, 4.65);
        rootGroup.add(river);

        // 5 Floating Roadmap Phase Pins around campus
        const pinColors = [0x1d4ed8, 0x059669, 0x0284c7, 0xd97706, 0x10b981];
        const pinCoords: Array<[number, number, number]> = [
          [-4.2, 1.8, -3.5],
          [-1.8, 2.4, 4.2],
          [1.6, 2.2, -3.8],
          [4.2, 2.7, -1.0],
          [4.0, 2.3, 3.2],
        ];
        pinCoords.forEach(([x, y, z], idx) => {
          const orb = new THREE.Mesh(
            new THREE.OctahedronGeometry(0.32, 0),
            new THREE.MeshStandardMaterial({
              color: pinColors[idx],
              emissive: pinColors[idx],
              emissiveIntensity: 0.28,
              metalness: 0.4,
              roughness: 0.2,
            })
          );
          orb.position.set(x, y, z);
          rootGroup.add(orb);
          animatedNodes.push({ mesh: orb, baseY: y, phase: idx * 1.1 });
        });
      } else if (mode === 'boardroom') {
        // Executive Round Table & Blue Stylized Leadership Figures
        const floor = new THREE.Mesh(
          new THREE.CylinderGeometry(5.5, 5.5, 0.2, 48),
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 })
        );
        floor.position.y = -0.1;
        floor.receiveShadow = true;
        rootGroup.add(floor);

        const table = new THREE.Mesh(
          new THREE.CylinderGeometry(2.5, 2.5, 0.18, 40),
          new THREE.MeshPhysicalMaterial({ color: 0x0f172a, clearcoat: 0.9, roughness: 0.2 })
        );
        table.position.y = 1.05;
        table.castShadow = true;
        rootGroup.add(table);

        // Holographic Core on Table
        const holo = new THREE.Mesh(
          new THREE.IcosahedronGeometry(0.55, 1),
          new THREE.MeshStandardMaterial({
            color: 0x10b981,
            wireframe: true,
            emissive: 0x059669,
            emissiveIntensity: 0.6,
          })
        );
        holo.position.y = 1.85;
        rootGroup.add(holo);
        animatedNodes.push({ mesh: holo, baseY: 1.85, phase: 0 });

        const figMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35, metalness: 0.2 });
        const headMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.25, metalness: 0.3 });
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * Math.PI * 2;
          const r = 3.25;
          const figGroup = new THREE.Group();
          const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.95, 16), figMat);
          torso.position.y = 1.1;
          const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 16), headMat);
          head.position.y = 1.78;
          figGroup.add(torso, head);
          figGroup.position.set(Math.cos(angle) * r, 0, Math.sin(angle) * r);
          figGroup.lookAt(0, 0, 0);
          rootGroup.add(figGroup);
        }
      } else if (mode === 'golden_key') {
        // 3D Golden Key Centerpiece ("KUNCI SUKSES UNTUK SEMUA")
        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(1.8, 2.2, 0.45, 36),
          new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.3, metalness: 0.5 })
        );
        pedestal.position.y = -1.2;
        rootGroup.add(pedestal);

        const goldMat = new THREE.MeshStandardMaterial({
          color: 0xf59e0b,
          metalness: 0.92,
          roughness: 0.16,
          emissive: 0x78350f,
          emissiveIntensity: 0.2,
        });

        const keyGroup = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.18, 20, 48), goldMat);
        ring.position.x = -1.35;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.8, 20), goldMat);
        shaft.rotation.z = Math.PI / 2;
        shaft.position.x = 0.7;
        const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.55, 0.2), goldMat);
        tooth1.position.set(1.5, -0.32, 0);
        const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.4, 0.2), goldMat);
        tooth2.position.set(1.9, -0.25, 0);

        const emeraldGem = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.32, 0),
          new THREE.MeshPhysicalMaterial({ color: 0x10b981, metalness: 0.1, roughness: 0.05, clearcoat: 1 })
        );
        emeraldGem.position.x = -1.35;

        keyGroup.add(ring, shaft, tooth1, tooth2, emeraldGem);
        keyGroup.position.y = 0.55;
        rootGroup.add(keyGroup);
        animatedNodes.push({ mesh: keyGroup, baseY: 0.55, phase: 0 });
      } else {
        // 3D International Network Globe
        const globe = new THREE.Mesh(
          new THREE.SphereGeometry(1.9, 40, 40),
          new THREE.MeshPhysicalMaterial({
            color: 0x0b2e59,
            roughness: 0.35,
            metalness: 0.2,
            clearcoat: 0.5,
          })
        );
        rootGroup.add(globe);

        const wire = new THREE.Mesh(
          new THREE.SphereGeometry(1.94, 24, 18),
          new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.25 })
        );
        rootGroup.add(wire);

        const orbitRing = new THREE.Mesh(
          new THREE.TorusGeometry(2.65, 0.03, 12, 64),
          new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.5 })
        );
        orbitRing.rotation.x = Math.PI * 0.38;
        rootGroup.add(orbitRing);

        const hubs: Array<[number, number, number]> = [
          [1.6, 0.2, 1.0],
          [0.9, 1.3, 1.1],
          [-1.2, 1.1, 1.0],
          [-0.2, -0.9, 1.65],
          [1.2, -0.7, -1.25],
        ];
        hubs.forEach(([x, y, z], idx) => {
          const pin = new THREE.Mesh(
            new THREE.SphereGeometry(0.11, 12, 12),
            new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xf59e0b : 0x10b981, emissive: 0x10b981 })
          );
          pin.position.set(x, y, z);
          rootGroup.add(pin);
        });
        animatedNodes.push({ mesh: rootGroup, baseY: 0, phase: 0 });
      }

      const clock = new THREE.Clock();
      const animate = () => {
        frameId = requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        if (mode === 'campus') {
          rootGroup.rotation.y = Math.sin(t * 0.18) * 0.18;
        } else if (mode === 'golden_key') {
          animatedNodes.forEach((n) => {
            n.mesh.rotation.y = t * 0.7;
            n.mesh.position.y = n.baseY + Math.sin(t * 1.8) * 0.12;
          });
        } else if (mode === 'network') {
          rootGroup.rotation.y = t * 0.22;
        } else {
          animatedNodes.forEach((n) => {
            n.mesh.rotation.y = t * 0.8;
            n.mesh.position.y = n.baseY + Math.sin(t * 2 + n.phase) * 0.08;
          });
        }
        controls.update();
        renderer?.render(scene, camera);
      };
      animate();

      const handleResize = () => {
        if (!container || !renderer) return;
        const w = container.clientWidth || 720;
        const h = container.clientHeight || 360;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      };
      window.addEventListener('resize', handleResize);

      return () => {
        window.removeEventListener('resize', handleResize);
        cancelAnimationFrame(frameId);
        controls.dispose();
        pmrem.dispose();
        renderer?.dispose();
      };
    } catch {
      setWebglError(true);
    }
  }, [mode]);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
            Interactive 3D Corporate Command Diorama
          </p>
          <p className="text-xs text-slate-600">
            Seret untuk memutar · Gulir untuk memperbesar arsitektur PT GENVAR WORLD
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'campus', label: 'Gedung HQ 3D' },
              { id: 'boardroom', label: 'Meja Strategi' },
              { id: 'golden_key', label: 'Kunci Sukses 3D' },
              { id: 'network', label: 'Jaringan Global' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => onSelectMode?.(item.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === item.id
                  ? 'bg-blue-700 text-white'
                  : 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {webglError ? (
        <div className="h-[340px] flex items-center justify-center bg-slate-100 text-slate-700 p-6 text-center">
          <p className="text-sm font-medium">
            Pratinjau 3D WebGL sedang tidak tersedia di browser ini. Gunakan gambar arsitektur resmi di samping.
          </p>
        </div>
      ) : (
        <div ref={containerRef} className="w-full h-[340px] sm:h-[380px] cursor-grab active:cursor-grabbing" />
      )}
    </div>
  );
};
