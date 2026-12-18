"use client";

import { useEffect, useMemo } from "react";
import * as THREE from "three";

// Aligned directly with the camera's sightline into Skill Constellation (242,44,-452) -> (285,44,-500)
const GAL_CORE_DIR = new THREE.Vector3(0.664, 0.0, -0.747).normalize();
const GAL_POLE_DIR = new THREE.Vector3(-0.345, 0.888, -0.307).normalize();
const GAL_EAST_DIR = new THREE.Vector3().crossVectors(GAL_POLE_DIR, GAL_CORE_DIR).normalize();

function createRoundStarDotTexture(): THREE.CanvasTexture {
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.28, "rgba(235,245,255,0.85)");
  g.addColorStop(0.65, "rgba(186,230,253,0.18)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function MilkyWaySkyDome() {
  const starDotTex = useMemo(() => createRoundStarDotTexture(), []);

  const skyMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uGalCore: { value: GAL_CORE_DIR },
        uGalPole: { value: GAL_POLE_DIR },
        uGalEast: { value: GAL_EAST_DIR },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uGalCore;
        uniform vec3 uGalPole;
        uniform vec3 uGalEast;
        varying vec3 vDir;

        vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
        vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

        float snoise(vec3 v) {
          const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
          const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
          vec3 i = floor(v + dot(v, C.yyy));
          vec3 x0 = v - i + dot(i, C.xxx);
          vec3 g = step(x0.yzx, x0.xyz);
          vec3 l = 1.0 - g;
          vec3 i1 = min(g.xyz, l.zxy);
          vec3 i2 = max(g.xyz, l.zxy);
          vec3 x1 = x0 - i1 + C.xxx;
          vec3 x2 = x0 - i2 + C.yyy;
          vec3 x3 = x0 - D.yyy;
          i = mod(i, 289.0);
          vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
          float n_ = 1.0 / 7.0;
          vec3 ns = n_ * D.wyz - D.xzx;
          vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
          vec4 x_ = floor(j * ns.z);
          vec4 y_ = floor(j - 7.0 * x_);
          vec4 x = x_ * ns.x + ns.yyyy;
          vec4 y = y_ * ns.x + ns.yyyy;
          vec4 h = 1.0 - abs(x) - abs(y);
          vec4 b0 = vec4(x.xy, y.xy);
          vec4 b1 = vec4(x.zw, y.zw);
          vec4 s0 = floor(b0) * 2.0 + 1.0;
          vec4 s1 = floor(b1) * 2.0 + 1.0;
          vec4 sh = -step(h, vec4(0.0));
          vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
          vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
          vec3 p0 = vec3(a0.xy, h.x);
          vec3 p1 = vec3(a0.zw, h.y);
          vec3 p2 = vec3(a1.xy, h.z);
          vec3 p3 = vec3(a1.zw, h.w);
          vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
          p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
          vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
          m = m * m;
          return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
        }

        // Smooth billowing galactic starlight clouds (zero rocky/cracked ridge artifacts)
        float softFbm5(vec3 p) {
          float sum = 0.0;
          float amp = 0.5;
          for (int i = 0; i < 5; i++) {
            sum += amp * (0.5 + 0.5 * snoise(p));
            p *= 2.06;
            amp *= 0.5;
          }
          return sum;
        }

        void main() {
          vec3 d = normalize(vDir);

          float warp = snoise(d * 3.8 + vec3(1.1, 2.5, 0.7)) * 0.028;
          float lat = dot(d, uGalPole) + warp;
          float lon = dot(d, uGalEast);
          float coreAlign = dot(d, uGalCore);

          // Oval Galactic Core Bulge (swells gently around the core rather than uniform flat bar)
          float bulgeSpread = exp(-pow(max((lon - 0.12) / 0.42, -3.0), 2.0));
          float coreBulgeMask = clamp(coreAlign, 0.0, 1.0) * bulgeSpread;
          float bandWidth = mix(0.055, 0.115, coreBulgeMask);

          float coreSpine = exp(-pow(max(abs(lat) / bandWidth, 0.0001), 1.65));
          float outerHalo = exp(-pow(max(abs(lat) / (bandWidth * 2.35), 0.0001), 1.45));

          // Domain-warped soft gaseous Milky Way clouds & feathered Great Rift absorption
          vec3 cloudCoord = d * 6.5;
          float wNoise = softFbm5(cloudCoord + vec3(2.2, 4.1, 1.5));
          float fineMist = softFbm5(d * 14.0 + vec3(wNoise * 0.9));

          // Smooth feathered Great Rift dark dust veil down the center spine
          float riftFbm = softFbm5(d * vec3(7.0, 14.0, 7.0) + vec3(wNoise * 0.7, 3.3, 5.1));
          float darkRift = smoothstep(0.46, 0.74, riftFbm) * exp(-pow(max(abs(lat) / 0.036, 0.0001), 1.6));

          float beltPresence = smoothstep(-0.25, 0.85, coreAlign);

          // Authentic deep-sky Milky Way color gradient (sapphire-slate outer arms -> silvery starlight -> champagne bulge)
          vec3 sapphireOuterArm = vec3(0.011, 0.021, 0.050) * outerHalo * (0.45 + wNoise * 0.65);
          vec3 silveryStarCloud = vec3(0.028, 0.037, 0.058) * coreSpine * (0.35 + fineMist * 0.85);
          vec3 warmGalacticBulge = vec3(0.072, 0.056, 0.042) * coreSpine * coreBulgeMask * (0.45 + fineMist * 0.75);
          vec3 subtleNebulaRose = vec3(0.022, 0.009, 0.024) * coreSpine * smoothstep(0.56, 0.76, fineMist) * coreBulgeMask;

          vec3 col = (sapphireOuterArm + silveryStarCloud + warmGalacticBulge + subtleNebulaRose) * mix(0.28, 1.0, beltPresence);
          col *= (1.0 - darkRift * 0.72);

          gl_FragColor = vec4(col, 1.0);
        }
      `,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
  }, []);

  // Generate 8,500 shimmering circular astrophotography micro-stars woven tightly into the Milky Way
  const { starGeo, starMat } = useMemo(() => {
    const count = 8500;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);

    let seed = 88419;
    const rand = () => {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const temp = new THREE.Vector3();
    const cBlue = new THREE.Color("#bfdbfe");
    const cWhite = new THREE.Color("#f8fafc");
    const cGold = new THREE.Color("#fde68a");

    for (let i = 0; i < count; i++) {
      // Cluster denser around galactic bulge & spine
      const inBulge = rand() < 0.58;
      const lon = inBulge
        ? (rand() + rand() - 1.0) * 0.95 + 0.12
        : (rand() - 0.5) * Math.PI * 2;
      const spread = inBulge ? 0.105 : 0.14;
      const latGauss = (rand() + rand() + rand() - 1.5) * spread;

      temp
        .copy(GAL_CORE_DIR)
        .multiplyScalar(Math.cos(lon) * Math.cos(latGauss))
        .addScaledVector(GAL_EAST_DIR, Math.sin(lon) * Math.cos(latGauss))
        .addScaledVector(GAL_POLE_DIR, Math.sin(latGauss))
        .normalize()
        .multiplyScalar(2740);

      positions[i * 3] = temp.x;
      positions[i * 3 + 1] = temp.y;
      positions[i * 3 + 2] = temp.z;

      const tintPick = rand();
      const col = tintPick < 0.36 ? cBlue : tintPick < 0.78 ? cWhite : cGold;
      const brightness = 0.16 + Math.pow(rand(), 2.8) * 0.84;

      colors[i * 3] = col.r * brightness;
      colors[i * 3 + 1] = col.g * brightness;
      colors[i * 3 + 2] = col.b * brightness;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 6.2,
      map: starDotTex,
      sizeAttenuation: true,
      vertexColors: true,
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    return { starGeo: geo, starMat: mat };
  }, [starDotTex]);

  useEffect(() => {
    return () => {
      starDotTex.dispose();
      skyMaterial.dispose();
      starGeo.dispose();
      starMat.dispose();
    };
  }, [starDotTex, skyMaterial, starGeo, starMat]);

  return (
    <group position={[0, 0, -750]} name="Milky_Way_Continuous_SkyDome">
      <mesh material={skyMaterial} renderOrder={-10}>
        <sphereGeometry args={[2800, 64, 48]} />
      </mesh>
      <points geometry={starGeo} material={starMat} renderOrder={-9} />
    </group>
  );
}
