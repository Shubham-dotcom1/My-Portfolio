"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF, Html, Line } from "@react-three/drei";
import * as THREE from "three";
import { SkillNodeDTO } from "@/types/portfolio";
import { COSMIC_PROGRESS, REALM_ANCHORS } from "@/lib/cosmicConfig";
import {
  createStarFlareTexture,
  createSurveyorReticleTexture,
} from "@/lib/proceduralTextures";

interface SkillConstellationSceneProps {
  scrollProgressRef: React.MutableRefObject<number>;
  skills: SkillNodeDTO[];
}

// Natural blackbody starlight tints instead of saturated neon spheres
const HUB_DEFINITIONS = [
  { key: "AI & ML", nodeName: "SkillConst_Hub_AI & ML", color: "#dbeafe" },
  { key: "PYTHON", nodeName: "SkillConst_Hub_PYTHON", color: "#e0f2fe" },
  { key: "C++", nodeName: "SkillConst_Hub_C++", color: "#e2e8f0" },
  { key: "JAVA", nodeName: "SkillConst_Hub_JAVA", color: "#fef3c7" },
  { key: "WEB & 3D", nodeName: "SkillConst_Hub_WEB & 3D", color: "#f1f5f9" },
];

const CLUSTER_SCALE = 1.42;
const MIN_HUB_CLEARANCE = 5.8;
const MIN_SKILL_CLEARANCE = 4.4;

/** Match GLTFLoader-sanitized Hub/Sub node names reliably (e.g. spaces / '&' stripped). */
function matchHubKey(rawName: string): string | null {
  const s = rawName.toLowerCase();
  if (!s.includes("skillconst")) return null;
  if (s.includes("ai") && s.includes("ml")) return "AI & ML";
  if (s.includes("web") && s.includes("3d")) return "WEB & 3D";
  if (s.includes("python")) return "PYTHON";
  if (s.includes("java")) return "JAVA";
  if (s.includes("c++") || /hub_c($|[^a-z])|sub_c/.test(s)) return "C++";
  return null;
}

function matchesCategoryToHub(category: string, hubKey: string): boolean {
  const cat = category.toLowerCase();
  const hub = hubKey.toLowerCase();
  if (hub === "ai & ml") {
    return cat.includes("ai") || cat.includes("ml") || cat.includes("vision") || cat.includes("geo");
  }
  if (hub === "python") {
    return cat.includes("python") || cat.includes("backend") || cat.includes("ai");
  }
  if (hub === "web & 3d") {
    return cat.includes("web") || cat.includes("full-stack") || cat.includes("3d") || cat.includes("shader");
  }
  return cat.includes(hub.split(" ")[0]);
}

export function SkillConstellationScene({
  scrollProgressRef,
  skills,
}: SkillConstellationSceneProps) {
  const { scene } = useGLTF("/models/star_system.glb");

  // Extract the Blender SkillConst_Root subtree
  const skillConstGroup = useMemo(() => {
    const srcRoot = scene.getObjectByName("SkillConst_Root");
    if (!srcRoot) return null;
    const cloned = srcRoot.clone(true);
    cloned.position.set(0, 0, 0);
    cloned.rotation.set(0, 0, 0);
    return cloned;
  }, [scene]);

  const rootRef = useRef<THREE.Group>(null);
  const skyTiltRef = useRef<THREE.Group>(null);
  const reticleSpriteRef = useRef<THREE.Sprite>(null);
  const lightRef = useRef<THREE.PointLight>(null);
  const reducedMotionRef = useRef(false);

  const fadeMatsRef = useRef<{
    mat: THREE.MeshStandardMaterial;
    baseEmissive: number;
    baseOpacity: number;
    hubKey: string | null;
  }[]>([]);

  const starFlareMap = useMemo(() => createStarFlareTexture("#dbeafe"), []);
  const reticleMap = useMemo(() => createSurveyorReticleTexture(), []);

  useEffect(() => {
    return () => {
      starFlareMap.dispose();
      reticleMap.dispose();
    };
  }, [starFlareMap, reticleMap]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const [hoveredHub, setHoveredHub] = useState<string | null>(null);
  const [hoveredSkillId, setHoveredSkillId] = useState<string | null>(null);

  // Extract Hub anchor positions & geometric edges strictly for hover reveal
  const { blenderEdges, hubPositions } = useMemo(() => {
    const edges: {
      from: [number, number, number];
      to: [number, number, number];
      hubKey: string;
    }[] = [];
    const hubs: Record<string, { pos: [number, number, number]; color: string }> = {};

    if (!skillConstGroup) return { blenderEdges: edges, hubPositions: hubs };

    const hubNodes = new Map<string, THREE.Object3D>();
    const subNodesByHub = new Map<string, THREE.Object3D[]>();

    skillConstGroup.traverse((obj) => {
      const name = obj.name || "";
      const lower = name.toLowerCase();
      const matchedKey = matchHubKey(name);
      if (!matchedKey) return;

      if (lower.includes("_hub_")) {
        hubNodes.set(matchedKey, obj);
      } else if (lower.includes("_sub_")) {
        if (!subNodesByHub.has(matchedKey)) subNodesByHub.set(matchedKey, []);
        subNodesByHub.get(matchedKey)!.push(obj);
      }
    });

    HUB_DEFINITIONS.forEach((def) => {
      const hubObj = hubNodes.get(def.key);
      if (!hubObj) return;
      const hPos: [number, number, number] = [
        hubObj.position.x,
        hubObj.position.y,
        hubObj.position.z,
      ];
      hubs[def.key] = { pos: hPos, color: def.color };

      const subs: [number, number, number][] = [];
      (subNodesByHub.get(def.key) ?? []).forEach((ch) => {
        const sPos: [number, number, number] = [ch.position.x, ch.position.y, ch.position.z];
        subs.push(sPos);
        edges.push({ from: hPos, to: sPos, hubKey: def.key });
      });

      for (let i = 0; i < subs.length; i++) {
        const next = subs[(i + 1) % subs.length];
        if (next && subs.length > 2) {
          edges.push({ from: subs[i], to: next, hubKey: def.key });
        }
      }
    });

    const bridges: [string, string][] = [
      ["AI & ML", "PYTHON"],
      ["AI & ML", "C++"],
      ["AI & ML", "WEB & 3D"],
      ["PYTHON", "JAVA"],
      ["C++", "WEB & 3D"],
    ];
    bridges.forEach(([a, b]) => {
      if (hubs[a] && hubs[b]) {
        edges.push({
          from: hubs[a].pos,
          to: hubs[b].pos,
          hubKey: `${a}--${b}`,
        });
      }
    });

    return { blenderEdges: edges, hubPositions: hubs };
  }, [skillConstGroup]);

  // Space DB skill stars cleanly in XZ celestial plane so catalog labels never overlap Hubs or siblings
  const dbSkillPositions = useMemo(() => {
    const map = new Map<string, [number, number, number]>();
    const placed: [number, number, number][] = [];
    const hubCoords = Object.values(hubPositions).map((h) => h.pos);

    skills.forEach((s, idx) => {
      let x = s.posX * 2.55;
      const y = s.posZ * 1.35;
      let z = -s.posY * 2.25 + 0.8;

      for (let iter = 0; iter < 5; iter++) {
        for (const [hx, , hz] of hubCoords) {
          const dx = x - hx;
          const dz = z - hz;
          const dist = Math.hypot(dx, dz);
          if (dist < MIN_HUB_CLEARANCE) {
            const angle = dist > 0.01 ? Math.atan2(dz, dx) : (idx * 1.37) % (Math.PI * 2);
            const push = MIN_HUB_CLEARANCE - dist + 0.25;
            x += Math.cos(angle) * push;
            z += Math.sin(angle) * push;
          }
        }
        for (const [px, , pz] of placed) {
          const dx = x - px;
          const dz = z - pz;
          const dist = Math.hypot(dx, dz);
          if (dist < MIN_SKILL_CLEARANCE) {
            const angle = dist > 0.01 ? Math.atan2(dz, dx) : (idx * 2.1) % (Math.PI * 2);
            const push = (MIN_SKILL_CLEARANCE - dist) * 0.65;
            x += Math.cos(angle) * push;
            z += Math.sin(angle) * push;
          }
        }
      }

      const finalPos: [number, number, number] = [x, y, z];
      placed.push(finalPos);
      map.set(s.id, finalPos);
    });

    return map;
  }, [skills, hubPositions]);

  // Build hover constellation graph edges (direct DB connections + second-degree geometric links + Hub tethers)
  const { directEdgesBySkill, secondaryEdgesBySkill, hubTethers } = useMemo(() => {
    const byName = new Map(skills.map((s) => [s.name.toLowerCase(), s]));
    const byId = new Map(skills.map((s) => [s.id, s]));
    const adj = new Map<string, Set<string>>();
    const allEdges: { from: [number, number, number]; to: [number, number, number]; a: string; b: string }[] = [];
    const seen = new Set<string>();

    for (const s of skills) {
      if (!adj.has(s.id)) adj.set(s.id, new Set());
      const targets = (s.connectedTo || "")
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);

      for (const t of targets) {
        const other = byId.get(t) || byName.get(t.toLowerCase());
        if (!other || other.id === s.id) continue;
        if (!adj.has(other.id)) adj.set(other.id, new Set());
        adj.get(s.id)!.add(other.id);
        adj.get(other.id)!.add(s.id);

        const key = [s.id, other.id].sort().join("--");
        if (seen.has(key)) continue;
        seen.add(key);

        const from = dbSkillPositions.get(s.id);
        const to = dbSkillPositions.get(other.id);
        if (from && to) allEdges.push({ from, to, a: s.id, b: other.id });
      }
    }

    const directMap = new Map<string, { from: [number, number, number]; to: [number, number, number] }[]>();
    const secondaryMap = new Map<string, { from: [number, number, number]; to: [number, number, number] }[]>();
    const tetherMap = new Map<string, { from: [number, number, number]; to: [number, number, number] }>();

    for (const s of skills) {
      const neighbors = adj.get(s.id) ?? new Set<string>();
      const direct: { from: [number, number, number]; to: [number, number, number] }[] = [];
      const secondary: { from: [number, number, number]; to: [number, number, number] }[] = [];

      for (const edge of allEdges) {
        if (edge.a === s.id || edge.b === s.id) {
          direct.push({ from: edge.from, to: edge.to });
        } else if (neighbors.has(edge.a) || neighbors.has(edge.b)) {
          secondary.push({ from: edge.from, to: edge.to });
        }
      }

      directMap.set(s.id, direct);
      secondaryMap.set(s.id, secondary);

      // Find nearest domain Hub star so hovering a DB skill anchors cleanly into major constellation hubs
      const sPos = dbSkillPositions.get(s.id);
      if (sPos) {
        let bestHubPos: [number, number, number] | null = null;
        let bestScore = Infinity;
        for (const [hubKey, hubData] of Object.entries(hubPositions)) {
          const dist = Math.hypot(sPos[0] - hubData.pos[0], sPos[2] - hubData.pos[2]);
          const catBonus = matchesCategoryToHub(s.category, hubKey) ? 0.55 : 1.0;
          const score = dist * catBonus;
          if (score < bestScore) {
            bestScore = score;
            bestHubPos = hubData.pos;
          }
        }
        if (bestHubPos) {
          tetherMap.set(s.id, { from: sPos, to: bestHubPos });
        }
      }
    }

    return {
      directEdgesBySkill: directMap,
      secondaryEdgesBySkill: secondaryMap,
      hubTethers: tetherMap,
    };
  }, [skills, dbSkillPositions, hubPositions]);

  // Refine chunky Blender spheres into razor-crisp natural telescope stars
  useEffect(() => {
    if (!skillConstGroup) return;
    const mats: {
      mat: THREE.MeshStandardMaterial;
      baseEmissive: number;
      baseOpacity: number;
      hubKey: string | null;
    }[] = [];

    skillConstGroup.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;

      const name = mesh.name || "";
      const isHub = name.startsWith("SkillConst_Hub_");
      const isSub = name.startsWith("SkillConst_Sub_");
      const isBg = name.startsWith("SkillConst_BgStar_");

      if (isHub) {
        mesh.scale.setScalar(0.14);
      } else if (isSub) {
        mesh.scale.setScalar(0.055);
      } else if (isBg) {
        mesh.scale.setScalar(0.032);
      }

      const matchedKey = matchHubKey(name);
      const hubDef = matchedKey ? HUB_DEFINITIONS.find((d) => d.key === matchedKey) ?? null : null;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();

      if (hubDef && (isHub || isSub)) {
        const starCore = new THREE.Color("#ffffff").lerp(new THREE.Color(hubDef.color), isHub ? 0.35 : 0.25);
        mat.color = starCore;
        mat.emissive = starCore;
      } else if (isBg) {
        const bgTint = name.endsWith("2") || name.endsWith("7") ? "#fef3c7" : "#dbeafe";
        const bgColor = new THREE.Color("#f8fafc").lerp(new THREE.Color(bgTint), 0.35);
        mat.color = bgColor;
        mat.emissive = bgColor;
      }

      const baseEmissive = isHub ? 1.55 : isSub ? 0.85 : 0.55;
      const baseOpacity = isBg ? 0.56 : 0.96;
      mat.emissiveIntensity = baseEmissive;
      mat.transparent = true;
      mat.opacity = baseOpacity;
      mesh.material = mat;
      mats.push({ mat, baseEmissive, baseOpacity, hubKey: hubDef?.key ?? null });
    });
    fadeMatsRef.current = mats;
  }, [skillConstGroup]);

  useFrame(({ clock }, delta) => {
    const p = scrollProgressRef.current;
    // Physically positioned 85deg off-screen during Project Universe; turn visibility on BEFORE
    // entering frustum (~0.425) and keep constant full star radiance (zero magic fade-in!)
    const isInSectorWindow = p >= 0.405 && p <= 0.62;

    if (rootRef.current) {
      rootRef.current.visible = isInSectorWindow;
    }

    if (!isInSectorWindow) {
      if (hoveredHub !== null) setHoveredHub(null);
      if (hoveredSkillId !== null) setHoveredSkillId(null);
      return;
    }

    if (skyTiltRef.current && !reducedMotionRef.current) {
      skyTiltRef.current.rotation.x = 0.98 + Math.cos(clock.getElapsedTime() * 0.11) * 0.015;
      skyTiltRef.current.rotation.y = -0.72 + Math.sin(clock.getElapsedTime() * 0.14) * 0.025;
    }

    fadeMatsRef.current.forEach(({ mat, baseEmissive, baseOpacity, hubKey }) => {
      const isClusterLit = hoveredHub !== null && hubKey === hoveredHub;
      const focusFactor = hoveredHub !== null ? (isClusterLit ? 1.65 : 0.72) : 1.0;
      mat.opacity = baseOpacity;
      mat.emissiveIntensity = baseEmissive * focusFactor;
    });

    if (lightRef.current) {
      lightRef.current.intensity = 6;
    }

    if (reticleSpriteRef.current && !reducedMotionRef.current) {
      (reticleSpriteRef.current.material as THREE.SpriteMaterial).rotation += delta * 0.14;
    }
  });

  const activeReticlePos: [number, number, number] | null = hoveredSkillId
    ? dbSkillPositions.get(hoveredSkillId) ?? null
    : hoveredHub && hubPositions[hoveredHub]
      ? hubPositions[hoveredHub].pos
      : null;

  const activeDirectEdges = hoveredSkillId ? directEdgesBySkill.get(hoveredSkillId) ?? [] : [];
  const activeSecondaryEdges = hoveredSkillId ? secondaryEdgesBySkill.get(hoveredSkillId) ?? [] : [];
  const activeHubTether = hoveredSkillId ? hubTethers.get(hoveredSkillId) ?? null : null;

  return (
    <group
      ref={rootRef}
      position={REALM_ANCHORS.skillConstellation}
      scale={CLUSTER_SCALE}
      name="Skill_Constellation_Sector"
    >
      <pointLight ref={lightRef} position={[0, 6, 12]} intensity={6} distance={90} color="#e2e8f0" />

      <group ref={skyTiltRef} rotation={[0.98, -0.72, 0]}>
        {/* Authentic Blender Skill Constellation Stars */}
        {skillConstGroup && <primitive object={skillConstGroup} />}

        {/* Major Domain Hub Stars: Diffraction Spike Flares, Hover Colliders & Bare Catalog Labels */}
        {Object.entries(hubPositions).map(([key, hub]) => {
          const isLit = hoveredHub === key;
          return (
            <group key={`hub-${key}`} position={hub.pos}>
              {/* Generous invisible pointer collider around pinpoint Hub star */}
              <mesh
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredSkillId(null);
                  setHoveredHub(key);
                  document.body.style.cursor = "pointer";
                }}
                onPointerOut={() => {
                  setHoveredHub((prev) => (prev === key ? null : prev));
                  document.body.style.cursor = "auto";
                }}
              >
                <sphereGeometry args={[2.3, 12, 12]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              {/* Crisp Telescope 4-Point Optical Diffraction Starlight */}
              <sprite scale={[isLit ? 7.6 : 5.4, isLit ? 7.6 : 5.4, 1]}>
                <spriteMaterial
                  map={starFlareMap}
                  color={isLit ? "#ffffff" : hub.color}
                  transparent
                  opacity={isLit ? 1.0 : 0.92}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>
            </group>
          );
        })}

        {/* STRICT HOVER-ONLY Constellation Hairlines for Hovered Domain Hub */}
        {hoveredHub &&
          blenderEdges
            .filter(
              (edge) =>
                edge.hubKey === hoveredHub ||
                (edge.hubKey.includes("--") && edge.hubKey.split("--").includes(hoveredHub))
            )
            .map((edge, idx) => {
              const isInternal = edge.hubKey === hoveredHub;
              return (
                <Line
                  key={`hub-edge-${hoveredHub}-${idx}`}
                  points={[edge.from, edge.to]}
                  color={isInternal ? "#dbeafe" : "#94a3b8"}
                  lineWidth={isInternal ? 1.15 : 0.85}
                  transparent
                  opacity={isInternal ? 0.72 : 0.28}
                />
              );
            })}

        {/* Connect hovered Hub to matching DB catalog skill stars */}
        {hoveredHub &&
          hubPositions[hoveredHub] &&
          skills.map((s) => {
            if (!matchesCategoryToHub(s.category, hoveredHub)) return null;
            const sPos = dbSkillPositions.get(s.id);
            if (!sPos) return null;
            return (
              <Line
                key={`hub-skill-${hoveredHub}-${s.id}`}
                points={[hubPositions[hoveredHub].pos, sPos]}
                color="#bae6fd"
                lineWidth={1.05}
                transparent
                opacity={0.58}
              />
            );
          })}

        {/* Hover-Only Dark Specimen Card for Hub Domain */}
        {hoveredHub && hubPositions[hoveredHub] && (
          <Html
            distanceFactor={38}
            position={[
              hubPositions[hoveredHub].pos[0] + 1.6,
              hubPositions[hoveredHub].pos[1] + 0.2,
              hubPositions[hoveredHub].pos[2] + 1.6,
            ]}
          >
            <div className="pointer-events-none w-60 border-l border-[#C8BEB0]/80 bg-gradient-to-r from-[#050507]/90 via-[#050507]/60 to-transparent pl-3 pr-4 py-1 text-left">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#C8BEB0]">
                Domain Cluster · Sector {hoveredHub}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#E4E2DC]">
                {skills
                  .filter((s) => matchesCategoryToHub(s.category, hoveredHub))
                  .map((s) => s.name)
                  .join(" · ") || "Core engineering discipline cluster"}
              </p>
            </div>
          </Html>
        )}

        {/* STRICT HOVER-ONLY DB Skill Constellation Edges */}
        {hoveredSkillId &&
          activeSecondaryEdges.map((edge, idx) => (
            <Line
              key={`db-sec-${hoveredSkillId}-${idx}`}
              points={[edge.from, edge.to]}
              color="#94a3b8"
              lineWidth={0.85}
              transparent
              opacity={0.32}
            />
          ))}

        {hoveredSkillId && activeHubTether && (
          <Line
            points={[activeHubTether.from, activeHubTether.to]}
            color="#bae6fd"
            lineWidth={1.05}
            transparent
            opacity={0.62}
          />
        )}

        {hoveredSkillId &&
          activeDirectEdges.map((edge, idx) => (
            <Line
              key={`db-dir-${hoveredSkillId}-${idx}`}
              points={[edge.from, edge.to]}
              color="#e0f2fe"
              lineWidth={1.2}
              transparent
              opacity={0.82}
            />
          ))}

        {/* Rotating Astronomical Surveyor Reticle Locked Around Any Hovered Star */}
        {activeReticlePos && (
          <sprite ref={reticleSpriteRef} position={activeReticlePos} scale={[8.8, 8.8, 1]} renderOrder={12}>
            <spriteMaterial
              map={reticleMap}
              transparent
              opacity={0.92}
              depthTest={false}
              depthWrite={false}
            />
          </sprite>
        )}

        {/* Database Skill Catalog Stars */}
        {skills.map((skill) => {
          const pos = dbSkillPositions.get(skill.id);
          if (!pos) return null;
          const isHovered = hoveredSkillId === skill.id;
          return (
            <group key={skill.id} position={pos}>
              {/* Invisible generous hit target for effortless pointing */}
              <mesh
                onPointerOver={(e) => {
                  e.stopPropagation();
                  setHoveredHub(null);
                  setHoveredSkillId(skill.id);
                  document.body.style.cursor = "pointer";
                }}
                onPointerOut={() => {
                  setHoveredSkillId((prev) => (prev === skill.id ? null : prev));
                  document.body.style.cursor = "auto";
                }}
              >
                <sphereGeometry args={[1.65, 12, 12]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>

              {/* Crisp Pinpoint Stellar Core */}
              <mesh scale={isHovered ? 1.45 : 1.0}>
                <sphereGeometry args={[0.09, 14, 14]} />
                <meshBasicMaterial color="#ffffff" />
              </mesh>

              {/* Telescope Optical Diffraction Starlight */}
              <sprite scale={[isHovered ? 4.4 : 2.35, isHovered ? 4.4 : 2.35, 1]}>
                <spriteMaterial
                  map={starFlareMap}
                  color={isHovered ? "#e0f2fe" : "#cbd5e1"}
                  transparent
                  opacity={isHovered ? 1.0 : 0.8}
                  blending={THREE.AdditiveBlending}
                  depthWrite={false}
                />
              </sprite>

              {/* Hover-Only Minimal Specimen Readout Card (Concept 1 Layout) */}
              {isHovered && (
                <Html distanceFactor={36} position={[1.25, -0.7, 0.2]}>
                  <div className="pointer-events-none w-60 border-l border-[#C8BEB0]/80 bg-gradient-to-r from-[#050507]/90 via-[#050507]/60 to-transparent pl-3 pr-4 py-1 text-left">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#F4F3EF]">
                      <span>{skill.name}</span>
                      <span className="text-[#52525E]">|</span>
                      <span className="font-mono text-[10px] font-medium text-[#C8BEB0]">
                        {skill.proficiency}
                      </span>
                      <span className="text-[#52525E]">|</span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#9A9AA3]">
                        {skill.category}
                      </span>
                    </div>
                    {skill.notes && (
                      <p className="mt-1 text-[11px] leading-snug text-[#B8B8C2]">
                        {skill.notes}
                      </p>
                    )}
                  </div>
                </Html>
              )}
            </group>
          );
        })}
      </group>
    </group>
  );
}

useGLTF.preload("/models/star_system.glb");
