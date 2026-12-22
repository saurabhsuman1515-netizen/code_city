'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import * as THREE from 'three';
import { healthColor, riskColor, riskLabel } from '@/lib/scoring';
import type {
  CityAnalysis,
  CityBuilding,
  CityDistrict,
  RiskLevel,
} from '@/lib/types';
import { WebGLBoundary, useWebGLSupport } from '@/components/ui/WebGLBoundary';

interface CodeCityViewportProps {
  analysis: CityAnalysis;
  selectedBuildingId: string | null;
  focusedDistrictId: string | null;
  riskFilter: RiskLevel | 'all';
  showRoads?: boolean;
  showLabels?: boolean;
  onSelectBuilding: (building: CityBuilding) => void;
  onSelectDistrict: (district: CityDistrict) => void;
  resetTrigger?: number;
}

interface CameraGoal {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

function CameraController({
  goal,
  controlsRef,
  resetTrigger,
}: {
  goal: CameraGoal | null;
  controlsRef: React.RefObject<OrbitControlsImpl | null>;
  resetTrigger: number;
}) {
  const { camera } = useThree();
  const activeGoalRef = useRef<CameraGoal | null>(null);

  useEffect(() => {
    if (goal) {
      activeGoalRef.current = {
        position: goal.position.clone(),
        target: goal.target.clone(),
      };
    }
  }, [goal, resetTrigger]);

  useFrame((_, delta) => {
    const g = activeGoalRef.current;
    const ctrl = controlsRef.current;
    if (!g || !ctrl) return;

    const alpha = 1 - Math.exp(-delta * 4.5);
    camera.position.lerp(g.position, alpha);
    ctrl.target.lerp(g.target, alpha);
    ctrl.update();

    if (
      camera.position.distanceTo(g.position) < 0.25 &&
      ctrl.target.distanceTo(g.target) < 0.25
    ) {
      activeGoalRef.current = null;
    }
  });

  return null;
}

function BuildingMesh({
  building,
  isSelected,
  isHovered,
  dimmed,
  reducedMotion,
  onHover,
  onClick,
}: {
  building: CityBuilding;
  isSelected: boolean;
  isHovered: boolean;
  dimmed: boolean;
  reducedMotion: boolean;
  onHover: (b: CityBuilding | null) => void;
  onClick: (b: CityBuilding) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const baseColor = riskColor(building.riskLevel);
  const churnBrightness = Math.min(0.6, (building.metrics.churn ?? 0) / 170);
  const pulsePhase = useMemo(() => {
    let hash = 0;
    for (const character of building.id) {
      hash = (hash * 31 + character.charCodeAt(0)) % 10000;
    }
    return (hash / 10000) * Math.PI * 2;
  }, [building.id]);

  useFrame((state) => {
    if (!meshRef.current) return;
    const mat = meshRef.current.material as THREE.MeshStandardMaterial;
    if (isSelected) {
      mat.emissiveIntensity =
        0.55 + (reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 3.2) * 0.18);
    } else if (building.riskLevel === 'critical' && !dimmed) {
      mat.emissiveIntensity =
        0.28 + (reducedMotion ? 0 : Math.sin(state.clock.elapsedTime * 2.4) * 0.12);
    } else if (isHovered) {
      mat.emissiveIntensity = 0.45;
    } else {
      const ambientPulse = reducedMotion
        ? 0
        : Math.sin(state.clock.elapsedTime * 0.72 + pulsePhase) * 0.035;
      mat.emissiveIntensity = dimmed
        ? 0.02
        : 0.12 + churnBrightness * 0.42 + ambientPulse;
    }
  });

  const yCenter = building.height / 2 + 0.22;

  return (
    <group position={[building.position[0], 0, building.position[2]]}>
      <mesh
        ref={meshRef}
        position={[0, yCenter, 0]}
        castShadow
        receiveShadow
        onPointerOver={(e) => {
          e.stopPropagation();
          onHover(building);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          onHover(null);
          document.body.style.cursor = 'auto';
        }}
        onClick={(e) => {
          e.stopPropagation();
          onClick(building);
        }}
      >
        <boxGeometry args={[building.width, building.height, building.depth]} />
        <meshStandardMaterial
          color={baseColor}
          emissive={isSelected ? '#34C785' : baseColor}
          emissiveIntensity={dimmed ? 0.02 : 0.16}
          roughness={dimmed ? 0.85 : 0.42}
          metalness={0.26}
          transparent={dimmed}
          opacity={dimmed ? 0.22 : 1}
        />
      </mesh>

      {/* Architectural cap: warm gold for important entry/hub modules */}
      {building.isImportant && !dimmed && (
        <mesh position={[0, building.height + 0.29, 0]}>
          <boxGeometry
            args={[building.width * 0.86, 0.12, building.depth * 0.86]}
          />
          <meshStandardMaterial
            color="#D4A853"
            emissive="#A67C29"
            emissiveIntensity={0.68}
            roughness={0.28}
            metalness={0.55}
          />
        </mesh>
      )}

      {/* Subtle selection ring */}
      {isSelected && (
        <mesh position={[0, 0.26, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry
            args={[
              Math.max(building.width, building.depth) * 0.78,
              Math.max(building.width, building.depth) * 0.94,
              28,
            ]}
          />
          <meshBasicMaterial color="#34C785" transparent opacity={0.9} />
        </mesh>
      )}
    </group>
  );
}

function DistrictPlatform({
  district,
  isFocused,
  showLabels,
  onClick,
}: {
  district: CityDistrict;
  isFocused: boolean;
  showLabels: boolean;
  onClick: () => void;
}) {
  const accent = healthColor(district.healthScore);
  return (
    <group position={[district.center[0], 0, district.center[1]]}>
      <mesh
        position={[0, 0.09, 0]}
        receiveShadow
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
      >
        <boxGeometry args={[district.width, 0.18, district.depth]} />
        <meshStandardMaterial
          color={isFocused ? '#101D16' : '#0C1410'}
          roughness={0.82}
          metalness={0.18}
        />
      </mesh>
      {/* Subtle perimeter line */}
      <mesh position={[0, 0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[district.width - 0.16, district.depth - 0.16]} />
        <meshBasicMaterial
          color={accent}
          transparent
          opacity={isFocused ? 0.11 : 0.045}
        />
      </mesh>
      {/* District health border edge */}
      <lineSegments position={[0, 0.21, 0]}>
        <edgesGeometry
          args={[new THREE.BoxGeometry(district.width, 0.02, district.depth)]}
        />
        <lineBasicMaterial
          color={isFocused ? '#34C785' : accent}
          transparent
          opacity={isFocused ? 0.85 : 0.35}
        />
      </lineSegments>

      {showLabels && (
        <Html
          position={[0, 0.35, district.depth / 2 + 0.85]}
          center
          distanceFactor={26}
          style={{ pointerEvents: 'none' }}
        >
          <div className="whitespace-nowrap rounded border border-white/10 bg-[#080E0B]/88 px-2 py-0.5 text-[10px] font-medium tracking-wide text-[#DCE9E0] backdrop-blur-sm">
            <span>{district.name}</span>
            <span
              className="ml-1.5 font-mono tabular-nums"
              style={{ color: accent }}
            >
              {district.healthScore !== null ? `${district.healthScore}` : '—'}
            </span>
          </div>
        </Html>
      )}
    </group>
  );
}

interface RoadPath {
  id: string;
  cross: boolean;
  geo: THREE.TubeGeometry;
  curve: THREE.CatmullRomCurve3;
}

function RoadTraffic({
  paths,
  reducedMotion,
}: {
  paths: RoadPath[];
  reducedMotion: boolean;
}) {
  const markersRef = useRef<Array<THREE.Mesh | null>>([]);
  const traffic = useMemo(
    () =>
      paths.flatMap((path, pathIndex) =>
        [0, 1].map((flowIndex) => ({ path, pathIndex, flowIndex }))
      ),
    [paths]
  );
  const initialPositions = useMemo(
    () => traffic.map(({ path, pathIndex, flowIndex }) => {
      const position = path.curve.getPointAt((pathIndex * 0.137 + flowIndex * 0.5) % 1);
      position.y += 0.45;
      return position;
    }),
    [traffic]
  );

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    traffic.forEach(({ path, pathIndex, flowIndex }, markerIndex) => {
      const marker = markersRef.current[markerIndex];
      if (!marker) return;
      const speed = 0.085 + (pathIndex % 4) * 0.012;
      const progress =
        (clock.elapsedTime * speed + pathIndex * 0.137 + flowIndex * 0.5) % 1;
      marker.position.copy(path.curve.getPointAt(progress));
      marker.position.y += 0.45;
    });
  });

  if (reducedMotion) return null;

  return (
    <>
      {traffic.map(({ path, flowIndex }, index) => (
        <mesh
          key={`${path.id}-${flowIndex}`}
          ref={(marker) => {
            markersRef.current[index] = marker;
          }}
          position={initialPositions[index]}
        >
          <sphereGeometry args={[0.11, 8, 8]} />
          <meshBasicMaterial
            color={path.cross ? '#8BE1DF' : '#6BE6A4'}
            toneMapped={false}
          />
        </mesh>
      ))}
    </>
  );
}

function DependencyRoads({
  analysis,
  reducedMotion,
}: {
  analysis: CityAnalysis;
  reducedMotion: boolean;
}) {
  const geometries = useMemo(() => {
    const byId = new Map(analysis.buildings.map((b) => [b.id, b]));
    return analysis.roads.slice(0, 65).map((road) => {
      const from = byId.get(road.fromBuildingId);
      const to = byId.get(road.toBuildingId);
      if (!from || !to) return null;
      const start = new THREE.Vector3(from.position[0], 0.28, from.position[2]);
      const end = new THREE.Vector3(to.position[0], 0.28, to.position[2]);
      const mid = start.clone().lerp(end, 0.5);
      mid.y = road.crossDistrict ? 0.85 : 0.42;
      const curve = new THREE.CatmullRomCurve3([start, mid, end]);
      return {
        id: road.id,
        cross: road.crossDistrict,
        curve,
        geo: new THREE.TubeGeometry(curve, 14, road.crossDistrict ? 0.055 : 0.032, 5, false),
      };
    }).filter(Boolean) as RoadPath[];
  }, [analysis]);
  const trafficPaths = useMemo(() => geometries.slice(0, 18), [geometries]);

  useEffect(() => {
    return () => {
      geometries.forEach((g) => g.geo.dispose());
    };
  }, [geometries]);

  return (
    <group>
      {geometries.map((g) => (
        <mesh key={g.id} geometry={g.geo}>
          <meshBasicMaterial
            color={g.cross ? '#4BA6A8' : '#1F9D68'}
            transparent
            opacity={g.cross ? 0.48 : 0.28}
          />
        </mesh>
      ))}
      <RoadTraffic paths={trafficPaths} reducedMotion={reducedMotion} />
    </group>
  );
}

function CitySceneContent({
  analysis,
  selectedBuildingId,
  focusedDistrictId,
  riskFilter,
  showRoads = true,
  showLabels = true,
  onSelectBuilding,
  onSelectDistrict,
  onHoverChange,
  isMobile,
  mobileInteracting,
  reducedMotion,
  resetTrigger = 0,
}: CodeCityViewportProps & {
  onHoverChange: (b: CityBuilding | null) => void;
  isMobile: boolean;
  mobileInteracting: boolean;
  reducedMotion: boolean;
}) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const cityBounds = useMemo(() => {
    let minX = -10, maxX = 10, minZ = -10, maxZ = 10;
    let maxHeight = 0;
    for (const d of analysis.districts) {
      minX = Math.min(minX, d.center[0] - d.width / 2);
      maxX = Math.max(maxX, d.center[0] + d.width / 2);
      minZ = Math.min(minZ, d.center[1] - d.depth / 2);
      maxZ = Math.max(maxZ, d.center[1] + d.depth / 2);
    }
    for (const building of analysis.buildings) {
      maxHeight = Math.max(maxHeight, building.height);
    }
    const span = Math.max(maxX - minX, maxZ - minZ, 18);
    return {
      centerX: (minX + maxX) / 2,
      centerZ: (minZ + maxZ) / 2,
      span,
      maxHeight,
    };
  }, [analysis.buildings, analysis.districts]);

  const cameraGoal = useMemo<CameraGoal | null>(() => {
    if (selectedBuildingId) {
      const b = analysis.buildings.find((x) => x.id === selectedBuildingId);
      if (b) {
        return {
          position: new THREE.Vector3(
            b.position[0] + 10,
            Math.max(8, b.height + 6.5),
            b.position[2] + 11
          ),
          target: new THREE.Vector3(b.position[0], b.height * 0.45, b.position[2]),
        };
      }
    }
    if (focusedDistrictId) {
      const d = analysis.districts.find((x) => x.id === focusedDistrictId);
      if (d) {
        const dist = Math.max(d.width, d.depth) * 1.35 + 6;
        return {
          position: new THREE.Vector3(d.center[0] + dist * 0.55, dist * 0.72, d.center[1] + dist * 0.75),
          target: new THREE.Vector3(d.center[0], 0.5, d.center[1]),
        };
      }
    }
    // Overview reset
    const horizontalRadius = cityBounds.span / 2;
    const verticalRadius = cityBounds.maxHeight / 2;
    const boundingRadius = Math.sqrt(
      horizontalRadius * horizontalRadius * 2 + verticalRadius * verticalRadius
    );
    const dist = (boundingRadius / Math.sin((42 * Math.PI) / 360)) * 1.15;
    return {
      position: new THREE.Vector3(
        cityBounds.centerX + dist * 0.55,
        dist * 0.68,
        cityBounds.centerZ + dist * 0.72
      ),
      target: new THREE.Vector3(cityBounds.centerX, 0.5, cityBounds.centerZ),
    };
  }, [
    selectedBuildingId,
    focusedDistrictId,
    analysis.buildings,
    analysis.districts,
    cityBounds,
  ]);

  const handleHover = (b: CityBuilding | null) => {
    setHoveredId(b?.id ?? null);
    onHoverChange(b);
  };

  return (
    <>
      <color attach="background" args={['#060A08']} />
      <fog attach="fog" args={['#060A08', cityBounds.span * 1.5, cityBounds.span * 3.8]} />
      <ambientLight intensity={0.44} color="#C3DDD0" />
      <directionalLight
        position={[cityBounds.span * 0.6, cityBounds.span * 0.9, cityBounds.span * 0.5]}
        intensity={1.3}
        color="#F0F7F3"
        castShadow
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />
      <pointLight
        position={[cityBounds.centerX, 12, cityBounds.centerZ]}
        intensity={0.9}
        color="#34C785"
        distance={cityBounds.span * 1.8}
      />

      {/* Quiet forest-slate ground plane */}
      <mesh position={[cityBounds.centerX, -0.02, cityBounds.centerZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[cityBounds.span * 5, cityBounds.span * 5]} />
        <meshStandardMaterial color="#050806" roughness={0.94} metalness={0.08} />
      </mesh>
      <gridHelper
        args={[cityBounds.span * 2.4, 32, '#16291F', '#0C1712']}
        position={[cityBounds.centerX, 0, cityBounds.centerZ]}
      />

      {/* Districts */}
      {analysis.districts.map((district) => (
        <DistrictPlatform
          key={district.id}
          district={district}
          isFocused={focusedDistrictId === district.id}
          showLabels={showLabels}
          onClick={() => onSelectDistrict(district)}
        />
      ))}

      {/* Branch-like dependency roads */}
      {showRoads && (
        <DependencyRoads analysis={analysis} reducedMotion={reducedMotion} />
      )}

      {/* Buildings */}
      {analysis.buildings.map((building) => {
        const dimmed =
          (riskFilter !== 'all' && building.riskLevel !== riskFilter) ||
          (focusedDistrictId !== null && building.districtId !== focusedDistrictId);
        return (
          <BuildingMesh
            key={building.id}
            building={building}
            isSelected={selectedBuildingId === building.id}
            isHovered={hoveredId === building.id}
            dimmed={dimmed}
            reducedMotion={reducedMotion}
            onHover={handleHover}
            onClick={onSelectBuilding}
          />
        );
      })}

      <OrbitControls
        ref={controlsRef}
        enableDamping
        dampingFactor={0.06}
        enableRotate={!isMobile || mobileInteracting}
        enableZoom={!isMobile || mobileInteracting}
        enablePan={!isMobile || mobileInteracting}
        maxPolarAngle={Math.PI / 2.08}
        minDistance={6}
        maxDistance={cityBounds.span * 2.2 + 18}
      />
      <CameraController
        goal={cameraGoal}
        controlsRef={controlsRef}
        resetTrigger={resetTrigger}
      />
    </>
  );
}

function CityListFallback({
  analysis,
  onSelectBuilding,
}: {
  analysis: CityAnalysis;
  onSelectBuilding: (b: CityBuilding) => void;
}) {
  return (
    <div className="h-full overflow-y-auto bg-[#060A08] p-5">
      <div className="mb-4 rounded-md border border-[#D4A853]/30 bg-[#141A13] p-3 text-xs text-[#E5D3A8]">
        WebGL is unavailable in this browser context. Displaying the structured 2D architectural map of {analysis.repository.fullName}.
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {analysis.districts.map((d) => (
          <div key={d.id} className="rounded-lg border border-white/10 bg-[#0B110E] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-sm font-medium">{d.name}</span>
              <span
                className="font-mono text-xs tabular-nums"
                style={{ color: healthColor(d.healthScore) }}
              >
                {d.healthScore ?? '—'}/100
              </span>
            </div>
            <div className="space-y-1.5">
              {analysis.buildings
                .filter((b) => b.districtId === d.id)
                .map((b) => (
                  <button
                    key={b.id}
                    onClick={() => onSelectBuilding(b)}
                    className="flex w-full items-center justify-between rounded px-2 py-1 text-left text-xs hover:bg-white/5"
                  >
                    <span className="truncate text-[#CFE0D5]">{b.name}</span>
                    <span
                      className="ml-2 shrink-0 font-mono"
                      style={{ color: riskColor(b.riskLevel) }}
                    >
                      {b.riskScore ?? '—'}
                    </span>
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CodeCityViewport(props: CodeCityViewportProps) {
  const [hovered, setHovered] = useState<CityBuilding | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  const [mobileInteracting, setMobileInteracting] = useState(false);
  const [pixelRatio, setPixelRatio] = useState(1);
  const [reducedMotion, setReducedMotion] = useState(false);
  const webglSupported = useWebGLSupport();

  useEffect(() => {
    const updateDeviceSettings = () => {
      const mobile = window.matchMedia('(max-width: 767px)').matches;
      setIsMobile(mobile);
      setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 1.75));
    };
    updateDeviceSettings();
    window.addEventListener('resize', updateDeviceSettings);
    return () => window.removeEventListener('resize', updateDeviceSettings);
  }, []);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMotionPreference = () => setReducedMotion(motionQuery.matches);
    updateMotionPreference();
    motionQuery.addEventListener('change', updateMotionPreference);
    return () => motionQuery.removeEventListener('change', updateMotionPreference);
  }, []);

  if (webglSupported === false) {
    return (
      <CityListFallback
        analysis={props.analysis}
        onSelectBuilding={props.onSelectBuilding}
      />
    );
  }

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#060A08]"
      role="region"
      aria-label={`Interactive 3D city for ${props.analysis.repository.fullName}`}
      aria-describedby="city-viewport-summary"
    >
      <p id="city-viewport-summary" className="sr-only">
        The city contains {props.analysis.districts.length} districts and {props.analysis.buildings.length} file buildings.
        Building height represents lines of code. Building color represents risk; gold crowns mark important hubs;
        cyan roads cross district boundaries and emerald roads show local dependencies. Use the building list to
        navigate files without a pointer. Moving lights trace dependency roads and are hidden when reduced motion
        is enabled.
      </p>
      <WebGLBoundary
        fallback={
          <CityListFallback
            analysis={props.analysis}
            onSelectBuilding={props.onSelectBuilding}
          />
        }
      >
        {webglSupported === true && (
          <Canvas
            dpr={pixelRatio}
            camera={{ position: [28, 22, 32], fov: 42, near: 0.2, far: 2000 }}
            shadows
            gl={{ antialias: true, powerPreference: 'high-performance' }}
            className="h-full w-full"
            style={{ touchAction: isMobile && mobileInteracting ? 'none' : 'pan-y' }}
            aria-hidden="true"
          >
            <CitySceneContent
              {...props}
              isMobile={isMobile}
              mobileInteracting={mobileInteracting}
              reducedMotion={reducedMotion}
              onHoverChange={setHovered}
            />
          </Canvas>
        )}
      </WebGLBoundary>

      <details className="absolute left-3 top-3 z-20 max-w-[min(18rem,75vw)] rounded-lg border border-white/10 bg-[#080E0B]/90 text-xs backdrop-blur-md">
        <summary className="cursor-pointer list-none px-3 py-2 font-medium text-[#DCE9E0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#34C785]">
          Browse files ({props.analysis.buildings.length})
        </summary>
        <div className="max-h-64 overflow-y-auto border-t border-white/10 p-1.5">
          {props.analysis.buildings.map((building) => (
            <button
              key={building.id}
              type="button"
              onClick={() => props.onSelectBuilding(building)}
              className="flex w-full items-center justify-between gap-3 rounded px-2 py-1.5 text-left text-[#DCE9E0] hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#34C785]"
            >
              <span className="truncate">{building.path}</span>
              <span className="shrink-0 font-mono" style={{ color: riskColor(building.riskLevel) }}>
                {building.riskScore ?? '—'}
              </span>
            </button>
          ))}
        </div>
      </details>

      {isMobile && (
        <div className="absolute bottom-16 right-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-col items-end gap-1">
          <button
            type="button"
            onClick={() => setMobileInteracting((active) => !active)}
            aria-pressed={mobileInteracting}
            className="rounded-md border border-[#34C785]/40 bg-[#080E0B]/95 px-3 py-2 text-xs font-medium text-[#DCE9E0] shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#34C785]"
          >
            {mobileInteracting ? 'Done exploring' : 'Tap to interact'}
          </button>
          <span className="rounded bg-[#080E0B]/90 px-2 py-1 text-[10px] text-[#CFE0D5]">
            {mobileInteracting ? 'Drag to orbit · pinch to zoom' : 'Turn on gestures to orbit; swipe outside to scroll'}
          </span>
        </div>
      )}

      {/* Hover Tooltip */}
      {hovered && (
        <div className="pointer-events-none absolute left-4 top-4 z-20 w-64 rounded-lg border border-white/15 bg-[#080E0B]/92 p-3 text-xs shadow-2xl backdrop-blur-md">
          <div className="flex items-start justify-between gap-2">
            <span className="truncate font-display text-sm font-medium text-[#F3F7F4]">
              {hovered.name}
            </span>
            <span className="shrink-0 rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] uppercase text-[#9BAE9F]">
              .{hovered.extension}
            </span>
          </div>
          <p className="mt-0.5 truncate font-mono text-[10px] text-[#6E8274]">
            {hovered.directory}
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-y-1.5 border-t border-white/10 pt-2 tabular-nums">
            <span className="text-[#7E9284]">Lines of code</span>
            <span className="text-right font-mono text-[#F3F7F4]">{hovered.metrics.loc}</span>
            <span className="text-[#7E9284]">Complexity</span>
            <span className="text-right font-mono text-[#F3F7F4]">
              {hovered.metrics.complexity !== null ? `${hovered.metrics.complexity}/100` : '—'}
            </span>
            <span className="text-[#7E9284]">Churn</span>
            <span className="text-right font-mono text-[#F3F7F4]">
              {hovered.metrics.churn !== null ? `${hovered.metrics.churn}/100` : '—'}
            </span>
            <span className="text-[#7E9284]">Risk score</span>
            <span
              className="text-right font-mono font-medium"
              style={{ color: riskColor(hovered.riskLevel) }}
            >
              {hovered.riskScore !== null ? `${hovered.riskScore}/100 · ${riskLabel(hovered.riskLevel)}` : 'Insufficient'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
