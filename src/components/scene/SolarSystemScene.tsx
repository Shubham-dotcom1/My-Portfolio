"use client";

import { useEffect, useMemo, useRef } from "react";
import { ThreeEvent, useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import { COSMIC_PROGRESS, REALM_ANCHORS } from "@/lib/cosmicConfig";
import {
  createAsteroidRegolithTexture,
  createEarthOrbitAtmosphereMaterial,
} from "@/lib/proceduralTextures";

interface SolarSystemSceneProps {
  scrollProgressRef: React.MutableRefObject<number>;
}

const VOYAGER_BASE_PITCH = 0.04;
const VOYAGER_BASE_YAW = 2.26;
const DAWN_BASE_PITCH = 0.22;
const DAWN_BASE_YAW = -0.7;
const DAWN_BASE_ROLL = 1.12;

interface SpacecraftCtrl {
  isDragging: boolean;
  isHovered: boolean;
  lastX: number;
  lastY: number;
  targetYaw: number;
  currentYaw: number;
  targetPitch: number;
  currentPitch: number;
  velYaw: number;
  velPitch: number;
  hoverTiltX: number;
  hoverTiltY: number;
}

function createSpacecraftCtrl(basePitch: number, baseYaw: number): SpacecraftCtrl {
  return {
    isDragging: false,
    isHovered: false,
    lastX: 0,
    lastY: 0,
    targetYaw: baseYaw,
    currentYaw: baseYaw,
    targetPitch: basePitch,
    currentPitch: basePitch,
    velYaw: 0,
    velPitch: 0,
    hoverTiltX: 0,
    hoverTiltY: 0,
  };
}

function stepSpacecraftTransform(
  holder: THREE.Group,
  ctrl: SpacecraftCtrl,
  pointer: THREE.Vector2,
  t: number,
  dt: number,
  baseRoll = 0,
  phaseOffset = 0
) {
  if (!ctrl.isDragging) {
    ctrl.targetYaw += ctrl.velYaw * 0.65;
    ctrl.targetPitch = THREE.MathUtils.clamp(
      ctrl.targetPitch + ctrl.velPitch * 0.65,
      -1.25,
      1.25
    );
    ctrl.velYaw *= Math.exp(-5.0 * dt);
    ctrl.velPitch *= Math.exp(-5.0 * dt);
  }

  const parallaxX = ctrl.isHovered && !ctrl.isDragging ? pointer.y * 0.1 : 0;
  const parallaxY = ctrl.isHovered && !ctrl.isDragging ? pointer.x * 0.12 : 0;
  ctrl.hoverTiltX = THREE.MathUtils.lerp(ctrl.hoverTiltX, parallaxX, 1 - Math.exp(-6 * dt));
  ctrl.hoverTiltY = THREE.MathUtils.lerp(ctrl.hoverTiltY, parallaxY, 1 - Math.exp(-6 * dt));

  ctrl.currentYaw = THREE.MathUtils.lerp(ctrl.currentYaw, ctrl.targetYaw, 1 - Math.exp(-10 * dt));
  ctrl.currentPitch = THREE.MathUtils.lerp(
    ctrl.currentPitch,
    ctrl.targetPitch,
    1 - Math.exp(-10 * dt)
  );

  holder.rotation.set(
    ctrl.currentPitch + ctrl.hoverTiltX,
    ctrl.currentYaw + ctrl.hoverTiltY + Math.sin(t * 0.22 + phaseOffset) * 0.025,
    baseRoll
  );

  const targetFloatX = ctrl.isHovered ? THREE.MathUtils.clamp(pointer.x * 0.55, -0.45, 0.45) : 0;
  const targetFloatY =
    Math.sin(t * 0.48 + phaseOffset) * 0.12 +
    (ctrl.isHovered ? THREE.MathUtils.clamp(pointer.y * 0.4, -0.35, 0.35) : 0);

  holder.position.x = THREE.MathUtils.lerp(holder.position.x, targetFloatX, 1 - Math.exp(-5 * dt));
  holder.position.y = THREE.MathUtils.lerp(holder.position.y, targetFloatY, 1 - Math.exp(-5 * dt));
}

function createGlbUvSphere(radius: number, wSeg: number, hSeg: number): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, wSeg, hSeg);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setY(i, 1 - uv.getY(i));
  }
  uv.needsUpdate = true;
  return geo;
}

export function SolarSystemScene({ scrollProgressRef }: SolarSystemSceneProps) {
  const voyagerGltf = useGLTF("/models/voyager_1.glb");
  const dawnGltf = useGLTF("/models/dawn_craft.glb");
  const asteroidsGltf = useGLTF("/models/asteroids.glb");
  const earthGltf = useGLTF("/models/earth_10k.glb");

  const voyagerHolderRef = useRef<THREE.Group>(null);
  const dawnHolderRef = useRef<THREE.Group>(null);
  const dawnKeyLightRef = useRef<THREE.PointLight>(null);
  const dawnFillLightRef = useRef<THREE.PointLight>(null);
  const asteroidBeltRef = useRef<THREE.Group>(null);
  const astLight1Ref = useRef<THREE.PointLight>(null);
  const astLight2Ref = useRef<THREE.PointLight>(null);
  const astLight3Ref = useRef<THREE.PointLight>(null);
  const wasBeltOpaqueRef = useRef(false);
  const earthHolderRef = useRef<THREE.Group>(null);
  const earthStarsRef = useRef<THREE.Group>(null);
  const earthFillLightRef = useRef<THREE.PointLight>(null);
  const sunriseLightRef = useRef<THREE.DirectionalLight>(null);

  const voyagerCtrlRef = useRef<SpacecraftCtrl>(
    createSpacecraftCtrl(VOYAGER_BASE_PITCH, VOYAGER_BASE_YAW)
  );
  const dawnCtrlRef = useRef<SpacecraftCtrl>(createSpacecraftCtrl(DAWN_BASE_PITCH, DAWN_BASE_YAW));

  const earthAtmoMat = useMemo(() => createEarthOrbitAtmosphereMaterial(), []);
  const asteroidRockMaps = useMemo(() => createAsteroidRegolithTexture(), []);

  // 1. Clean, center on Dish/Bus hub, and upgrade metallic Kapton foil PBR realism on Voyager 1
  const voyagerModel = useMemo(() => {
    const cloned = voyagerGltf.scene.clone(true);
    const control = cloned.getObjectByName("Voyager_Master_Control") || cloned;
    const starsBox = cloned.getObjectByName("Space_Stars_3D");
    if (starsBox) starsBox.visible = false;

    control.traverse((o) => {
      if (Math.abs(o.scale.x) < 0.001) o.scale.x = 1;
      if (Math.abs(o.scale.y) < 0.001) o.scale.y = 1;
      if (Math.abs(o.scale.z) < 0.001) o.scale.z = 1;
      if (o.name.includes("Light")) o.visible = false;

      const mesh = o as THREE.Mesh;
      if (mesh.isMesh && mesh.material) {
        const m = (mesh.material as THREE.MeshStandardMaterial).clone();
        const c = m.color;
        const isWarmGold = c.r > 0.25 && c.g > 0.2 && c.b < 0.12;
        const isWhiteDish = c.r > 0.42 && c.g > 0.4 && c.b > 0.4;

        if (isWarmGold) {
          m.metalness = 0.65;
          m.roughness = 0.3;
        } else if (isWhiteDish) {
          m.metalness = 0.08;
          m.roughness = 0.58;
        } else {
          m.metalness = 0.5;
          m.roughness = 0.38;
        }
        mesh.material = m;
      }
    });

    control.position.set(0, 0, 0);
    control.rotation.set(0, 0, 0);
    control.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(control);
    const size = new THREE.Vector3();
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 1);
    const normScale = 10.6 / maxDim;

    const wrapper = new THREE.Group();
    control.position.set(-1.95, 0.0, -2.35);
    wrapper.add(control);
    wrapper.scale.setScalar(normScale);
    return wrapper;
  }, [voyagerGltf.scene]);

  // 2. Clean, center & upgrade realistic PBR solar/metallic surfaces on Dawn Spacecraft
  const dawnModel = useMemo(() => {
    const cloned = dawnGltf.scene.clone(true);
    const root = cloned.getObjectByName("Dawn_Probe_Root") || cloned;

    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const m = (mesh.material as THREE.MeshStandardMaterial).clone();
      const matName = (m.name || "").toLowerCase();

      // Fix glTF omitted metallicFactor=1.0 black-out under space lighting by calibrating PBR explicitly
      if (matName.includes("solp")) {
        m.color = new THREE.Color("#1d3b7a");
        m.metalness = 0.42;
        m.roughness = 0.22;
      } else if (matName.includes("material020") || matName.includes("material050")) {
        m.metalness = 0.58;
        m.roughness = 0.28;
      } else if (matName.includes("engine")) {
        m.color = new THREE.Color("#64748b");
        m.metalness = 0.62;
        m.roughness = 0.32;
      } else {
        if (m.color.r < 0.05 && m.color.g < 0.05 && m.color.b < 0.05) {
          m.color = new THREE.Color("#cbd5e1");
        }
        m.metalness = 0.4;
        m.roughness = 0.36;
      }
      mesh.material = m;
    });

    root.position.set(0, 0, 0);
    root.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(root);
    const center = new THREE.Vector3();
    const size = new THREE.Vector3();
    box.getCenter(center);
    box.getSize(size);
    const maxDim = Math.max(size.x, size.y, size.z, 1);
    const normScale = 11.4 / maxDim;

    const wrapper = new THREE.Group();
    root.position.sub(center);
    wrapper.add(root);
    wrapper.scale.setScalar(normScale);
    return wrapper;
  }, [dawnGltf.scene]);

  // 3. Realistic Sunlit Cratered Chondrite Asteroid Corridor (Tapered Organic Stream)
  const { asteroidsModel, asteroidRocks, regolithMat } = useMemo(() => {
    const cloned = asteroidsGltf.scene.clone(true);
    const wrapper = new THREE.Group();
    const rocks: { mesh: THREE.Object3D; spinX: number; spinY: number; spinZ: number }[] = [];

    const mat = new THREE.MeshStandardMaterial({
      map: asteroidRockMaps.map,
      bumpMap: asteroidRockMaps.bumpMap,
      bumpScale: 0.58,
      color: new THREE.Color("#cfc6bc"),
      roughness: 0.93,
      metalness: 0.06,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    const children = [...cloned.children];
    children.forEach((child, idx) => {
      if (Math.abs(child.position.y) > 400) {
        return; // skip base templates parked at y=-25000
      }

      const adj = child.clone(true);
      const centeredZ = (adj.position.z + 135) * 1.18;
      const flare = 1 + Math.pow(Math.min(Math.abs(centeredZ) / 145, 1), 1.35) * 1.65;

      adj.position.x = (adj.position.x + 17.5) * flare * 1.35;
      adj.position.y = adj.position.y * flare * 1.15;
      adj.position.z = centeredZ;

      // Natural size diversity across corridor boulders without flat box silhouettes
      const sizeJitter = 1.7 + ((idx * 37) % 10) * 0.14;
      adj.scale.multiplyScalar(sizeJitter);

      const tunnelDist = Math.hypot(adj.position.x, adj.position.y);
      if (tunnelDist < 9.5) {
        const pushAngle = tunnelDist > 0.01 ? Math.atan2(adj.position.y, adj.position.x) : idx;
        const radialTarget = 10.2 + ((idx * 17) % 5) * 0.85;
        adj.position.x = Math.cos(pushAngle) * radialTarget;
        adj.position.y = Math.sin(pushAngle) * radialTarget;
      }

      adj.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.material = mat;
          m.castShadow = false;
          m.receiveShadow = true;
        }
      });

      const spinSign = idx % 2 === 0 ? 1 : -1;
      rocks.push({
        mesh: adj,
        spinX: spinSign * (0.04 + (idx % 5) * 0.015),
        spinY: -spinSign * (0.05 + (idx % 4) * 0.018),
        spinZ: spinSign * (0.03 + (idx % 3) * 0.012),
      });
      wrapper.add(adj);
    });

    return { asteroidsModel: wrapper, asteroidRocks: rocks, regolithMat: mat };
  }, [asteroidsGltf.scene, asteroidRockMaps]);

  // 4. Clean 10K NASA Earth with Smooth High-Segment Geometry, Wispy Clouds & Night City Lights
  const { earthSystem, earthGlobeGroup, earthCloudMat, earthCityUniform, earthSmoothGeos, earthCustomMats } = useMemo(() => {
    const cloned = earthGltf.scene.clone(true);
    const earth = cloned.getObjectByName("Earth") as THREE.Mesh | undefined;
    const clouds = cloned.getObjectByName("Clouds") as THREE.Mesh | undefined;
    const atmo = cloned.getObjectByName("Atmosphere") as THREE.Mesh | undefined;
    const moon = cloned.getObjectByName("Moon") as THREE.Mesh | undefined;

    [
      "Earth.001",
      "Clouds.001",
      "Atmosphere.001",
      "Aurorae",
      "Moon.001",
      "Sphere.004",
      "Empty",
    ].forEach((n) => {
      const obj = cloned.getObjectByName(n);
      if (obj) obj.visible = false;
    });

    const geoEarth = createGlbUvSphere(1.0, 128, 96);
    const geoClouds = createGlbUvSphere(1.011, 96, 72);
    const geoAtmo = createGlbUvSphere(1.022, 96, 64);
    const geoMoon = createGlbUvSphere(1.0, 64, 48);
    const customMats: THREE.Material[] = [];

    if (moon) {
      moon.geometry = geoMoon;
      moon.visible = true;
      moon.position.set(-2.4, 1.15, -0.25);
      moon.scale.setScalar(0.27);
      if (moon.isMesh && moon.material) {
        const oldMMat = moon.material as THREE.MeshStandardMaterial;
        const mMat = new THREE.MeshStandardMaterial({
          map: oldMMat.map ?? null,
          bumpMap: oldMMat.normalMap ?? null, // GLB exports moonbump4k grayscale heightmap as normalTexture
          bumpScale: 0.025,
          roughness: 0.92,
          metalness: 0.0,
        });
        if (mMat.map) mMat.map.anisotropy = 16;
        moon.material = mMat;
        customMats.push(mMat);
      }
    }

    // Preserve natural upright Earth orientation (only slow axial spin around Y)
    const globeGroup = new THREE.Group();
    globeGroup.rotation.set(0.08, -0.55, 0);
    cloned.add(globeGroup);

    const sunUniform = { value: new THREE.Vector3(-136.5, 11.6, -1588.8) };
    earthAtmoMat.uniforms.uEarthCenter.value.copy(REALM_ANCHORS.earthOrbit);

    if (earth && earth.isMesh && earth.material) {
      earth.geometry = geoEarth;
      globeGroup.add(earth);
      const oldMat = earth.material as THREE.MeshStandardMaterial;
      const mat = new THREE.MeshStandardMaterial({
        map: oldMat.map ?? null,
        bumpMap: oldMat.normalMap ?? null, // Move grayscale 8081_earthbump10k out of normalMap to avoid UV pole cone glare
        bumpScale: 0.015,
        color: new THREE.Color("#f0f6ff"),
        emissive: new THREE.Color("#ffffff"),
        emissiveIntensity: 1.0,
        roughness: 0.86,
        metalness: 0.04,
      });
      if (mat.map) mat.map.anisotropy = 16;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uSunWorldPos = sunUniform;
        shader.uniforms.uEarthCenter = { value: REALM_ANCHORS.earthOrbit.clone() };

        shader.vertexShader = shader.vertexShader
          .replace(
            "#include <common>",
            `#include <common>
            varying vec3 vEarthWorldPos;
            varying vec3 vEarthObjPos;`
          )
          .replace(
            "#include <begin_vertex>",
            `#include <begin_vertex>
            vEarthObjPos = normalize(position);
            vEarthWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
          );

        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            `#include <common>
            uniform vec3 uSunWorldPos;
            uniform vec3 uEarthCenter;
            varying vec3 vEarthWorldPos;
            varying vec3 vEarthObjPos;

            float hashE(vec3 p) {
              p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.23));
              p *= 17.0;
              return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
            }
            float vnoiseE(vec3 x) {
              vec3 i = floor(x);
              vec3 f = fract(x);
              f = f * f * (3.0 - 2.0 * f);
              return mix(
                mix(mix(hashE(i + vec3(0.0,0.0,0.0)), hashE(i + vec3(1.0,0.0,0.0)), f.x),
                    mix(hashE(i + vec3(0.0,1.0,0.0)), hashE(i + vec3(1.0,1.0,0.0)), f.x), f.y),
                mix(mix(hashE(i + vec3(0.0,0.0,1.0)), hashE(i + vec3(1.0,0.0,1.0)), f.x),
                    mix(hashE(i + vec3(0.0,1.0,1.0)), hashE(i + vec3(1.0,1.0,1.0)), f.x), f.y),
                f.z
              );
            }
            float fbmEarth(vec3 p) {
              float v = 0.0;
              float a = 0.5;
              for (int i = 0; i < 4; i++) {
                v += a * vnoiseE(p);
                p = p * 2.07 + vec3(1.7, 9.2, 4.3);
                a *= 0.5;
              }
              return v;
            }
            vec3 hash33(vec3 p) {
              p = vec3(
                dot(p, vec3(127.1, 311.7, 74.7)),
                dot(p, vec3(269.5, 183.3, 246.1)),
                dot(p, vec3(113.5, 271.9, 124.6))
              );
              return fract(sin(p) * 43758.5453123);
            }
            vec2 voronoiCity(vec3 x) {
              vec3 n = floor(x);
              vec3 f = fract(x);
              float md1 = 8.0;
              float md2 = 8.0;
              for (int k = -1; k <= 1; k++) {
                for (int j = -1; j <= 1; j++) {
                  for (int i = -1; i <= 1; i++) {
                    vec3 g = vec3(float(i), float(j), float(k));
                    vec3 o = hash33(n + g);
                    vec3 r = g + (0.15 + 0.70 * o) - f;
                    float d = dot(r, r);
                    if (d < md1) {
                      md2 = md1;
                      md1 = d;
                    } else if (d < md2) {
                      md2 = d;
                    }
                  }
                }
              }
              float f1 = sqrt(md1);
              float f2 = sqrt(md2);
              return vec2(f1, f2 - f1);
            }`
          )
          .replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
            // Clear Blender orange emissive wash so only continental night city-light webs glow
            totalEmissiveRadiance = vec3(0.0);
            float oceanBlue = diffuseColor.b - max(diffuseColor.r, diffuseColor.g * 0.96);
            float isOcean = smoothstep(0.008, 0.055, oceanBlue);
            float minChannel = min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
            float isPolarIce = smoothstep(0.58, 0.82, minChannel) * smoothstep(0.52, 0.86, abs(vEarthObjPos.y));
            float latLimit = smoothstep(0.92, 0.42, abs(vEarthObjPos.y));
            float desertRatio = (diffuseColor.r - diffuseColor.b) / max(diffuseColor.r, 0.01);
            float fertileMask = 1.0 - smoothstep(0.32, 0.48, diffuseColor.r) * smoothstep(0.18, 0.36, desertRatio);
            float landMask = clamp((1.0 - isOcean) * (1.0 - isPolarIce) * latLimit * (0.22 + 0.78 * fertileMask), 0.0, 1.0);

            // Real orbital radial city hubs + polygonal branching highway veins (zero contour loops)
            float regionDensity = fbmEarth(vEarthObjPos * 19.0 + vec3(2.1, 1.4, 3.8));
            float metroMask = smoothstep(0.45, 0.70, regionDensity);
            vec3 spWarp = vEarthObjPos * 74.0 + vec3(fbmEarth(vEarthObjPos * 24.0) * 0.42);
            vec2 v1 = voronoiCity(spWarp);
            vec2 v2 = voronoiCity(vEarthObjPos * 175.0 + vec3(2.3));

            float hubs = exp(-v1.x * v1.x * 58.0) * metroMask * 4.4;
            float roadMask = smoothstep(0.42, 0.68, regionDensity);
            float roadBeads = 0.25 + 0.75 * smoothstep(0.30, 0.72, fbmEarth(vEarthObjPos * 145.0));
            float roads = exp(-v1.y * v1.y * 540.0) * roadMask * roadBeads * 2.0;
            float towns = exp(-v2.x * v2.x * 68.0) * metroMask * 1.45;

            float cityPower = (hubs + roads + towns) * landMask;
            vec3 surfN = normalize(vEarthWorldPos - uEarthCenter);
            float nDotS = dot(surfN, normalize(uSunWorldPos - vEarthWorldPos));
            float nightMask = smoothstep(0.05, -0.22, nDotS);
            vec3 cityGold = mix(vec3(1.0, 0.56, 0.14), vec3(1.0, 0.94, 0.78), clamp(cityPower * 0.55, 0.0, 1.0));
            totalEmissiveRadiance += cityGold * cityPower * nightMask * 2.15;`
          )
          .replace(
            "#include <lights_fragment_end>",
            `#include <lights_fragment_end>
            vec3 nightVec = normalize(vEarthWorldPos - uEarthCenter);
            float nightShadowDim = smoothstep(0.08, -0.22, dot(nightVec, normalize(uSunWorldPos - vEarthWorldPos)));
            float nightLuma = dot(reflectedLight.indirectDiffuse, vec3(0.299, 0.587, 0.114));
            vec3 slateNight = vec3(0.24, 0.42, 0.78) * nightLuma + vec3(0.008, 0.015, 0.032);
            reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, slateNight, nightShadowDim * 0.92);
            reflectedLight.directDiffuse *= mix(1.0, 0.22, nightShadowDim);`
          );
      };
      mat.customProgramCacheKey = () => "leo-earth-city-lights-v8";
      earth.material = mat;
      customMats.push(mat);
    }

    let cMatOut: THREE.MeshStandardMaterial | null = null;
    if (clouds && clouds.isMesh && clouds.material) {
      clouds.geometry = geoClouds;
      globeGroup.add(clouds);
      const oldCMat = clouds.material as THREE.MeshStandardMaterial;
      const cMat = new THREE.MeshStandardMaterial({
        map: oldCMat.map ?? null,
        color: new THREE.Color("#b8cce6"),
        transparent: true,
        opacity: 0.2,
        alphaTest: 0.02,
        roughness: 0.95,
        metalness: 0.0,
        depthWrite: false,
      });
      if (cMat.map) cMat.map.anisotropy = 16;
      clouds.material = cMat;
      cMatOut = cMat;
      customMats.push(cMat);
    }

    if (atmo && atmo.isMesh) {
      atmo.scale.setScalar(1.0);
      atmo.geometry = geoAtmo;
      atmo.material = earthAtmoMat;
      globeGroup.add(atmo);
    }

    return {
      earthSystem: cloned,
      earthGlobeGroup: globeGroup,
      earthCloudMat: cMatOut,
      earthCityUniform: sunUniform,
      earthSmoothGeos: [geoEarth, geoClouds, geoAtmo, geoMoon],
      earthCustomMats: customMats,
    };
  }, [earthGltf.scene, earthAtmoMat]);

  // Crisp screen-space stars surrounding Earth_Orbit_Sector (visible above Africa horizon at 092%)
  const earthStarObj = useMemo(() => {
    const count = 4200;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const palette = [
      new THREE.Color("#ffffff"),
      new THREE.Color("#dbeafe"),
      new THREE.Color("#e0f2fe"),
      new THREE.Color("#fef3c7"),
    ];

    for (let i = 0; i < count; i++) {
      const u = (i * 0.61803398875) % 1;
      const v = (((i * 1.61803398875 + Math.sin(i * 12.9898) * 43758.5453) % 1) + 1) % 1;
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const r = 240 + ((i * 97) % 150);

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

      const col = palette[i % palette.length];
      const bright = 0.58 + ((i * 53) % 42) / 100;
      colors[i * 3] = col.r * bright;
      colors[i * 3 + 1] = col.g * bright;
      colors[i * 3 + 2] = col.b * bright;
      sizes[i] = 1.4 + Math.pow(((i * 31) % 100) / 100, 2.2) * 2.6;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: typeof window !== "undefined" ? Math.min(window.devicePixelRatio || 1, 2) : 1 },
      },
      vertexShader: `
        attribute float aSize;
        attribute vec3 aColor;
        varying vec3 vColor;
        uniform float uPixelRatio;
        void main() {
          vColor = aColor;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = clamp(aSize * uPixelRatio, 1.2, 4.8);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        void main() {
          float dist = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (dist > 1.0) discard;
          float core = exp(-dist * dist * 5.2);
          gl_FragColor = vec4(vColor, core);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    return pts;
  }, []);

  useEffect(() => {
    return () => {
      earthAtmoMat.dispose();
      regolithMat.dispose();
      earthSmoothGeos.forEach((g) => g.dispose());
      earthCustomMats.forEach((m) => m.dispose());
      earthStarObj.geometry.dispose();
      (earthStarObj.material as THREE.Material).dispose();
      asteroidRockMaps.map.dispose();
      asteroidRockMaps.bumpMap.dispose();
    };
  }, [earthAtmoMat, regolithMat, earthSmoothGeos, earthCustomMats, earthStarObj, asteroidRockMaps]);

  useEffect(() => {
    if (dawnHolderRef.current) {
      dawnHolderRef.current.rotation.set(DAWN_BASE_PITCH, DAWN_BASE_YAW, DAWN_BASE_ROLL);
    }
    if (voyagerHolderRef.current) {
      voyagerHolderRef.current.rotation.set(VOYAGER_BASE_PITCH, VOYAGER_BASE_YAW, 0);
    }
    if (earthHolderRef.current) {
      earthHolderRef.current.rotation.set(0, 0, 0);
    }
    if (sunriseLightRef.current) {
      sunriseLightRef.current.target.position.copy(REALM_ANCHORS.earthOrbit);
      sunriseLightRef.current.target.updateMatrixWorld();
    }
  }, []);

  // Shared global pointer drag listeners driving whichever spacecraft (Voyager or Dawn) is grabbed
  useEffect(() => {
    const updateDraggedCtrl = (ctrl: SpacecraftCtrl, clientX: number, clientY: number) => {
      const dx = clientX - ctrl.lastX;
      const dy = clientY - ctrl.lastY;
      ctrl.lastX = clientX;
      ctrl.lastY = clientY;
      ctrl.velYaw = dx * 0.0085;
      ctrl.velPitch = dy * 0.0065;
      ctrl.targetYaw += ctrl.velYaw;
      ctrl.targetPitch = THREE.MathUtils.clamp(ctrl.targetPitch + ctrl.velPitch, -1.25, 1.25);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (voyagerCtrlRef.current.isDragging) {
        updateDraggedCtrl(voyagerCtrlRef.current, e.clientX, e.clientY);
      }
      if (dawnCtrlRef.current.isDragging) {
        updateDraggedCtrl(dawnCtrlRef.current, e.clientX, e.clientY);
      }
    };

    const onPointerUp = () => {
      let anyHovered = false;
      for (const ctrl of [voyagerCtrlRef.current, dawnCtrlRef.current]) {
        if (ctrl.isDragging) ctrl.isDragging = false;
        if (ctrl.isHovered) anyHovered = true;
      }
      document.body.style.cursor = anyHovered ? "grab" : "auto";
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
    };
  }, []);

  const beginSpacecraftDrag = (ctrl: SpacecraftCtrl) => (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    ctrl.isDragging = true;
    ctrl.lastX = e.clientX;
    ctrl.lastY = e.clientY;
    ctrl.velYaw = 0;
    ctrl.velPitch = 0;
    document.body.style.cursor = "grabbing";
  };

  useFrame(({ clock, pointer }, delta) => {
    const p = scrollProgressRef.current;
    const t = clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    const showVoyager = p >= 0.465 && p <= COSMIC_PROGRESS.DAWN_START + 0.08;
    const beltFadeIn = THREE.MathUtils.smoothstep(p, 0.642, 0.682);
    const beltFadeOut = 1 - THREE.MathUtils.smoothstep(p, 0.738, 0.782);
    const beltAlpha = beltFadeIn * beltFadeOut;
    const showAsteroids = beltAlpha > 0.004;
    const dawnLightScale = THREE.MathUtils.smoothstep(p, 0.705, 0.752);
    const showDawn = p >= 0.695 && p <= COSMIC_PROGRESS.EARTH_START + 0.06;
    const showEarth = p >= 0.75;

    if (voyagerHolderRef.current) {
      voyagerHolderRef.current.visible = showVoyager;
      if (showVoyager) {
        stepSpacecraftTransform(voyagerHolderRef.current, voyagerCtrlRef.current, pointer, t, dt);
      }
    }

    if (asteroidBeltRef.current) {
      asteroidBeltRef.current.visible = showAsteroids;
      regolithMat.opacity = beltAlpha;
      const isOpaque = beltAlpha >= 0.995;
      if (isOpaque !== wasBeltOpaqueRef.current) {
        regolithMat.transparent = !isOpaque;
        regolithMat.depthWrite = isOpaque;
        regolithMat.needsUpdate = true;
        wasBeltOpaqueRef.current = isOpaque;
      }

      if (astLight1Ref.current) astLight1Ref.current.intensity = 22 * beltAlpha;
      if (astLight2Ref.current) astLight2Ref.current.intensity = 20 * beltAlpha;
      if (astLight3Ref.current) astLight3Ref.current.intensity = 4.2 * beltAlpha;

      if (showAsteroids) {
        asteroidBeltRef.current.rotation.z += dt * 0.008;
        asteroidRocks.forEach((r) => {
          r.mesh.rotation.x += dt * r.spinX;
          r.mesh.rotation.y += dt * r.spinY;
          r.mesh.rotation.z += dt * r.spinZ;
        });
      }
    }

    if (dawnKeyLightRef.current) dawnKeyLightRef.current.intensity = 22 * dawnLightScale;
    if (dawnFillLightRef.current) dawnFillLightRef.current.intensity = 5.0 * dawnLightScale;

    if (dawnHolderRef.current) {
      dawnHolderRef.current.visible = showDawn;
      if (showDawn) {
        stepSpacecraftTransform(
          dawnHolderRef.current,
          dawnCtrlRef.current,
          pointer,
          t,
          dt,
          DAWN_BASE_ROLL,
          1.4
        );
      }
    }

    if (earthHolderRef.current) {
      earthHolderRef.current.visible = showEarth;
      if (showEarth) {
        earthGlobeGroup.rotation.y = -0.55 + Math.sin(t * 0.08) * 0.035;
      }
    }
    if (earthStarsRef.current) {
      earthStarsRef.current.visible = showEarth;
    }

    if (sunriseLightRef.current) {
      sunriseLightRef.current.visible = p >= 0.78 && showEarth;
      const horizonApproach = THREE.MathUtils.smoothstep(p, 0.875, 0.922);
      const sunX = THREE.MathUtils.lerp(-136.5, -148.0, horizonApproach);
      const sunY = THREE.MathUtils.lerp(11.6, 7.0, horizonApproach);
      const sunZ = THREE.MathUtils.lerp(-1588.8, -1622.0, horizonApproach);

      earthAtmoMat.uniforms.uEarthCenter.value.copy(REALM_ANCHORS.earthOrbit);
      earthAtmoMat.uniforms.uSunWorldPos.value.set(sunX, sunY, sunZ);
      earthAtmoMat.uniforms.uSunrise.value = horizonApproach * 0.95;
      earthCityUniform.value.set(sunX, sunY, sunZ);

      if (earthCloudMat) {
        earthCloudMat.opacity = THREE.MathUtils.lerp(0.20, 0.14, horizonApproach);
      }
      if (earthFillLightRef.current) {
        earthFillLightRef.current.intensity = THREE.MathUtils.lerp(8.5, 2.4, horizonApproach);
      }

      sunriseLightRef.current.position.set(sunX, sunY, sunZ);
      sunriseLightRef.current.intensity = THREE.MathUtils.lerp(2.7, 1.2, horizonApproach);
    }
  });

  return (
    <group name="Solar_System_Realms">
      {/* SECTOR 3: VOYAGER 1 (Locally Scoped Solar Key + Interactive Drag-to-Inspect) */}
      <group position={REALM_ANCHORS.voyager} name="Voyager_1_Sector">
        <pointLight position={[26, 18, 16]} intensity={20} distance={95} decay={0.45} color="#fff7ed" />
        <pointLight position={[-20, -10, 14]} intensity={4.5} distance={85} decay={0.5} color="#93c5fd" />

        <group
          ref={voyagerHolderRef}
          onPointerOver={(e) => {
            e.stopPropagation();
            voyagerCtrlRef.current.isHovered = true;
            if (!voyagerCtrlRef.current.isDragging) document.body.style.cursor = "grab";
          }}
          onPointerOut={() => {
            voyagerCtrlRef.current.isHovered = false;
            if (!voyagerCtrlRef.current.isDragging) document.body.style.cursor = "auto";
          }}
          onPointerDown={beginSpacecraftDrag(voyagerCtrlRef.current)}
        >
          <mesh>
            <sphereGeometry args={[4.8, 16, 16]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>
          <primitive object={voyagerModel} />
        </group>
      </group>

      {/* ASTEROID TRANSIT CORRIDOR (Sunlit Cratered Chondrite Boulders) */}
      <group
        ref={asteroidBeltRef}
        position={REALM_ANCHORS.asteroidCorridorCenter}
        rotation={[0, -0.82, 0]}
        scale={1.0}
        name="Asteroid_Corridor"
      >
        <pointLight ref={astLight1Ref} position={[42, 28, 60]} intensity={0} distance={240} decay={0.35} color="#fff6eb" />
        <pointLight ref={astLight2Ref} position={[40, 26, -40]} intensity={0} distance={240} decay={0.35} color="#fff6eb" />
        <pointLight ref={astLight3Ref} position={[-32, -16, 15]} intensity={0} distance={240} decay={0.4} color="#94a3b8" />
        <primitive object={asteroidsModel} />
      </group>

      {/* SECTOR 4: DAWN SPACECRAFT (Close-Up 22.5u, Upgraded Solar/Metallic PBR, 3D Interactive) */}
      <group position={REALM_ANCHORS.dawn} name="Dawn_Craft_Sector">
        <pointLight ref={dawnKeyLightRef} position={[-10, 22, 32]} intensity={0} distance={95} decay={0.45} color="#fff7ed" />
        <pointLight ref={dawnFillLightRef} position={[-24, -10, -10]} intensity={0} distance={85} decay={0.5} color="#7dd3fc" />

        <group
          ref={dawnHolderRef}
          onPointerOver={(e) => {
            e.stopPropagation();
            dawnCtrlRef.current.isHovered = true;
            if (!dawnCtrlRef.current.isDragging) document.body.style.cursor = "grab";
          }}
          onPointerOut={() => {
            dawnCtrlRef.current.isHovered = false;
            if (!dawnCtrlRef.current.isDragging) document.body.style.cursor = "auto";
          }}
          onPointerDown={beginSpacecraftDrag(dawnCtrlRef.current)}
        >
          <mesh>
            <sphereGeometry args={[4.8, 16, 16]} />
            <meshBasicMaterial transparent opacity={0} depthWrite={false} />
          </mesh>

          <primitive object={dawnModel} />
        </group>
      </group>

      {/* SECTOR 5: EARTH + MOON ORBITAL ARRIVAL -> LOW-EARTH-ORBIT HORIZON DIVE */}
      <group position={REALM_ANCHORS.earthOrbit} name="Earth_Orbit_Sector">
        <group ref={earthStarsRef}>
          <primitive object={earthStarObj} />
        </group>
        <group ref={earthHolderRef} scale={13.5}>
          <primitive object={earthSystem} />
        </group>
        {/* Cool daylight ocean rim & Moon earthshine fill positioned on western sunlit side */}
        <pointLight ref={earthFillLightRef} position={[-48, 12, 34]} intensity={8.5} distance={165} decay={0.45} color="#bfd7ff" />
      </group>

      <directionalLight
        ref={sunriseLightRef}
        color="#fff7eb"
        intensity={2.7}
        position={[-136.5, 11.6, -1588.8]}
      />
    </group>
  );
}

useGLTF.preload("/models/voyager_1.glb");
useGLTF.preload("/models/dawn_craft.glb");
useGLTF.preload("/models/asteroids.glb");
useGLTF.preload("/models/earth_10k.glb");
