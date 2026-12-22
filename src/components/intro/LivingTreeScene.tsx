'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';

interface LivingTreeSceneProps {
  elapsedRef: React.MutableRefObject<number>;
  simplified?: boolean;
  onPhaseChange?: (phase: 'tree' | 'butterflies' | 'landing' | 'reveal' | 'done') => void;
}

interface BranchSpec {
  points: THREE.Vector3[];
  radiusBottom: number;
  radiusTop: number;
}

interface ButterflyConfig {
  id: number;
  start: THREE.Vector3;
  mid1: THREE.Vector3;
  mid2: THREE.Vector3;
  perch: THREE.Vector3;
  delay: number;
  duration: number;
  flapSpeed: number;
  wingColor: string;
  accentColor: string;
  scale: number;
}

const BUTTERFLY_PALETTE = [
  { wing: '#34C785', accent: '#B8F5D4' }, // Emerald Morpho
  { wing: '#4BA6A8', accent: '#A8EFEF' }, // Calm Cyan Glasswing
  { wing: '#D4A853', accent: '#F5DFAA' }, // Warm Gold Swallowtail
  { wing: '#E07A5F', accent: '#F9C6B4' }, // Terracotta Monarch
  { wing: '#5EC4A0', accent: '#C6F7E2' }, // Mint Jewel
  { wing: '#9EC97F', accent: '#E4F5CE' }, // Sage Leafwing
  { wing: '#E4C16B', accent: '#FFF1C2' }, // Sunlit Amber
];

function createTaperedBranchGeometry(
  curve: THREE.CatmullRomCurve3,
  radiusBottom: number,
  radiusTop: number,
  tubularSegments = 16,
  radialSegments = 7
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const r = radiusBottom + (radiusTop - radiusBottom) * Math.pow(t, 0.85);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const vx = p.x + r * (cos * N.x + sin * B.x);
      const vy = p.y + r * (cos * N.y + sin * B.y);
      const vz = p.z + r * (cos * N.z + sin * B.z);
      positions.push(vx, vy, vz);
      uvs.push(t, j / radialSegments);
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function ProceduralTree({
  elapsedRef,
  simplified,
}: {
  elapsedRef: React.MutableRefObject<number>;
  simplified: boolean;
}) {
  const leavesRef = useRef<THREE.InstancedMesh>(null);
  const firefliesRef = useRef<THREE.Points>(null);
  const coreLightRef = useRef<THREE.PointLight>(null);
  const rimLightRef = useRef<THREE.PointLight>(null);
  const groupRef = useRef<THREE.Group>(null);

  const { branches, leafMatrices, leafColors, fireflyPositions } = useMemo(() => {
    const specs: BranchSpec[] = [
      // Trunk
      {
        points: [
          new THREE.Vector3(0, -2.8, 0),
          new THREE.Vector3(0.08, -1.2, -0.05),
          new THREE.Vector3(-0.06, 0.25, 0.08),
          new THREE.Vector3(0.02, 1.35, 0),
        ],
        radiusBottom: 0.44,
        radiusTop: 0.16,
      },
      // Roots grounding the ecosystem
      {
        points: [
          new THREE.Vector3(-0.18, -2.2, 0.06),
          new THREE.Vector3(-0.85, -2.65, 0.45),
          new THREE.Vector3(-1.55, -2.85, 0.72),
        ],
        radiusBottom: 0.17,
        radiusTop: 0.03,
      },
      {
        points: [
          new THREE.Vector3(0.18, -2.15, -0.06),
          new THREE.Vector3(0.88, -2.62, -0.35),
          new THREE.Vector3(1.62, -2.84, -0.58),
        ],
        radiusBottom: 0.16,
        radiusTop: 0.03,
      },
      {
        points: [
          new THREE.Vector3(0.05, -2.2, 0.18),
          new THREE.Vector3(0.35, -2.68, 0.92),
          new THREE.Vector3(0.55, -2.84, 1.48),
        ],
        radiusBottom: 0.13,
        radiusTop: 0.025,
      },
      {
        points: [
          new THREE.Vector3(-0.08, -2.2, -0.18),
          new THREE.Vector3(-0.52, -2.66, -0.82),
          new THREE.Vector3(-0.98, -2.84, -1.25),
        ],
        radiusBottom: 0.13,
        radiusTop: 0.025,
      },
      // Primary branches (folders)
      {
        points: [
          new THREE.Vector3(-0.04, 0.2, 0.04),
          new THREE.Vector3(-0.95, 0.85, 0.35),
          new THREE.Vector3(-1.95, 1.38, 0.55),
          new THREE.Vector3(-2.55, 1.72, 0.38),
        ],
        radiusBottom: 0.14,
        radiusTop: 0.028,
      },
      {
        points: [
          new THREE.Vector3(0.04, 0.35, -0.02),
          new THREE.Vector3(1.02, 0.95, -0.25),
          new THREE.Vector3(2.05, 1.48, -0.45),
          new THREE.Vector3(2.68, 1.9, -0.2),
        ],
        radiusBottom: 0.14,
        radiusTop: 0.026,
      },
      {
        points: [
          new THREE.Vector3(0.02, 0.65, 0.08),
          new THREE.Vector3(0.65, 1.35, 0.88),
          new THREE.Vector3(1.38, 2.02, 1.38),
          new THREE.Vector3(1.88, 2.38, 1.55),
        ],
        radiusBottom: 0.11,
        radiusTop: 0.024,
      },
      {
        points: [
          new THREE.Vector3(-0.04, 0.78, -0.06),
          new THREE.Vector3(-0.78, 1.45, -0.78),
          new THREE.Vector3(-1.42, 2.15, -1.18),
        ],
        radiusBottom: 0.11,
        radiusTop: 0.024,
      },
      {
        points: [
          new THREE.Vector3(0.02, 1.05, 0.0),
          new THREE.Vector3(0.18, 1.92, 0.15),
          new THREE.Vector3(-0.08, 2.72, -0.08),
          new THREE.Vector3(0.12, 3.22, 0.06),
        ],
        radiusBottom: 0.12,
        radiusTop: 0.024,
      },
      // Secondary sub-branches
      {
        points: [
          new THREE.Vector3(-0.95, 0.85, 0.35),
          new THREE.Vector3(-1.45, 1.62, -0.15),
          new THREE.Vector3(-1.72, 2.25, -0.35),
        ],
        radiusBottom: 0.075,
        radiusTop: 0.018,
      },
      {
        points: [
          new THREE.Vector3(1.02, 0.95, -0.25),
          new THREE.Vector3(1.48, 1.68, 0.42),
          new THREE.Vector3(1.85, 2.18, 0.68),
        ],
        radiusBottom: 0.075,
        radiusTop: 0.018,
      },
      {
        points: [
          new THREE.Vector3(-0.55, 1.32, 0.18),
          new THREE.Vector3(-1.12, 2.1, 0.88),
          new THREE.Vector3(-1.48, 2.65, 1.05),
        ],
        radiusBottom: 0.065,
        radiusTop: 0.016,
      },
      {
        points: [
          new THREE.Vector3(0.15, 1.78, 0.08),
          new THREE.Vector3(0.92, 2.48, -0.58),
          new THREE.Vector3(1.32, 2.9, -0.78),
        ],
        radiusBottom: 0.065,
        radiusTop: 0.016,
      },
    ];

    const builtBranches = specs.map((s) =>
      createTaperedBranchGeometry(
        new THREE.CatmullRomCurve3(s.points),
        s.radiusBottom,
        s.radiusTop
      )
    );

    // Deterministic seeded PRNG for reproducible lush canopy
    let seed = 4219;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const canopyCenters = [
      new THREE.Vector3(-2.35, 1.65, 0.42),
      new THREE.Vector3(-1.68, 2.25, -0.28),
      new THREE.Vector3(-1.35, 2.6, 0.92),
      new THREE.Vector3(-1.15, 2.08, -1.05),
      new THREE.Vector3(2.42, 1.82, -0.26),
      new THREE.Vector3(1.72, 2.15, 0.58),
      new THREE.Vector3(1.62, 2.34, 1.38),
      new THREE.Vector3(1.18, 2.82, -0.68),
      new THREE.Vector3(0.05, 3.12, 0.05),
      new THREE.Vector3(-0.35, 2.65, 0.25),
      new THREE.Vector3(0.55, 2.52, -0.18),
      new THREE.Vector3(0.0, 2.15, 0.65),
      new THREE.Vector3(0.0, 1.9, -0.75),
    ];

    const leafCount = simplified ? 210 : 420;
    const matrices: THREE.Matrix4[] = [];
    const colors: THREE.Color[] = [];
    const palette = ['#176946', '#1F9D68', '#2BA870', '#34C785', '#4BA6A8', '#7CC79B', '#D4A853'];
    const dummy = new THREE.Object3D();

    for (let i = 0; i < leafCount; i++) {
      const center = canopyCenters[i % canopyCenters.length];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const radius = 0.25 + Math.pow(rand(), 0.72) * 1.05;

      dummy.position.set(
        center.x + radius * Math.sin(phi) * Math.cos(theta) * 1.25,
        center.y + radius * Math.cos(phi) * 0.62,
        center.z + radius * Math.sin(phi) * Math.sin(theta)
      );
      dummy.rotation.set(rand() * Math.PI, rand() * Math.PI, rand() * Math.PI);
      const s = 0.09 + rand() * 0.12;
      dummy.scale.set(s * 1.35, s * 0.52, s);
      dummy.updateMatrix();
      matrices.push(dummy.matrix.clone());

      // Rare warm golden highlight leaves represent critical/entry files
      const colorHex =
        rand() > 0.93 ? palette[6] : palette[Math.floor(rand() * 6)];
      colors.push(new THREE.Color(colorHex));
    }

    const ffCount = simplified ? 28 : 60;
    const ffPos = new Float32Array(ffCount * 3);
    for (let i = 0; i < ffCount; i++) {
      ffPos[i * 3] = (rand() - 0.5) * 9.5;
      ffPos[i * 3 + 1] = -2.2 + rand() * 6.5;
      ffPos[i * 3 + 2] = (rand() - 0.5) * 6.5;
    }

    return {
      branches: builtBranches,
      leafMatrices: matrices,
      leafColors: colors,
      fireflyPositions: ffPos,
    };
  }, [simplified]);

  useEffect(() => {
    const mesh = leavesRef.current;
    if (!mesh) return;
    leafMatrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, leafColors[i]);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;

    return () => {
      branches.forEach((g) => g.dispose());
    };
  }, [branches, leafMatrices, leafColors]);

  useFrame((_, delta) => {
    const t = elapsedRef.current;
    // Timeline reveal: 0-1s gradual illumination, 3-4s brighter climax
    const introGlow = Math.min(1, t / 1.05);
    const climaxBoost = t > 2.8 ? Math.min(1, (t - 2.8) / 1.1) : 0;

    if (coreLightRef.current) {
      coreLightRef.current.intensity = 1.4 * introGlow + climaxBoost * 4.2;
    }
    if (rimLightRef.current) {
      rimLightRef.current.intensity = 0.8 * introGlow + climaxBoost * 1.4;
    }
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * 0.05;
    }
    if (firefliesRef.current) {
      firefliesRef.current.rotation.y = t * 0.045;
      firefliesRef.current.position.y = Math.sin(t * 0.8) * 0.16;
    }
  });

  return (
    <group ref={groupRef} position={[0, -0.35, 0]}>
      <pointLight
        ref={coreLightRef}
        position={[0, 2.0, 0.8]}
        color="#34C785"
        intensity={0}
        distance={14}
        decay={1.8}
      />
      <pointLight
        ref={rimLightRef}
        position={[-2.8, 3.2, -1.5]}
        color="#D4A853"
        intensity={0}
        distance={12}
        decay={2}
      />

      {/* Organic branches */}
      {branches.map((geo, i) => (
        <mesh key={i} geometry={geo} castShadow receiveShadow>
          <meshStandardMaterial
            color={i === 0 ? '#1A241E' : '#202E25'}
            roughness={0.86}
            metalness={0.08}
            emissive="#0C261A"
            emissiveIntensity={0.45}
          />
        </mesh>
      ))}

      {/* Instanced luminous emerald & gold leaves */}
      <instancedMesh
        ref={leavesRef}
        args={[undefined, undefined, leafMatrices.length]}
        castShadow
      >
        <octahedronGeometry args={[1, 0]} />
        <meshStandardMaterial
          roughness={0.42}
          metalness={0.14}
          emissive="#145A3B"
          emissiveIntensity={0.62}
        />
      </instancedMesh>

      {/* Atmospheric spores / forest light motes */}
      <points ref={firefliesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[fireflyPositions, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#7CE5B1"
          size={0.065}
          transparent
          opacity={0.72}
          sizeAttenuation
          depthWrite={false}
        />
      </points>

      {/* Forest floor dark mirror disk */}
      <mesh position={[0, -2.86, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[7.5, 48]} />
        <meshStandardMaterial
          color="#070D0A"
          roughness={0.78}
          metalness={0.22}
        />
      </mesh>
      <mesh position={[0, -2.84, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.65, 2.55, 64]} />
        <meshBasicMaterial
          color="#1F9D68"
          transparent
          opacity={0.14}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}

function Butterfly({
  config,
  elapsedRef,
}: {
  config: ButterflyConfig;
  elapsedRef: React.MutableRefObject<number>;
}) {
  const rootRef = useRef<THREE.Group>(null);
  const leftWingRef = useRef<THREE.Group>(null);
  const rightWingRef = useRef<THREE.Group>(null);

  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3([
        config.start,
        config.mid1,
        config.mid2,
        config.perch,
      ]),
    [config]
  );

  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const tempNext = useMemo(() => new THREE.Vector3(), []);

  useFrame(() => {
    const root = rootRef.current;
    const lw = leftWingRef.current;
    const rw = rightWingRef.current;
    if (!root || !lw || !rw) return;

    const t = elapsedRef.current;
    if (t < config.delay) {
      root.visible = false;
      return;
    }
    root.visible = true;

    const localTime = t - config.delay;
    const progress = Math.min(1, localTime / config.duration);
    // Smooth ease-in-out curve for graceful deceleration into landing
    const eased =
      progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;

    curve.getPointAt(eased, tempPos);

    // Subtle circling orbit before final perch between 65%-95% of flight
    if (progress > 0.6 && progress < 1) {
      const orbitFade = Math.sin(((progress - 0.6) / 0.4) * Math.PI);
      const angle = (localTime * 4.5 + config.id) * 1.1;
      tempPos.x += Math.cos(angle) * 0.28 * orbitFade;
      tempPos.y += Math.sin(angle * 1.4) * 0.14 * orbitFade;
      tempPos.z += Math.sin(angle) * 0.28 * orbitFade;
    }

    root.position.copy(tempPos);

    if (progress < 0.995) {
      curve.getPointAt(Math.min(1, eased + 0.02), tempNext);
      root.lookAt(tempNext);
    } else {
      // Gently align when perched
      root.rotation.set(-0.22, config.id * 1.1, 0.08);
    }

    // Wings flap rapidly in flight, then breathe softly when perched
    const isPerched = progress >= 1;
    const flapFreq = isPerched ? 2.4 : config.flapSpeed;
    const flapAmp = isPerched ? 0.28 : 0.92;
    const flapOffset = isPerched ? 0.45 : 0.1;
    const angle =
      Math.sin(t * flapFreq + config.id * 1.7) * flapAmp + flapOffset;

    lw.rotation.z = angle;
    rw.rotation.z = -angle;
  });

  return (
    <group ref={rootRef} scale={config.scale} visible={false}>
      {/* Delicate body */}
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <capsuleGeometry args={[0.022, 0.18, 4, 6]} />
        <meshStandardMaterial color="#18221D" roughness={0.6} />
      </mesh>
      {/* Left wing */}
      <group ref={leftWingRef} position={[-0.015, 0, 0]}>
        <mesh position={[-0.14, 0.01, 0.04]} rotation={[-Math.PI / 2, 0, 0.28]}>
          <circleGeometry args={[0.145, 7]} />
          <meshStandardMaterial
            color={config.wingColor}
            emissive={config.wingColor}
            emissiveIntensity={0.7}
            side={THREE.DoubleSide}
            transparent
            opacity={0.92}
            roughness={0.35}
          />
        </mesh>
        <mesh position={[-0.095, 0, -0.09]} rotation={[-Math.PI / 2, 0, -0.35]}>
          <circleGeometry args={[0.095, 6]} />
          <meshStandardMaterial
            color={config.accentColor}
            emissive={config.wingColor}
            emissiveIntensity={0.45}
            side={THREE.DoubleSide}
            transparent
            opacity={0.86}
          />
        </mesh>
      </group>
      {/* Right wing */}
      <group ref={rightWingRef} position={[0.015, 0, 0]}>
        <mesh position={[0.14, 0.01, 0.04]} rotation={[-Math.PI / 2, 0, -0.28]}>
          <circleGeometry args={[0.145, 7]} />
          <meshStandardMaterial
            color={config.wingColor}
            emissive={config.wingColor}
            emissiveIntensity={0.7}
            side={THREE.DoubleSide}
            transparent
            opacity={0.92}
            roughness={0.35}
          />
        </mesh>
        <mesh position={[0.095, 0, -0.09]} rotation={[-Math.PI / 2, 0, 0.35]}>
          <circleGeometry args={[0.095, 6]} />
          <meshStandardMaterial
            color={config.accentColor}
            emissive={config.wingColor}
            emissiveIntensity={0.45}
            side={THREE.DoubleSide}
            transparent
            opacity={0.86}
          />
        </mesh>
      </group>
    </group>
  );
}

function IntroDirector({
  elapsedRef,
  onPhaseChange,
}: {
  elapsedRef: React.MutableRefObject<number>;
  onPhaseChange?: (phase: 'tree' | 'butterflies' | 'landing' | 'reveal' | 'done') => void;
}) {
  const { camera } = useThree();
  const lastPhaseRef = useRef<string>('');

  useFrame((_, delta) => {
    const clampedDelta = Math.min(delta, 0.05);
    elapsedRef.current += clampedDelta;
    const t = elapsedRef.current;

    // Cinematic smooth dolly toward the glowing living tree canopy
    const dolly = t > 2.6 ? Math.min(1, (t - 2.6) / 1.8) : 0;
    const easedDolly = dolly * dolly * (3 - 2 * dolly);
    camera.position.x = Math.sin(t * 0.25) * 0.55 * (1 - easedDolly);
    camera.position.y = 0.85 + Math.sin(t * 0.18) * 0.18 + easedDolly * 1.1;
    camera.position.z = 8.4 - easedDolly * 4.5;
    camera.lookAt(0, 1.05 + easedDolly * 0.45, 0);

    let phase: 'tree' | 'butterflies' | 'landing' | 'reveal' | 'done' = 'tree';
    if (t >= 7.25) phase = 'done';
    else if (t >= 5.85) phase = 'reveal';
    else if (t >= 2.0) phase = 'landing';
    else if (t >= 0.85) phase = 'butterflies';

    if (phase !== lastPhaseRef.current) {
      lastPhaseRef.current = phase;
      onPhaseChange?.(phase);
    }
  });

  return null;
}

export function LivingTreeScene({
  elapsedRef,
  simplified = false,
  onPhaseChange,
}: LivingTreeSceneProps) {
  const butterflies = useMemo<ButterflyConfig[]>(() => {
    const raw: Array<Omit<ButterflyConfig, 'wingColor' | 'accentColor'>> = [
      {
        id: 0,
        start: new THREE.Vector3(-6.2, 2.2, 3.2),
        mid1: new THREE.Vector3(-3.4, 2.8, 1.6),
        mid2: new THREE.Vector3(-2.6, 1.9, 1.0),
        perch: new THREE.Vector3(-2.15, 1.55, 0.55),
        delay: 0.72,
        duration: 1.75,
        flapSpeed: 18,
        scale: 0.92,
      },
      {
        id: 1,
        start: new THREE.Vector3(6.4, 3.0, 2.6),
        mid1: new THREE.Vector3(3.6, 2.4, 1.3),
        mid2: new THREE.Vector3(2.8, 2.1, 0.5),
        perch: new THREE.Vector3(2.22, 1.78, -0.18),
        delay: 0.85,
        duration: 1.85,
        flapSpeed: 16,
        scale: 1.0,
      },
      {
        id: 2,
        start: new THREE.Vector3(-4.8, 4.6, -1.2),
        mid1: new THREE.Vector3(-2.2, 3.9, 0.8),
        mid2: new THREE.Vector3(-1.1, 2.9, 0.7),
        perch: new THREE.Vector3(-1.45, 2.38, 0.82),
        delay: 0.95,
        duration: 1.7,
        flapSpeed: 21,
        scale: 0.86,
      },
      {
        id: 3,
        start: new THREE.Vector3(5.2, 0.2, 4.0),
        mid1: new THREE.Vector3(2.8, 1.4, 2.6),
        mid2: new THREE.Vector3(1.9, 2.2, 1.8),
        perch: new THREE.Vector3(1.48, 2.18, 1.25),
        delay: 1.05,
        duration: 1.65,
        flapSpeed: 19,
        scale: 0.95,
      },
      {
        id: 4,
        start: new THREE.Vector3(0.4, 5.4, 3.5),
        mid1: new THREE.Vector3(0.8, 4.0, 1.8),
        mid2: new THREE.Vector3(0.35, 3.4, 0.65),
        perch: new THREE.Vector3(0.08, 3.05, 0.12),
        delay: 1.12,
        duration: 1.68,
        flapSpeed: 17,
        scale: 0.88,
      },
      {
        id: 5,
        start: new THREE.Vector3(-5.8, -0.4, 2.2),
        mid1: new THREE.Vector3(-2.8, 0.9, 1.6),
        mid2: new THREE.Vector3(-1.95, 1.95, -0.15),
        perch: new THREE.Vector3(-1.62, 2.1, -0.25),
        delay: 1.18,
        duration: 1.72,
        flapSpeed: 20,
        scale: 0.82,
      },
      {
        id: 6,
        start: new THREE.Vector3(5.6, 4.2, -2.0),
        mid1: new THREE.Vector3(2.8, 3.4, -0.8),
        mid2: new THREE.Vector3(1.75, 2.95, -0.5),
        perch: new THREE.Vector3(1.18, 2.74, -0.62),
        delay: 1.25,
        duration: 1.65,
        flapSpeed: 18,
        scale: 0.84,
      },
    ];

    const count = simplified ? 4 : raw.length;
    return raw.slice(0, count).map((cfg, i) => ({
      ...cfg,
      wingColor: BUTTERFLY_PALETTE[i % BUTTERFLY_PALETTE.length].wing,
      accentColor: BUTTERFLY_PALETTE[i % BUTTERFLY_PALETTE.length].accent,
    }));
  }, [simplified]);

  return (
    <Canvas
      dpr={simplified ? [1, 1.35] : [1, 2]}
      camera={{ position: [0, 0.85, 8.4], fov: 42, near: 0.1, far: 60 }}
      gl={{ antialias: true, powerPreference: 'high-performance', alpha: false }}
      shadows={!simplified}
      className="h-full w-full"
    >
      <color attach="background" args={['#040706']} />
      <fog attach="fog" args={['#040706', 8.5, 20]} />
      <ambientLight intensity={0.28} color="#8CC7A7" />
      <directionalLight
        position={[3.5, 7, 4]}
        intensity={1.15}
        color="#DCEEE4"
        castShadow={!simplified}
      />
      <IntroDirector elapsedRef={elapsedRef} onPhaseChange={onPhaseChange} />
      <ProceduralTree elapsedRef={elapsedRef} simplified={simplified} />
      {butterflies.map((b) => (
        <Butterfly key={b.id} config={b} elapsedRef={elapsedRef} />
      ))}
    </Canvas>
  );
}
