"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { COSMIC_PROGRESS, REALM_ANCHORS } from "@/lib/cosmicConfig";
import {
  createGraniteStoneTexture,
  createTelescopeStarSystemViewTexture,
} from "@/lib/proceduralTextures";

interface ObservatorySceneProps {
  scrollProgressRef: React.MutableRefObject<number>;
  eyepiecePortalTexture?: THREE.Texture | null;
}

/**
 * Maps local Observatory progress [0..1] to the baked Blender animation clock [0..11.67s]
 * so the postbox flap + parchment letter hold in full camera view, double doors finish
 * opening before threshold entry, and the eyepiece view is ready on approach.
 */
function mapLocalProgressToMixerTime(localP: number): number {
  const stops: [number, number][] = [
    [0.0, 0.0],
    [0.14, 1.52], // Flap open & Welcome letter sliding toward camera
    [0.23, 1.96], // Hold readable framing on parchment card
    [0.36, 3.65], // Letter tucked inside; doors swung wide open
    [0.86, 10.15], // Staircase ascent finished; telescope ready
    [1.0, 11.67], // End of Observatory clip inside eyepiece
  ];

  for (let i = 0; i < stops.length - 1; i++) {
    const [p0, t0] = stops[i];
    const [p1, t1] = stops[i + 1];
    if (localP >= p0 && localP <= p1) {
      const f = (localP - p0) / (p1 - p0 || 1);
      return THREE.MathUtils.lerp(t0, t1, f);
    }
  }
  return 11.67;
}

/** Computes natural layered granite & mossy slope vertex colors on UV-less cliff geometry. */
function applyNaturalCliffVertexColors(geometry: THREE.BufferGeometry) {
  const posAttr = geometry.getAttribute("position");
  const normAttr = geometry.getAttribute("normal");
  if (!posAttr || !normAttr) return;

  const colors = new Float32Array(posAttr.count * 3);
  const cSoil = new THREE.Color("#1b2128");
  const cSlate = new THREE.Color("#2b333e");
  const cMoss = new THREE.Color("#26312a");
  const cRockDark = new THREE.Color("#151920");
  const work = new THREE.Color();

  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const ny = Math.abs(normAttr.getY(i));

    const noise =
      Math.sin(x * 0.45 + z * 0.35) * 0.5 +
      Math.cos(x * 1.15 - z * 0.95 + y * 1.7) * 0.3 +
      0.5;
    const strata = Math.sin(y * 3.8 + x * 0.4 + noise * 1.4) * 0.5 + 0.5;

    if (ny > 0.72) {
      // Flatter ledges: damp dark alpine earth & moss patches
      work.copy(cSoil).lerp(cMoss, THREE.MathUtils.clamp(noise * 0.65, 0, 1));
    } else {
      // Steep rocky faces: stratified alpine granite
      work.copy(cRockDark).lerp(cSlate, THREE.MathUtils.clamp(strata * 0.85, 0, 1));
    }

    // Subtle darkening in lower trail crevices
    const heightShade = THREE.MathUtils.clamp(0.75 + y * 0.08, 0.68, 1.05);
    work.multiplyScalar(heightShade);

    colors[i * 3] = work.r;
    colors[i * 3 + 1] = work.g;
    colors[i * 3 + 2] = work.b;
  }

  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

// Eyepiece optical alignment constants matching TEL_Eyepiece_GlassElement world pose
const EYEPIECE_GLASS_POS = new THREE.Vector3(-8.2835, 5.4149, -0.1816);
const EYEPIECE_INWARD_DIR = new THREE.Vector3(0.52, 0.77, 0.38).normalize();
const EYEPIECE_OUTWARD_DIR = EYEPIECE_INWARD_DIR.clone().negate();

export function ObservatoryScene({
  scrollProgressRef,
  eyepiecePortalTexture = null,
}: ObservatorySceneProps) {
  const { scene, animations } = useGLTF("/models/observatory_master.glb");
  const clonedScene = useMemo(() => scene.clone(true), [scene]);

  const groupRef = useRef<THREE.Group>(null);
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const actionsRef = useRef<THREE.AnimationAction[]>([]);
  const eyepieceViewMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const eyepieceCoatMatRef = useRef<THREE.ShaderMaterial | null>(null);

  const boulderTextures = useMemo(() => createGraniteStoneTexture("boulder"), []);
  const fallbackEyepieceTexture = useMemo(() => createTelescopeStarSystemViewTexture(), []);

  // Align circular lens strictly Y-up facing EYEPIECE_OUTWARD_DIR (0 deg roll vs main camera)
  const eyepieceDiscPose = useMemo(() => {
    const pos = EYEPIECE_GLASS_POS.clone().addScaledVector(EYEPIECE_INWARD_DIR, 0.012);
    const dummy = new THREE.Object3D();
    dummy.position.copy(pos);
    dummy.up.set(0, 1, 0);
    dummy.lookAt(pos.clone().add(EYEPIECE_OUTWARD_DIR));
    return { pos, quat: dummy.quaternion.clone() };
  }, []);

  const eyepieceSleevePose = useMemo(() => {
    const pos = EYEPIECE_GLASS_POS.clone().addScaledVector(EYEPIECE_INWARD_DIR, 0.004);
    const dummy = new THREE.Object3D();
    dummy.position.copy(pos);
    dummy.up.set(0, 1, 0);
    dummy.lookAt(pos.clone().add(EYEPIECE_OUTWARD_DIR));
    return { pos, quat: dummy.quaternion.clone() };
  }, []);

  const eyepieceCoatPose = useMemo(() => {
    const pos = EYEPIECE_GLASS_POS.clone().addScaledVector(EYEPIECE_INWARD_DIR, 0.006);
    const dummy = new THREE.Object3D();
    dummy.position.copy(pos);
    dummy.up.set(0, 1, 0);
    dummy.lookAt(pos.clone().add(EYEPIECE_OUTWARD_DIR));
    return { pos, quat: dummy.quaternion.clone() };
  }, []);

  // Natural sky-blue coated convex glass meniscus lens that clears iris-style upon eyepiece entry
  const coatMaterial = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uClear: { value: 0.0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uClear;
          varying vec2 vUv;
          void main() {
            vec2 c = (vUv - 0.5) * 2.0;
            float r = length(c);
            if (r > 1.0) discard;

            float z = sqrt(max(0.0, 1.0 - r * r * 0.65));
            vec3 normal = normalize(vec3(c.x * 0.65, c.y * 0.65, z));

            vec3 deepGlass = vec3(0.04, 0.17, 0.36);
            vec3 skyBlueGlass = vec3(0.24, 0.68, 0.96);
            float rimFactor = pow(clamp(r, 0.0, 1.0), 1.65);
            vec3 baseColor = mix(deepGlass, skyBlueGlass, rimFactor * 0.78);

            // Curved upper-left multi-coating specular reflection crescent
            vec3 lightDir = normalize(vec3(-0.48, 0.62, 0.62));
            float spec = pow(max(dot(normal, lightDir), 0.0), 16.0);
            float softSheen = smoothstep(0.05, 0.95, c.y * 0.65 - c.x * 0.55 + 0.25);
            baseColor += skyBlueGlass * softSheen * 0.24;
            baseColor += vec3(0.72, 0.92, 1.0) * spec * 0.48;

            // Subtle darker glass edge against black inner sleeve
            float edgeShadow = smoothstep(0.86, 1.0, r) * 0.55;
            baseColor = mix(baseColor, vec3(0.01, 0.04, 0.11), edgeShadow);

            // Solid opaque sky-blue lens while outside eyepiece (0% leak); clears iris-style once inside
            float baseOpacity = mix(1.0, 0.0, uClear);
            float radialClear = smoothstep(
              uClear * 1.15 - 0.22,
              uClear * 1.15 + 0.08,
              r + 0.18 * (1.0 - uClear)
            );
            float alpha = uClear < 0.002 ? 1.0 : clamp(baseOpacity * radialClear, 0.0, 1.0);

            gl_FragColor = vec4(baseColor, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    if (eyepieceViewMatRef.current) {
      eyepieceViewMatRef.current.needsUpdate = true;
    }
  }, [eyepiecePortalTexture]);

  useEffect(() => {
    const mixer = new THREE.AnimationMixer(clonedScene);
    mixerRef.current = mixer;
    const actions: THREE.AnimationAction[] = [];

    animations.forEach((clip) => {
      const action = mixer.clipAction(clip);
      action.clampWhenFinished = true;
      action.setLoop(THREE.LoopOnce, 1);
      action.play();
      actions.push(action);
    });
    actionsRef.current = actions;

    const boulderMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color("#8a95a5"),
      map: boulderTextures.map,
      bumpMap: boulderTextures.bumpMap,
      bumpScale: 0.035,
      roughness: 0.9,
      metalness: 0.04,
      emissive: new THREE.Color("#000000"),
      emissiveIntensity: 0,
    });

    const cliffMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.02,
      emissive: new THREE.Color("#000000"),
      emissiveIntensity: 0,
    });

    clonedScene.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = true;

      // 1. Replace square eyepiece backdrop & tiny square image plane & coated glare lens
      //    (handled cleanly by the sharp circular optical star-system disc & matte black field stop below)
      if (
        mesh.name.includes("TEL_Eyepiece_BlackBackdrop") ||
        mesh.name.includes("TEL_Eyepiece_StarImage_Plane") ||
        mesh.name.includes("TEL_Eyepiece_GlassElement")
      ) {
        mesh.visible = false;
        return;
      }

      // 2. Replace white washed-out procedural granite on Crag Boulders & Foreground Cliff
      if (mesh.name.includes("TERRAIN_CragBoulder")) {
        mesh.material = boulderMat;
        return;
      }
      if (mesh.name.includes("TERRAIN_Foreground_Cliff")) {
        const geo = mesh.geometry.clone();
        applyNaturalCliffVertexColors(geo);
        mesh.geometry = geo;
        mesh.material = cliffMat;
        return;
      }

      if (!mesh.material) return;
      const mat = (mesh.material as THREE.MeshStandardMaterial).clone();
      mesh.material = mat;

      // 3. Matte dark charcoal rubber eyecup & anodized housing so close-up bezel never blooms white
      if (mesh.name.includes("TEL_Eyepiece_RubberEyecup")) {
        mat.color = new THREE.Color("#10141c");
        mat.emissive = new THREE.Color("#000000");
        mat.emissiveIntensity = 0;
        mat.roughness = 0.92;
        mat.metalness = 0.02;
        return;
      }
      if (mesh.name.includes("TEL_Eyepiece_Housing") || mesh.name.includes("TEL_Eyepiece_ChromeDrawtube")) {
        mat.emissive = new THREE.Color("#000000");
        mat.emissiveIntensity = 0;
        mat.roughness = Math.max(mat.roughness ?? 0.5, 0.45);
        return;
      }

      // 4. Keep glowing observatory windows & town lights warm while taming wall/metal blowout
      if (mat.name.includes("WindowGlass") || mat.name.includes("TownLights")) {
        mat.emissiveIntensity = Math.min(mat.emissiveIntensity ?? 1.4, 1.4);
        return;
      }

      if (mat.name.includes("Postbox_LetterPaper")) {
        mat.emissiveIntensity = 0.28;
        return;
      }

      // Dampen over-bright baked emissive on interior stucco, trim, concrete & telescope finishes
      if (
        mat.name.includes("INT_CreamWall") ||
        mat.name.includes("OBS_CreamStucco") ||
        mat.name.includes("OBS_ClassicalTrim") ||
        mat.name.includes("INT_ConcreteFloor") ||
        mat.name.includes("INT_TrackRoller") ||
        mat.name.includes("TEL_CreamEnamel") ||
        mat.name.includes("TEL_ChromeSteel") ||
        mat.name.includes("TEL_PolishedBrass") ||
        mat.name.includes("OBS_GeodesicStrut") ||
        mat.name.includes("Trail_Flagstone") ||
        mat.name.includes("OBS_BasementPlinth")
      ) {
        mat.emissiveIntensity = 0.05;
        if (mat.roughness !== undefined && mat.roughness < 0.35) {
          mat.roughness = Math.max(mat.roughness, 0.38);
        }
      }
    });

    return () => {
      actionsRef.current = [];
      mixer.stopAllAction();
      mixer.uncacheRoot(clonedScene);
    };
  }, [clonedScene, animations, boulderTextures]);

  useFrame(() => {
    const p = scrollProgressRef.current;
    const isVisible = p < COSMIC_PROGRESS.OBSERVATORY_END;

    if (groupRef.current) {
      // Strictly hide Observatory + mountain terrain the exact moment camera enters Star System portal
      groupRef.current.visible = isVisible;
    }

    if (!isVisible) return;

    const localP = THREE.MathUtils.clamp(p / COSMIC_PROGRESS.OBSERVATORY_END, 0, 1);

    if (mixerRef.current) {
      const mixerTime = mapLocalProgressToMixerTime(localP);
      // Scrub every action explicitly so LoopOnce clips never stay paused after passing 10s
      actionsRef.current.forEach((action) => {
        const dur = action.getClip().duration || 10;
        action.paused = false;
        action.enabled = true;
        action.time = THREE.MathUtils.clamp(mixerTime, 0, Math.max(dur - 0.0005, 0));
      });
      mixerRef.current.update(0);
      clonedScene.updateMatrixWorld(true);
    }

    // Keep eyepiece 100% solid sky-blue until completely sealed inside optical bore (p >= 0.2105)
    const lensClear = THREE.MathUtils.smoothstep(p, 0.2105, 0.218);
    if (eyepieceCoatMatRef.current) {
      eyepieceCoatMatRef.current.uniforms.uClear.value = lensClear;
    }
    if (eyepieceViewMatRef.current) {
      eyepieceViewMatRef.current.opacity = p >= 0.210 ? 1 : 0;
    }
  });

  return (
    <group ref={groupRef} position={REALM_ANCHORS.observatory} name="Observatory_Realm">
      <primitive object={clonedScene} />

      {/* Recessed Live Optical Telescope Lens (1:1 live projection of Project Universe) */}
      <mesh position={eyepieceDiscPose.pos} quaternion={eyepieceDiscPose.quat} renderOrder={1}>
        <circleGeometry args={[0.0495, 72]} />
        <meshBasicMaterial
          ref={eyepieceViewMatRef}
          map={eyepiecePortalTexture || fallbackEyepieceTexture}
          transparent
          opacity={0}
          side={THREE.DoubleSide}
          toneMapped={false}
        />
      </mesh>

      {/* Deep Matte Optical Tube Bore Sleeve & Curved Sky-Blue Glass Lens Front */}
      <group position={eyepieceSleevePose.pos} quaternion={eyepieceSleevePose.quat}>
        <mesh rotation={[Math.PI / 2, 0, 0]} renderOrder={1}>
          <cylinderGeometry args={[0.052, 0.052, 0.022, 64, 1, true]} />
          <meshBasicMaterial color="#020308" side={THREE.DoubleSide} />
        </mesh>
      </group>
      <mesh position={eyepieceCoatPose.pos} quaternion={eyepieceCoatPose.quat} renderOrder={2}>
        <circleGeometry args={[0.0505, 64]} />
        <primitive
          ref={eyepieceCoatMatRef}
          object={coatMaterial}
          attach="material"
        />
      </mesh>

      {/* Balanced Nocturnal Moonlight + Natural Warm Observatory Lighting (zero wall blowout) */}
      <hemisphereLight args={["#64748b", "#090d16", 0.34]} />
      <directionalLight position={[-16, 26, 24]} intensity={0.78} color="#cbd5e1" />
      <directionalLight position={[18, 12, 16]} intensity={0.25} color="#94a3b8" />

      {/* Soft Postbox Lantern Glow */}
      <pointLight position={[-2.2, 2.3, 9.5]} intensity={2.4} distance={10} decay={2} color="#fbbf24" />

      {/* Exterior Steps Porch Sconce */}
      <pointLight position={[-4.6, 2.7, 6.0]} intensity={1.8} distance={9} decay={2} color="#f59e0b" />

      {/* Balanced Interior Foyer & Helical Stairwell Lighting */}
      <pointLight position={[-6.8, 3.0, 2.2]} intensity={2.1} distance={12} decay={2} color="#f6c978" />
      <pointLight position={[-9.5, 3.3, 1.2]} intensity={1.5} distance={10} decay={2} color="#f5b864" />
      <pointLight position={[-9.4, 4.5, -1.5]} intensity={1.4} distance={10} decay={2} color="#f6c978" />

      {/* Subtle Upper Observation Dome Ambient (avoids dome strut hotspots behind eyepiece) */}
      <pointLight position={[-5.6, 6.2, 1.4]} intensity={0.9} distance={13} decay={2} color="#fde68a" />
      <pointLight position={[-9.2, 6.4, -1.4]} intensity={0.65} distance={10} decay={2} color="#94a3b8" />
    </group>
  );
}

useGLTF.preload("/models/observatory_master.glb");
