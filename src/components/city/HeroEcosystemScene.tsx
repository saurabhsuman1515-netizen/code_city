'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';

interface MiniBuilding {
  pos: [number, number, number];
  size: [number, number, number];
  color: string;
  goldTop?: boolean;
}

function TreeCitySculpture({
  reducedMotion,
  isMobile,
}: {
  reducedMotion: boolean;
  isMobile: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const pulseRef = useRef<THREE.Mesh>(null);

  const buildings = useMemo<MiniBuilding[]>(() => {
    const items: MiniBuilding[] = [];
    const layout = [
      // Central emerald grove district
      { cx: 0, cz: 0, count: 9, color: '#2BA870', hScale: 1.5 },
      // Auth terracotta hotspot district
      { cx: -3.2, cz: -1.4, count: 6, color: '#C96A42', hScale: 1.15 },
      // Database cyan/emerald district
      { cx: 3.1, cz: -1.2, count: 6, color: '#4BA6A8', hScale: 1.25 },
      // Payments healthy district
      { cx: -2.2, cz: 2.6, count: 5, color: '#2BA870', hScale: 0.9 },
      // API sage district
      { cx: 2.6, cz: 2.5, count: 5, color: '#6DA87E', hScale: 1.05 },
    ];

    let seed = 9183;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    layout.forEach((d, di) => {
      for (let i = 0; i < d.count; i++) {
        const angle = (i / d.count) * Math.PI * 2 + di * 0.4;
        const r = i === 0 ? 0 : 0.72 + rand() * 0.78;
        const h = (0.7 + Math.pow(rand(), 0.9) * 2.1) * d.hScale;
        const w = 0.36 + rand() * 0.24;
        const isCritical = di === 1 && i === 0;
        items.push({
          pos: [d.cx + Math.cos(angle) * r, h / 2, d.cz + Math.sin(angle) * r],
          size: [w, h, w],
          color: isCritical ? '#C94A4A' : d.color,
          goldTop: i === 0 && !isCritical,
        });
      }
    });
    return items;
  }, []);

  // Organic branch-like road curves linking districts back to the central root core
  const roadGeometries = useMemo(() => {
    const targets: [number, number][] = [
      [-3.2, -1.4],
      [3.1, -1.2],
      [-2.2, 2.6],
      [2.6, 2.5],
    ];
    return targets.map(([x, z]) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.04, 0),
        new THREE.Vector3(x * 0.45, 0.08, z * 0.52 + 0.3),
        new THREE.Vector3(x, 0.04, z),
      ]);
      return new THREE.TubeGeometry(curve, 24, 0.04, 6, false);
    });
  }, []);
  const visibleBuildings = isMobile
    ? buildings.filter((_, index) => index % 2 === 0)
    : buildings;

  useFrame((state, delta) => {
    if (!reducedMotion && groupRef.current) {
      groupRef.current.rotation.y += delta * 0.07;
    }
    if (!reducedMotion && pulseRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 1.4) * 0.05;
      pulseRef.current.scale.set(s, s, 1);
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.85, 0]}>
      {/* Base botanical terrace */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <cylinderGeometry args={[5.4, 5.65, 0.1, 48]} />
        <meshStandardMaterial color="#0A120E" roughness={0.85} metalness={0.2} />
      </mesh>
      <mesh ref={pulseRef} position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.15, 5.26, 72]} />
        <meshBasicMaterial color="#1F9D68" transparent opacity={0.32} />
      </mesh>

      {/* Branch-like dependency roads */}
      {roadGeometries.map((geo, i) => (
        <mesh key={i} geometry={geo}>
          <meshStandardMaterial
            color="#4BA6A8"
            emissive="#1C5E61"
            emissiveIntensity={0.65}
            roughness={0.4}
          />
        </mesh>
      ))}

      {/* District buildings */}
      {visibleBuildings.map((b, i) => (
        <group key={i} position={b.pos}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={b.size} />
            <meshStandardMaterial
              color={b.color}
              roughness={0.45}
              metalness={0.28}
              emissive={b.color}
              emissiveIntensity={0.14}
            />
          </mesh>
          {b.goldTop && (
            <mesh position={[0, b.size[1] / 2 + 0.05, 0]}>
              <boxGeometry args={[b.size[0] * 0.85, 0.07, b.size[2] * 0.85]} />
              <meshStandardMaterial
                color="#D4A853"
                emissive="#A87F2E"
                emissiveIntensity={0.75}
                roughness={0.25}
              />
            </mesh>
          )}
        </group>
      ))}

      {/* Central subtle living canopy spire symbolizing Tree -> City unity */}
      <mesh position={[0, 4.15, 0]}>
        <octahedronGeometry args={[0.22, 0]} />
        <meshStandardMaterial
          color="#34C785"
          emissive="#34C785"
          emissiveIntensity={1.1}
        />
      </mesh>
    </group>
  );
}

export function HeroEcosystemScene({
  isMobile = false,
  mobileInteracting = false,
  reducedMotion = false,
}: {
  isMobile?: boolean;
  mobileInteracting?: boolean;
  reducedMotion?: boolean;
}) {
  const [pixelRatio, setPixelRatio] = useState(1);

  useEffect(() => {
    setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
  }, [isMobile]);

  return (
    <Canvas
      dpr={pixelRatio}
      camera={{ position: [6.8, 5.4, 7.2], fov: 36 }}
      gl={{ antialias: !isMobile, alpha: true }}
      shadows={!isMobile}
      className="h-full w-full"
      style={{ touchAction: isMobile && mobileInteracting ? 'none' : 'pan-y' }}
      aria-hidden="true"
    >
      <ambientLight intensity={0.42} color="#B8D4C5" />
      <directionalLight
        position={[6, 10, 5]}
        intensity={1.35}
        color="#EEF6F1"
        castShadow={!isMobile}
      />
      <pointLight position={[-4, 4, -3]} intensity={1.4} color="#34C785" distance={14} />
      <pointLight position={[4, 3, 4]} intensity={0.8} color="#D4A853" distance={12} />
      <TreeCitySculpture reducedMotion={reducedMotion} isMobile={isMobile} />
      <OrbitControls
        enableRotate={!isMobile || mobileInteracting}
        enableZoom={false}
        enablePan={false}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI / 2.25}
      />
    </Canvas>
  );
}
