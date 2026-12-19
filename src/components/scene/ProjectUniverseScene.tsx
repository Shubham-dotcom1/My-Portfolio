"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, Html, Line } from "@react-three/drei";
import * as THREE from "three";
import { ProjectDTO } from "@/types/portfolio";
import { COSMIC_PROGRESS, REALM_ANCHORS } from "@/lib/cosmicConfig";
import {
  createFresnelAtmosphereMaterial,
  createPlanetPBRMaps,
  createRadialGlowTexture,
  createSaturnRingTexture,
} from "@/lib/proceduralTextures";
import {
  applyRadialRingUVs,
  createDetailedCloudMaterial,
  createDetailedPlanetMaterial,
  createDetailedRingMaterial,
  createDetailedSolarMaterial,
  RealisticPlanetKind,
} from "@/lib/planetShaders";

interface ProjectUniverseSceneProps {
  scrollProgressRef: React.MutableRefObject<number>;
  projects: ProjectDTO[];
  selectedProjectId: string | null;
  onSelectProject: (project: ProjectDTO, targetObj: THREE.Object3D, worldRadius: number) => void;
}

const STAR_SYSTEM_SCALE = 0.56;

const PRIMARY_SLOTS: {
  slot: string;
  matchKeys: string[];
  pivotName: string;
  carrierName: string;
  planetName: string;
  cloudName?: string;
  ringName?: string;
  orbitRingName: string;
  variant: RealisticPlanetKind;
  atmoTint: string;
  cloudTint: string;
  cloudOpacity: number;
  radius: number;
  carrierScale: number;
  initialAngle: number;
  defaultSpeed: number;
}[] = [
  {
    slot: "Planet_Slot_01",
    matchKeys: ["Planet1_SuperVenus", "Carrier_Planet1"],
    pivotName: "OrbitPivot_Planet1_SuperVenus",
    carrierName: "Carrier_Planet1_SuperVenus",
    planetName: "Planet1_SuperVenus",
    cloudName: "Planet1_SuperVenus_VolumetricClouds",
    orbitRingName: "OrbitRing_Planet1_SuperVenus",
    variant: "terrestrial_rust",
    atmoTint: "#fb923c",
    cloudTint: "#fed7aa",
    cloudOpacity: 0.14,
    radius: 1.45,
    carrierScale: 1.65,
    initialAngle: -0.78,
    defaultSpeed: 0.42,
  },
  {
    slot: "Planet_Slot_02",
    matchKeys: ["Planet2_EarthLike", "Carrier_Planet2"],
    pivotName: "OrbitPivot_Planet2_EarthLike",
    carrierName: "Carrier_Planet2_EarthLike",
    planetName: "Planet2_EarthLike",
    cloudName: "Planet2_EarthLike_VolumetricClouds",
    orbitRingName: "OrbitRing_Planet2_EarthLike",
    variant: "ocean_biosphere",
    atmoTint: "#38bdf8",
    cloudTint: "#f8fafc",
    cloudOpacity: 0.65,
    radius: 1.25,
    carrierScale: 1.72,
    initialAngle: 0.58,
    defaultSpeed: 0.31,
  },
  {
    slot: "Planet_Slot_03",
    matchKeys: ["Planet3_SaturnLike", "Planet3_Saturn_Rings", "Carrier_Planet3"],
    pivotName: "OrbitPivot_Planet3_SaturnLike",
    carrierName: "Carrier_Planet3_SaturnLike",
    planetName: "Planet3_SaturnLike",
    ringName: "Planet3_Saturn_Rings",
    orbitRingName: "OrbitRing_Planet3_SaturnLike",
    variant: "ringed_giant",
    atmoTint: "#fde68a",
    cloudTint: "#fef3c7",
    cloudOpacity: 0,
    radius: 1.95,
    carrierScale: 1.52,
    initialAngle: -2.42,
    defaultSpeed: 0.24,
  },
  {
    slot: "Planet_Slot_04",
    matchKeys: ["Planet4_NeptuneLike", "Carrier_Planet4"],
    pivotName: "OrbitPivot_Planet4_NeptuneLike",
    carrierName: "Carrier_Planet4_NeptuneLike",
    planetName: "Planet4_NeptuneLike",
    cloudName: "Planet4_NeptuneLike_VolumetricClouds",
    orbitRingName: "OrbitRing_Planet4_NeptuneLike",
    variant: "storm_giant",
    atmoTint: "#fdba74",
    cloudTint: "#fef3c7",
    cloudOpacity: 0.16,
    radius: 1.55,
    carrierScale: 1.75,
    initialAngle: 2.25,
    defaultSpeed: 0.18,
  },
];

interface SlotRuntime {
  slot: string;
  project: ProjectDTO | null;
  pivot: THREE.Object3D | null;
  carrier: THREE.Object3D | null;
  planetMesh: THREE.Object3D | null;
  cloud: THREE.Object3D | null;
  planetMat: THREE.ShaderMaterial | null;
  cloudMat: THREE.ShaderMaterial | null;
  ringMat: THREE.ShaderMaterial | null;
  orbitRingMat: THREE.MeshBasicMaterial | null;
  haloMat: THREE.ShaderMaterial | null;
  speed: number;
  baseRadius: number;
  carrierScale: number;
}

function ExoplanetOrbitItem({
  project,
  index,
  isHovered,
  isSelected,
  onHover,
  onSelect,
  groupRefCallback,
}: {
  project: ProjectDTO;
  index: number;
  isHovered: boolean;
  isSelected: boolean;
  onHover: (slot: string | null) => void;
  onSelect: (project: ProjectDTO, targetObj: THREE.Object3D, worldRadius: number) => void;
  groupRefCallback: (el: THREE.Group | null) => void;
}) {
  const planetRef = useRef<THREE.Group>(null);
  const orbitR = 132 + index * 14;
  const accent = project.planetAccentColor || "#38bdf8";

  const ringPoints = useMemo(() => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 80; i++) {
      const theta = (i / 80) * Math.PI * 2;
      pts.push([Math.cos(theta) * orbitR, 0, Math.sin(theta) * orbitR]);
    }
    return pts;
  }, [orbitR]);

  const surfaceMaps = useMemo(
    () => createPlanetPBRMaps("exoplanet", accent),
    [accent]
  );
  const haloMat = useMemo(
    () => createFresnelAtmosphereMaterial(accent, 1.25, 3.0),
    [accent]
  );

  useEffect(() => {
    haloMat.uniforms.uIntensity.value = isHovered || isSelected ? 2.1 : 1.15;
  }, [haloMat, isHovered, isSelected]);

  return (
    <group>
      <Line
        points={ringPoints}
        color={accent}
        lineWidth={isHovered || isSelected ? 2.1 : 0.9}
        transparent
        opacity={isHovered || isSelected ? 0.85 : 0.25}
      />
      <group ref={groupRefCallback} rotation={[0, index * 1.45, 0]}>
        <group
          ref={planetRef}
          position={[orbitR, 0, 0]}
          onPointerOver={(e) => {
            e.stopPropagation();
            onHover(project.planetSlot);
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            onHover(null);
            document.body.style.cursor = "auto";
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (planetRef.current) {
              onSelect(project, planetRef.current, 1.5 * STAR_SYSTEM_SCALE);
            }
          }}
        >
          <mesh>
            <sphereGeometry args={[1.45, 36, 36]} />
            <meshStandardMaterial
              map={surfaceMaps.map}
              bumpMap={surfaceMaps.bumpMap}
              bumpScale={0.04}
              roughnessMap={surfaceMaps.roughnessMap}
              roughness={0.85}
              metalness={0.06}
            />
          </mesh>
          <mesh scale={1.18}>
            <sphereGeometry args={[1.45, 24, 24]} />
            <primitive object={haloMat} attach="material" />
          </mesh>
          {isHovered && (
            <Html center distanceFactor={55} position={[0, 3.1, 0]}>
              <div className="pointer-events-none whitespace-nowrap border-l-2 border-[#C8BEB0] bg-[#070709]/95 px-3.5 py-2 text-left">
                <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#C8BEB0]">
                  {project.planetSlot.replace(/_/g, " ")}
                </div>
                <div className="mt-0.5 font-serif text-lg font-normal leading-tight text-[#F4F3EF]">
                  {project.title}
                </div>
                <div className="mt-1.5 inline-block bg-[#F4F3EF] px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-[#070709]">
                  Click Planet to Inspect &rarr;
                </div>
              </div>
            </Html>
          )}
        </group>
      </group>
    </group>
  );
}

export function ProjectUniverseScene({
  scrollProgressRef,
  projects,
  selectedProjectId,
  onSelectProject,
}: ProjectUniverseSceneProps) {
  const { scene } = useGLTF("/models/star_system.glb");
  const clonedStarSystem = useMemo(() => scene.clone(true), [scene]);

  const rootRef = useRef<THREE.Group>(null);
  const slotRuntimesRef = useRef<SlotRuntime[]>([]);
  const exoOrbitRefs = useRef<Record<string, THREE.Group | null>>({});
  const starCoronaRef = useRef<THREE.Sprite>(null);
  const solarMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const hoverLabelGroupRef = useRef<THREE.Group>(null);
  const tempWorldVec = useMemo(() => new THREE.Vector3(), []);

  const [hoveredSlot, setHoveredSlot] = useState<string | null>(null);

  const coronaTexture = useMemo(
    () => createRadialGlowTexture("rgba(255,248,220,1)", "rgba(251,191,36,0.52)"),
    []
  );
  const nebulaTexture = useMemo(
    () => createRadialGlowTexture("rgba(253,224,71,0.34)", "rgba(56,189,248,0.16)"),
    []
  );

  const extraProjects = useMemo(() => {
    const primarySet = new Set(PRIMARY_SLOTS.map((s) => s.slot));
    return projects.filter((p) => !primarySet.has(p.planetSlot));
  }, [projects]);

  useEffect(() => {
    // Isolate Star System nodes inside star_system.glb (SkillConst is rendered in SkillConstellationScene)
    ["SkillConst_Root", "DeepSpace_Root", "Real_SolarSystem_Origin", "Cam_Focus_Target"].forEach(
      (name) => {
        const obj = clonedStarSystem.getObjectByName(name);
        if (obj) obj.visible = false;
      }
    );

    const starCore = clonedStarSystem.getObjectByName("Star_Core") as THREE.Mesh | undefined;
    if (starCore && starCore.isMesh) {
      const solarMat = createDetailedSolarMaterial();
      solarMatRef.current = solarMat;
      starCore.material = solarMat;
      starCore.scale.setScalar(6.4);
    }
    const nebula = clonedStarSystem.getObjectByName("Star_Circumstellar_Nebula") as
      | THREE.Mesh
      | undefined;
    if (nebula && nebula.isMesh) {
      nebula.material = new THREE.MeshBasicMaterial({
        map: nebulaTexture,
        transparent: true,
        opacity: 0.45,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
    }

    const runtimes: SlotRuntime[] = [];

    PRIMARY_SLOTS.forEach((cfg) => {
      const assigned = projects.find((p) => p.planetSlot === cfg.slot) ?? null;
      const pivot = clonedStarSystem.getObjectByName(cfg.pivotName) ?? null;
      const carrier = clonedStarSystem.getObjectByName(cfg.carrierName) ?? null;
      const planetMesh = clonedStarSystem.getObjectByName(cfg.planetName) as THREE.Mesh | undefined;
      const cloudMesh = cfg.cloudName
        ? (clonedStarSystem.getObjectByName(cfg.cloudName) as THREE.Mesh | undefined)
        : undefined;
      const ringMesh = cfg.ringName
        ? (clonedStarSystem.getObjectByName(cfg.ringName) as THREE.Mesh | undefined)
        : undefined;
      const orbitRing = clonedStarSystem.getObjectByName(cfg.orbitRingName) as
        | THREE.Mesh
        | undefined;

      if (pivot) {
        pivot.rotation.y = cfg.initialAngle;
      }
      if (carrier) {
        carrier.scale.setScalar(cfg.carrierScale);
      }

      const accent = assigned?.planetAccentColor || "#64748b";
      const isAssigned = Boolean(assigned);

      let planetMat: THREE.ShaderMaterial | null = null;
      if (planetMesh && planetMesh.isMesh) {
        planetMat = createDetailedPlanetMaterial(
          cfg.variant,
          REALM_ANCHORS.starSystem,
          isAssigned ? 1.0 : 0.16
        );
        planetMesh.material = planetMat;
      }

      let cloudMat: THREE.ShaderMaterial | null = null;
      if (cloudMesh && cloudMesh.isMesh) {
        if (cfg.cloudOpacity > 0.01) {
          cloudMesh.visible = true;
          cloudMat = createDetailedCloudMaterial(
            REALM_ANCHORS.starSystem,
            cfg.cloudTint,
            isAssigned ? cfg.cloudOpacity : 0.06
          );
          cloudMesh.material = cloudMat;
        } else {
          cloudMesh.visible = false;
        }
      }

      let ringMat: THREE.ShaderMaterial | null = null;
      if (ringMesh && ringMesh.isMesh) {
        const ringGeo = ringMesh.geometry.clone();
        applyRadialRingUVs(ringGeo, 2.4, 4.65);
        ringMesh.geometry = ringGeo;

        const ringTex = createSaturnRingTexture("#f5deb3");
        const initWorld = carrier ? carrier.position.clone().multiplyScalar(STAR_SYSTEM_SCALE).add(REALM_ANCHORS.starSystem) : REALM_ANCHORS.starSystem;
        ringMat = createDetailedRingMaterial(
          ringTex,
          REALM_ANCHORS.starSystem,
          initWorld,
          cfg.radius * cfg.carrierScale * STAR_SYSTEM_SCALE,
          isAssigned ? 0.94 : 0.09
        );
        ringMesh.material = ringMat;
      }

      let orbitRingMat: THREE.MeshBasicMaterial | null = null;
      if (orbitRing && orbitRing.isMesh) {
        orbitRingMat = new THREE.MeshBasicMaterial({
          color: isAssigned ? accent : "#334155",
          transparent: true,
          opacity: isAssigned ? 0.34 : 0.08,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        orbitRing.material = orbitRingMat;
      }

      let haloMat: THREE.ShaderMaterial | null = null;
      if (carrier) {
        const prevHalo = carrier.getObjectByName(`Halo_${cfg.slot}`);
        if (prevHalo) carrier.remove(prevHalo);

        const prevHit = carrier.getObjectByName(`Hit_${cfg.slot}`);
        if (prevHit) carrier.remove(prevHit);

        if (isAssigned) {
          haloMat = createFresnelAtmosphereMaterial(cfg.atmoTint, 0.42, 3.4);
          const haloMesh = new THREE.Mesh(
            new THREE.SphereGeometry(cfg.radius * 1.13, 32, 32),
            haloMat
          );
          haloMesh.name = `Halo_${cfg.slot}`;
          carrier.add(haloMesh);

          // Invisible generous pointer hit sphere around planet for crisp picking
          const hitMesh = new THREE.Mesh(
            new THREE.SphereGeometry(cfg.radius * 1.55, 16, 16),
            new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
          );
          hitMesh.name = `Hit_${cfg.slot}`;
          carrier.add(hitMesh);
        }
      }

      runtimes.push({
        slot: cfg.slot,
        project: assigned,
        pivot,
        carrier,
        planetMesh: planetMesh ?? null,
        cloud: cloudMesh ?? null,
        planetMat,
        cloudMat,
        ringMat,
        orbitRingMat,
        haloMat,
        speed: assigned?.orbitSpeed || cfg.defaultSpeed,
        baseRadius: cfg.radius,
        carrierScale: cfg.carrierScale,
      });
    });

    slotRuntimesRef.current = runtimes;
  }, [clonedStarSystem, projects, nebulaTexture]);

  useFrame(({ clock }, delta) => {
    const p = scrollProgressRef.current;
    const isPortalPreview = p >= 0.08 && p <= COSMIC_PROGRESS.OBSERVATORY_END;
    const isMainVisible =
      p >= COSMIC_PROGRESS.OBSERVATORY_END - 0.001 &&
      p <= COSMIC_PROGRESS.PROJECT_UNIVERSE_END + 0.004;

    if (rootRef.current) {
      rootRef.current.visible = isMainVisible;
    }

    // Keep planets orbiting smoothly during eyepiece telescope preview too so there is zero pause at handoff
    if (!isMainVisible && !isPortalPreview) return;

    const dt = Math.min(delta, 0.05);
    const t = clock.getElapsedTime();
    const isModalPaused = Boolean(selectedProjectId);

    if (solarMatRef.current) {
      solarMatRef.current.uniforms.uTime.value = t;
    }

    if (starCoronaRef.current) {
      (starCoronaRef.current.material as THREE.SpriteMaterial).rotation = t * 0.05;
      const pulse = 1 + Math.sin(t * 1.8) * 0.04;
      starCoronaRef.current.scale.set(28 * pulse, 28 * pulse, 1);
    }

    let activeHoverRuntime: SlotRuntime | null = null;

    slotRuntimesRef.current.forEach((rt) => {
      const isHovered = Boolean(rt.project && hoveredSlot === rt.slot);
      const isSelected = Boolean(rt.project && selectedProjectId === rt.project.id);
      if (isHovered) activeHoverRuntime = rt;

      if (rt.pivot && !isModalPaused && !isHovered) {
        rt.pivot.rotation.y += dt * rt.speed * 0.22;
      }

      if (rt.planetMesh) {
        rt.planetMesh.rotation.y += dt * 0.09;
      }

      if (rt.cloud) {
        rt.cloud.rotation.y += dt * 0.14;
      }

      if (rt.planetMat) {
        rt.planetMat.uniforms.uHoverBoost.value = isHovered || isSelected ? 1.0 : 0.0;
      }

      if (rt.cloudMat) {
        rt.cloudMat.uniforms.uTime.value = t;
      }

      if (rt.ringMat && rt.carrier) {
        rt.carrier.getWorldPosition(tempWorldVec);
        rt.ringMat.uniforms.uPlanetWorldPos.value.copy(tempWorldVec);
      }

      if (rt.orbitRingMat) {
        rt.orbitRingMat.opacity = rt.project
          ? isHovered || isSelected
            ? 0.85
            : 0.34
          : 0.08;
      }

      if (rt.haloMat) {
        rt.haloMat.uniforms.uIntensity.value = isHovered || isSelected ? 1.45 : 0.38;
      }
    });

    // Position the active floating HTML tooltip cleanly over the hovered planet carrier
    if (hoverLabelGroupRef.current && rootRef.current && activeHoverRuntime) {
      const rt = activeHoverRuntime as SlotRuntime;
      if (rt.carrier) {
        rt.carrier.getWorldPosition(tempWorldVec);
        rootRef.current.worldToLocal(tempWorldVec);
        hoverLabelGroupRef.current.position.set(
          tempWorldVec.x,
          tempWorldVec.y + rt.baseRadius + 1.8,
          tempWorldVec.z
        );
      }
    }

    extraProjects.forEach((proj) => {
      const grp = exoOrbitRefs.current[proj.id];
      if (!grp) return;
      const isPaused = selectedProjectId === proj.id || hoveredSlot === proj.planetSlot;
      if (!isPaused) {
        grp.rotation.y += dt * (proj.orbitSpeed || 0.14) * 0.2;
      }
    });
  });

  const detectSlotFromObject = (obj: THREE.Object3D | null): SlotRuntime | null => {
    let cur: THREE.Object3D | null = obj;
    while (cur && cur !== clonedStarSystem) {
      const match = PRIMARY_SLOTS.find((cfg) =>
        cfg.matchKeys.some((k) => cur?.name.includes(k)) || cur?.name.includes(cfg.slot)
      );
      if (match) {
        return slotRuntimesRef.current.find((r) => r.slot === match.slot) ?? null;
      }
      cur = cur.parent;
    }
    return null;
  };

  const hoveredPrimaryRuntime =
    slotRuntimesRef.current.find((r) => r.slot === hoveredSlot && r.project) ?? null;

  return (
    <group
      ref={rootRef}
      position={REALM_ANCHORS.starSystem}
      scale={STAR_SYSTEM_SCALE}
      name="Project_Universe_StarSystem"
    >
      {/* Interactive Star System Model */}
      <group
        onPointerOver={(e) => {
          if (scrollProgressRef.current < COSMIC_PROGRESS.OBSERVATORY_END) return;
          const rt = detectSlotFromObject(e.object);
          if (rt?.project) {
            e.stopPropagation();
            setHoveredSlot(rt.slot);
            document.body.style.cursor = "pointer";
          }
        }}
        onPointerOut={() => {
          setHoveredSlot(null);
          document.body.style.cursor = "auto";
        }}
        onClick={(e) => {
          if (scrollProgressRef.current < COSMIC_PROGRESS.OBSERVATORY_END) return;
          const rt = detectSlotFromObject(e.object);
          if (rt?.project && rt.carrier) {
            e.stopPropagation();
            setHoveredSlot(null);
            document.body.style.cursor = "auto";
            onSelectProject(rt.project, rt.carrier, rt.baseRadius * rt.carrierScale * STAR_SYSTEM_SCALE);
          }
        }}
      >
        <primitive object={clonedStarSystem} />
      </group>

      {/* Central Star Radiant Corona Sprite & Realistic Radial Solar Illumination */}
      <pointLight position={[0, 0, 0]} intensity={320} distance={320} decay={1.0} color="#fff7ed" />
      <directionalLight position={[22, 30, 24]} intensity={0.32} color="#94a3b8" />
      <sprite ref={starCoronaRef} scale={[28, 28, 1]}>
        <spriteMaterial
          map={coronaTexture}
          transparent
          opacity={0.85}
          blending={THREE.AdditiveBlending}
          depthWrite={false}
        />
      </sprite>

      {/* Floating Hover Tooltip Synced to Hovered Carrier */}
      <group ref={hoverLabelGroupRef}>
        {hoveredPrimaryRuntime?.project && (
          <Html center distanceFactor={55}>
            <div className="pointer-events-none whitespace-nowrap border-l-2 border-[#C8BEB0] bg-[#070709]/95 px-3.5 py-2 text-left">
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#C8BEB0]">
                {hoveredPrimaryRuntime.slot.replace(/_/g, " ")}
              </div>
              <div className="mt-0.5 font-serif text-lg font-normal leading-tight text-[#F4F3EF]">
                {hoveredPrimaryRuntime.project.title}
              </div>
              <div className="mt-1.5 inline-block bg-[#F4F3EF] px-2 py-0.5 font-display text-[10px] font-bold uppercase tracking-[0.12em] text-[#070709]">
                Click Planet to Inspect &rarr;
              </div>
            </div>
          </Html>
        )}
      </group>

      {/* Dynamic Outer Exoplanets for Extra DB Projects (Planet_Slot_05 .. Planet_Slot_10) */}
      {extraProjects.map((proj, idx) => (
        <ExoplanetOrbitItem
          key={proj.id}
          project={proj}
          index={idx}
          isHovered={hoveredSlot === proj.planetSlot}
          isSelected={selectedProjectId === proj.id}
          onHover={setHoveredSlot}
          onSelect={onSelectProject}
          groupRefCallback={(el) => {
            exoOrbitRefs.current[proj.id] = el;
          }}
        />
      ))}
    </group>
  );
}

useGLTF.preload("/models/star_system.glb");
