"use client";

import * as THREE from "three";

export type PlanetVariant =
  | "venus"
  | "earthlike"
  | "saturn"
  | "neptune"
  | "terrestrial_rust"
  | "ocean_biosphere"
  | "ringed_giant"
  | "storm_giant"
  | "exoplanet";

function hashNoise(x: number, y: number, seed: number): number {
  const s = Math.sin(x * 12.9898 + y * 78.233 + seed * 37.719) * 43758.5453;
  return s - Math.floor(s);
}

function smoothNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hashNoise(ix, iy, seed);
  const b = hashNoise(ix + 1, iy, seed);
  const c = hashNoise(ix, iy + 1, seed);
  const d = hashNoise(ix + 1, iy + 1, seed);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbm(x: number, y: number, seed: number, octaves = 4): number {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * smoothNoise(x * freq, y * freq, seed + i * 19.3);
    freq *= 2.02;
    amp *= 0.5;
  }
  return value;
}

export interface PlanetPBRMaps {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Generates coupled diffuse albedo, elevation bump, and ocean/land roughness maps
 * for realistic terrestrial, ringed gas-giant, and turbulent storm-belt worlds.
 */
export function createPlanetPBRMaps(
  variant: PlanetVariant,
  accentHex = "#38bdf8"
): PlanetPBRMaps {
  const w = 768;
  const h = 384;

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext("2d")!;
  const cImg = cCtx.createImageData(w, h);

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext("2d")!;
  const bImg = bCtx.createImageData(w, h);

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext("2d")!;
  const rImg = rCtx.createImageData(w, h);

  const accent = new THREE.Color(accentHex);
  const work = new THREE.Color();

  // Palette helpers for the 4 distinct detailed worlds + exoplanets
  const cRustDark = new THREE.Color("#3c1b12");
  const cRustMid = new THREE.Color("#a8431b");
  const cRustDust = new THREE.Color("#d97e4a");
  const cIce = new THREE.Color("#eef4fb");

  const cAbyss = new THREE.Color("#061e44");
  const cSeaMid = new THREE.Color("#0b4f7c");
  const cShelf = new THREE.Color("#0e8fb4");
  const cCoast = new THREE.Color("#c9b07e");
  const cForest = new THREE.Color("#1f6b3b");
  const cHighland = new THREE.Color("#5b6b43");
  const cMountain = new THREE.Color("#736b62");

  const cRingedPale = new THREE.Color("#f3e3bd");
  const cRingedGold = new THREE.Color("#d6aa63");
  const cRingedOchre = new THREE.Color("#9e723b");
  const cRingedPolar = new THREE.Color("#556673");

  const cStormIvory = new THREE.Color("#f4e8d4");
  const cStormOchre = new THREE.Color("#c98a50");
  const cStormRust = new THREE.Color("#8b3b1e");
  const cStormSlate = new THREE.Color("#6b635b");
  const cGreatSpot = new THREE.Color("#b44123");

  const normMode =
    variant === "venus" || variant === "terrestrial_rust"
      ? "rust"
      : variant === "earthlike" || variant === "ocean_biosphere"
        ? "ocean"
        : variant === "saturn" || variant === "ringed_giant"
          ? "ringed"
          : variant === "neptune" || variant === "storm_giant"
            ? "storm"
            : "exo";

  for (let py = 0; py < h; py++) {
    const v = py / (h - 1);
    const lat = (v - 0.5) * 2; // -1..1
    const absLat = Math.abs(lat);
    for (let px = 0; px < w; px++) {
      const u = px / (w - 1);
      // Seamless longitudinal wrap around sphere meridian via trig circle sampling
      const angle = u * Math.PI * 2;
      const sx = Math.cos(angle) * 2.2 + 4.0;
      const sz = Math.sin(angle) * 2.2 + 4.0;

      let height = 0.5;
      let rough = 0.78;

      if (normMode === "rust") {
        // Cratered highlands, basaltic maria plains, rift canyons & frost polar caps
        const nBroad = fbm(sx * 1.4, v * 4.2 + sz * 0.4, 17, 4);
        const nDetail = fbm(sx * 4.5, v * 11.0 + sz * 1.3, 53, 3);
        const ridge = 1.0 - Math.abs(fbm(sx * 2.6, v * 6.5 + sz * 0.8, 89, 3) * 2.0 - 1.0);
        const craterWave = Math.sin((nDetail * 14.0 + ridge * 4.5) * Math.PI) * 0.5 + 0.5;

        height = THREE.MathUtils.clamp(nBroad * 0.58 + nDetail * 0.25 + ridge * 0.22 - craterWave * 0.08, 0, 1);

        if (absLat > 0.87 - nDetail * 0.08) {
          work.copy(cRustDust).lerp(cIce, THREE.MathUtils.smoothstep(absLat, 0.82, 0.94));
          rough = 0.65;
        } else if (nBroad < 0.42) {
          work.copy(cRustDark).lerp(cRustMid, nBroad / 0.42);
          rough = 0.88;
        } else {
          work.copy(cRustMid).lerp(cRustDust, THREE.MathUtils.clamp((height - 0.35) * 1.6, 0, 1));
          // Dark canyon rift scar streaks
          if (ridge > 0.78) {
            work.lerp(cRustDark, (ridge - 0.78) * 2.8);
          }
          rough = 0.92;
        }
      } else if (normMode === "ocean") {
        // Detailed bathymetry + continental biomes + snow peaks + ice caps + ocean specular
        const nWarp = fbm(sx * 1.1, v * 3.2 + sz * 0.4, 21, 3);
        const nCont = fbm(sx * 1.55 + nWarp * 0.6, v * 4.6 + sz * 0.65, 42, 4);
        const nRelief = fbm(sx * 5.2, v * 12.0 + sz * 1.4, 71, 3);
        const seaLevel = 0.49;

        if (absLat > 0.88 - nRelief * 0.07) {
          work.copy(cIce);
          height = 0.68;
          rough = 0.42;
        } else if (nCont < seaLevel) {
          const depth = nCont / seaLevel; // 0 abyss .. 1 coastline
          if (depth < 0.65) {
            work.copy(cAbyss).lerp(cSeaMid, depth / 0.65);
          } else {
            work.copy(cSeaMid).lerp(cShelf, THREE.MathUtils.smoothstep(depth, 0.65, 1.0));
          }
          height = 0.32;
          rough = 0.16; // glossy water specular highlight
        } else {
          const elev = THREE.MathUtils.clamp((nCont - seaLevel) / (1 - seaLevel), 0, 1);
          const ridge = elev * 0.65 + nRelief * 0.35;
          height = THREE.MathUtils.clamp(0.45 + ridge * 0.55, 0, 1);
          if (elev < 0.06) {
            work.copy(cCoast);
          } else if (ridge < 0.45) {
            work.copy(cForest).lerp(cHighland, ridge / 0.45);
          } else if (ridge < 0.72) {
            work.copy(cHighland).lerp(cMountain, (ridge - 0.45) / 0.27);
          } else {
            work.copy(cMountain).lerp(cIce, THREE.MathUtils.smoothstep(ridge, 0.72, 0.92));
          }
          rough = 0.84;
        }
      } else if (normMode === "ringed") {
        // Silky golden/cream zonal atmospheric bands & polar dusk collar
        const nSwirl = fbm(sx * 1.8, v * 8.0 + sz * 0.5, 31, 3);
        const zonal = Math.sin((v * 20.0 + nSwirl * 0.65) * Math.PI) * 0.5 + 0.5;
        const fineZone = Math.cos((v * 44.0 + nSwirl * 1.2) * Math.PI) * 0.5 + 0.5;
        const bandT = THREE.MathUtils.clamp(zonal * 0.68 + fineZone * 0.22 + nSwirl * 0.15, 0, 1);

        if (bandT < 0.45) {
          work.copy(cRingedOchre).lerp(cRingedGold, bandT / 0.45);
        } else {
          work.copy(cRingedGold).lerp(cRingedPale, (bandT - 0.45) / 0.55);
        }
        if (absLat > 0.76) {
          work.lerp(cRingedPolar, THREE.MathUtils.smoothstep(absLat, 0.76, 0.96) * 0.75);
        }
        height = 0.48 + bandT * 0.08;
        rough = 0.58;
      } else if (normMode === "storm") {
        // Turbulent Jovian zonal belts, festoon plumes & crimson-ochre Great Storm Oval
        const nJet = fbm(sx * 2.1, v * 10.5 + sz * 0.6, 61, 4);
        const nEddy = fbm(sx * 5.0 + nJet * 1.5, v * 16.0 + sz * 1.2, 95, 3);
        const beltWave = Math.sin((v * 22.0 + nJet * 1.45 + nEddy * 0.45) * Math.PI) * 0.5 + 0.5;

        if (beltWave < 0.28) {
          work.copy(cStormRust).lerp(cStormSlate, beltWave / 0.28);
        } else if (beltWave < 0.62) {
          work.copy(cStormOchre).lerp(cStormIvory, (beltWave - 0.28) / 0.34);
        } else {
          work.copy(cStormIvory).lerp(cStormOchre, (beltWave - 0.62) * 0.55);
        }

        // Anticyclonic Great Storm Oval in southern tropical belt (u=0.34, v=0.63)
        const du = Math.min(Math.abs(u - 0.34), 1.0 - Math.abs(u - 0.34));
        const dv = v - 0.63;
        const ovalR = Math.hypot(du / 0.085, dv / 0.058);
        if (ovalR < 1.25) {
          const swirlRing = Math.sin(ovalR * 9.0 + Math.atan2(dv, du) * 2.0) * 0.5 + 0.5;
          const spotMask = 1.0 - THREE.MathUtils.smoothstep(ovalR, 0.52, 1.18);
          const rimCol = cStormIvory.clone().lerp(cGreatSpot, 0.45 + swirlRing * 0.4);
          work.lerp(spotMask > 0.55 ? cGreatSpot : rimCol, spotMask * 0.92);
        }

        height = 0.45 + beltWave * 0.14;
        rough = 0.62;
      } else {
        // Dynamic outer exoplanet palette tuned to admin accent
        const n1 = fbm(sx * 2.2, v * 5.5 + sz * 0.8, 37, 4);
        work
          .copy(accent)
          .multiplyScalar(0.28)
          .lerp(accent, n1)
          .lerp(new THREE.Color("#f8fafc"), Math.max(0, n1 - 0.62));
        height = n1;
        rough = 0.68;
      }

      const idx = (py * w + px) * 4;
      cImg.data[idx] = Math.round(work.r * 255);
      cImg.data[idx + 1] = Math.round(work.g * 255);
      cImg.data[idx + 2] = Math.round(work.b * 255);
      cImg.data[idx + 3] = 255;

      const bVal = Math.round(THREE.MathUtils.clamp(height, 0, 1) * 255);
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;

      const rVal = Math.round(THREE.MathUtils.clamp(rough, 0, 1) * 255);
      rImg.data[idx] = rVal;
      rImg.data[idx + 1] = rVal;
      rImg.data[idx + 2] = rVal;
      rImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.ClampToEdgeWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.ClampToEdgeWrapping;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.ClampToEdgeWrapping;
  roughnessMap.needsUpdate = true;

  return { map, bumpMap, roughnessMap };
}

export function createPlanetSurfaceTexture(
  variant: PlanetVariant,
  accentHex = "#38bdf8"
): THREE.CanvasTexture {
  return createPlanetPBRMaps(variant, accentHex).map;
}

/** Living animated solar photosphere shader with plasma convection granulation, sunspots & limb darkening. */
export function createSolarPhotosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec3 vObjPos;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      void main() {
        vObjPos = normalize(position);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec3 vObjPos;
      varying vec3 vNormalView;
      varying vec3 vViewPos;

      vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
      vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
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
        i = mod289(i);
        vec4 p = permute(permute(permute(
          i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
        float n_ = 0.142857142857;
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

      void main() {
        vec3 p = vObjPos * 3.6;
        float t = uTime * 0.055;
        float n1 = snoise(p + vec3(t, -t * 0.6, t * 0.4));
        float n2 = snoise(p * 2.35 + vec3(n1 * 0.85 - t * 1.1));
        float n3 = snoise(p * 6.4 + vec3(t * 1.3, n2 * 0.6, -t * 0.8));

        float plasma = clamp(0.5 + 0.5 * (n1 * 0.52 + n2 * 0.33 + n3 * 0.15), 0.0, 1.0);
        // Granulation cells + active sunspots + faculae arcs
        float spotMask = smoothstep(0.20, 0.34, plasma);
        float flareFilaments = smoothstep(0.76, 0.96, plasma);

        vec3 sunspotCol = vec3(0.42, 0.11, 0.02);
        vec3 magmaCol = vec3(0.95, 0.38, 0.05);
        vec3 goldPlasma = vec3(1.18, 0.82, 0.22);
        vec3 hotFaculae = vec3(1.48, 1.34, 0.95);

        vec3 col = mix(sunspotCol, magmaCol, spotMask);
        col = mix(col, goldPlasma, smoothstep(0.36, 0.78, plasma));
        col = mix(col, hotFaculae, flareFilaments);

        float mu = clamp(dot(normalize(vNormalView), normalize(vViewPos)), 0.0, 1.0);
        float limb = pow(mu, 0.58);
        vec3 limbDark = col * vec3(0.78, 0.26, 0.05);
        vec3 finalCol = mix(limbDark, col, limb);
        finalCol += pow(1.0 - mu, 3.2) * vec3(1.05, 0.34, 0.04);

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

export function createCloudLayerTexture(seed = 9, tintHex = "#ffffff"): THREE.CanvasTexture {
  const w = 768;
  const h = 384;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const data = img.data;
  const tint = new THREE.Color(tintHex);

  for (let py = 0; py < h; py++) {
    const v = py / (h - 1);
    for (let px = 0; px < w; px++) {
      const u = px / (w - 1);
      const a = u * Math.PI * 2;
      const sx = Math.cos(a) * 2.4 + 4.0;
      const sz = Math.sin(a) * 2.4 + 4.0;
      const swirl = fbm(sx * 1.4, v * 4.0 + sz * 0.5, seed + 17, 3);
      const n = fbm(sx * 3.1 + swirl * 1.2, v * 8.5 + sz * 0.9, seed, 4);
      const alpha = THREE.MathUtils.smoothstep(n, 0.48, 0.80) * 0.82;
      const idx = (py * w + px) * 4;
      data[idx] = Math.round(tint.r * 255);
      data[idx + 1] = Math.round(tint.g * 255);
      data[idx + 2] = Math.round(tint.b * 255);
      data[idx + 3] = Math.round(alpha * 255);
    }
  }

  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSaturnRingTexture(accentHex = "#f5d08a"): THREE.CanvasTexture {
  const w = 1024;
  const h = 32;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const warmCream = new THREE.Color("#f5e6c8").lerp(new THREE.Color(accentHex), 0.08);
  const dustyOchre = new THREE.Color("#b8956a");

  for (let x = 0; x < w; x++) {
    const r = x / (w - 1);
    // Inner faint C-ring, dense B-ring, sharp Cassini Gap, outer A-ring + Encke Gap
    const innerRamp = THREE.MathUtils.smoothstep(r, 0.02, 0.16);
    const outerRamp = 1.0 - THREE.MathUtils.smoothstep(r, 0.88, 1.0);
    const cRing = r < 0.28 ? 0.28 : 1.0;
    const cassini = r > 0.61 && r < 0.685 ? 0.05 : 1.0;
    const encke = r > 0.845 && r < 0.862 ? 0.18 : 1.0;
    const fineBand = 0.68 + 0.32 * (Math.sin(r * 190) * 0.5 + Math.cos(r * 73) * 0.5);
    const alpha = THREE.MathUtils.clamp(innerRamp * outerRamp * cRing * cassini * encke * fineBand * 0.92, 0, 1);

    const col = warmCream.clone().lerp(dustyOchre, 0.35 + 0.35 * Math.sin(r * 52));
    ctx.fillStyle = `rgba(${Math.round(col.r * 255)}, ${Math.round(col.g * 255)}, ${Math.round(
      col.b * 255
    )}, ${alpha.toFixed(3)})`;
    ctx.fillRect(x, 0, 1, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createRadialGlowTexture(innerHex: string, midHex: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerHex);
  grad.addColorStop(0.32, midHex);
  grad.addColorStop(0.68, "rgba(255, 190, 90, 0.12)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFresnelAtmosphereMaterial(
  colorHex = "#38bdf8",
  intensity = 1.15,
  power = 3.2
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uIntensity: { value: intensity },
      uPower: { value: power },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPosition = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uIntensity;
      uniform float uPower;
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      void main() {
        vec3 viewDir = normalize(vViewPosition);
        // BackSide normal points inward relative to camera view ray, so rim intensity rises near silhouette
        float rim = clamp(1.0 - abs(dot(vNormal, viewDir)), 0.0, 1.0);
        float glow = pow(rim, uPower) * uIntensity;
        gl_FragColor = vec4(uColor * glow, clamp(glow, 0.0, 0.92));
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

export function createGraniteStoneTexture(
  variant: "boulder" | "cliff" = "boulder"
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d")!;
  const cImg = cCtx.createImageData(size, size);

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;
  const bImg = bCtx.createImageData(size, size);

  const baseDark = new THREE.Color(variant === "boulder" ? "#1e242d" : "#181d25");
  const baseMid = new THREE.Color(variant === "boulder" ? "#353e4b" : "#27303b");
  const mineralWarm = new THREE.Color(variant === "boulder" ? "#474a44" : "#2d3534");

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const nCoarse = fbm(u * 5, v * 5, 17, 4);
      const nFine = fbm(u * 22, v * 22, 63, 3);
      const strata = Math.sin((v * 14 + nCoarse * 2.2) * Math.PI) * 0.5 + 0.5;
      const grain = THREE.MathUtils.clamp(nCoarse * 0.55 + strata * 0.25 + nFine * 0.3, 0, 1);

      const col = baseDark.clone().lerp(baseMid, grain);
      if (nFine > 0.62) {
        col.lerp(mineralWarm, (nFine - 0.62) * 1.4);
      }

      const idx = (py * size + px) * 4;
      cImg.data[idx] = Math.round(col.r * 255);
      cImg.data[idx + 1] = Math.round(col.g * 255);
      cImg.data[idx + 2] = Math.round(col.b * 255);
      cImg.data[idx + 3] = 255;

      const bVal = Math.round(THREE.MathUtils.clamp(grain * 0.65 + nFine * 0.35, 0, 1) * 255);
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 2);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 2);
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

export function createTelescopeStarSystemViewTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Clip strictly to crisp circular telescope optical field
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.clip();

  // Deep crisp astronomical obsidian night sky (high contrast, zero haze)
  const skyGrad = ctx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.5);
  skyGrad.addColorStop(0, "#050c1b");
  skyGrad.addColorStop(0.58, "#02050e");
  skyGrad.addColorStop(1, "#010206");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, size, size);

  // Delicate cosmic Milky Way dust ribbon (subtle contrast, zero milky glare)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.42);
  const nebGrad = ctx.createRadialGradient(0, 0, 18, 0, 0, size * 0.42);
  nebGrad.addColorStop(0, "rgba(251, 191, 36, 0.09)");
  nebGrad.addColorStop(0.38, "rgba(56, 189, 248, 0.05)");
  nebGrad.addColorStop(0.8, "rgba(99, 102, 241, 0.02)");
  nebGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.scale(1.35, 0.55);
  ctx.fillStyle = nebGrad;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Natural crisp pinpoint starfield (mimics real astrophotography inside telescope lens)
  for (let i = 0; i < 420; i++) {
    const a = hashNoise(i, 1.7, 91) * Math.PI * 2;
    const rad = Math.sqrt(hashNoise(i, 4.3, 19)) * (size * 0.48);
    const sx = cx + Math.cos(a) * rad;
    const sy = cy + Math.sin(a) * rad;
    const mag = hashNoise(i, 8.1, 37);
    const r = mag > 0.96 ? 2.4 : mag > 0.85 ? 1.5 : 0.85;
    const tint =
      mag > 0.92
        ? "rgba(186, 230, 253, 0.95)"
        : mag > 0.86
          ? "rgba(254, 240, 199, 0.9)"
          : "rgba(241, 245, 249, 0.72)";

    if (mag > 0.95) {
      const sGlow = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 4.5);
      sGlow.addColorStop(0, "rgba(224, 242, 254, 0.85)");
      sGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = sGlow;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Elliptical faint orbit guides centered on distant Star Core
  const starX = cx + 24;
  const starY = cy - 18;
  ctx.save();
  ctx.translate(starX, starY);
  ctx.rotate(-0.24);
  [95, 162, 235, 318].forEach((rx) => {
    ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, rx * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();

  // Central Star Core + natural warm coronal halo
  const starCorona = ctx.createRadialGradient(starX, starY, 3, starX, starY, 82);
  starCorona.addColorStop(0, "#ffffff");
  starCorona.addColorStop(0.18, "rgba(254, 240, 138, 0.95)");
  starCorona.addColorStop(0.45, "rgba(245, 158, 11, 0.34)");
  starCorona.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = starCorona;
  ctx.beginPath();
  ctx.arc(starX, starY, 82, 0, Math.PI * 2);
  ctx.fill();

  // Miniature crisp visible planets along elliptical orbits (matching the 4 Star System worlds)
  const planets = [
    { x: starX - 78, y: starY + 26, r: 9, c1: "#fde68a", c2: "#b45309", ring: false },
    { x: starX + 132, y: starY - 46, r: 10, c1: "#7dd3fc", c2: "#0369a1", ring: false },
    { x: starX - 185, y: starY - 64, r: 14, c1: "#fef3c7", c2: "#a16207", ring: true },
    { x: starX + 215, y: starY + 94, r: 11, c1: "#93c5fd", c2: "#1d4ed8", ring: false },
  ];

  planets.forEach((pl) => {
    const pGrad = ctx.createRadialGradient(pl.x - pl.r * 0.3, pl.y - pl.r * 0.3, 1, pl.x, pl.y, pl.r);
    pGrad.addColorStop(0, pl.c1);
    pGrad.addColorStop(1, pl.c2);
    ctx.fillStyle = pGrad;
    ctx.beginPath();
    ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
    ctx.fill();

    if (pl.ring) {
      ctx.save();
      ctx.translate(pl.x, pl.y);
      ctx.rotate(-0.35);
      ctx.strokeStyle = "rgba(253, 230, 138, 0.72)";
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, pl.r * 2.1, pl.r * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  });

  // Natural optical telescope field-stop vignette around circular edge
  const vig = ctx.createRadialGradient(cx, cy, size * 0.34, cx, cy, size * 0.49);
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(0.75, "rgba(2, 4, 10, 0.42)");
  vig.addColorStop(1, "rgba(1, 2, 6, 0.98)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Generates a crisp astrophotography pinpoint star diffraction flare + faint optical halo sprite texture. */
export function createStarFlareTexture(tintHex = "#dbeafe"): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;
  const tint = new THREE.Color(tintHex);
  const rgb = `${Math.round(tint.r * 255)}, ${Math.round(tint.g * 255)}, ${Math.round(tint.b * 255)}`;

  // Tight white-hot stellar center + soft understated optical corona (no candy glow balls)
  const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, size * 0.44);
  halo.addColorStop(0, "rgba(255, 255, 255, 1)");
  halo.addColorStop(0.035, "rgba(255, 255, 255, 0.96)");
  halo.addColorStop(0.09, `rgba(${rgb}, 0.55)`);
  halo.addColorStop(0.22, `rgba(${rgb}, 0.12)`);
  halo.addColorStop(0.45, `rgba(${rgb}, 0.025)`);
  halo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Needle-sharp primary horizontal & vertical telescope diffraction spikes
  ctx.save();
  ctx.translate(cx, cy);
  for (const angle of [0, Math.PI / 2]) {
    ctx.save();
    ctx.rotate(angle);
    const spike = ctx.createLinearGradient(-size * 0.48, 0, size * 0.48, 0);
    spike.addColorStop(0, "rgba(255,255,255,0)");
    spike.addColorStop(0.32, `rgba(${rgb}, 0.08)`);
    spike.addColorStop(0.47, `rgba(${rgb}, 0.55)`);
    spike.addColorStop(0.5, "rgba(255,255,255,0.98)");
    spike.addColorStop(0.53, `rgba(${rgb}, 0.55)`);
    spike.addColorStop(0.68, `rgba(${rgb}, 0.08)`);
    spike.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = spike;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.48, 1.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Faint 45-deg secondary optical diffraction cross
  for (const angle of [Math.PI / 4, (Math.PI * 3) / 4]) {
    ctx.save();
    ctx.rotate(angle);
    const secSpike = ctx.createLinearGradient(-size * 0.22, 0, size * 0.22, 0);
    secSpike.addColorStop(0, "rgba(255,255,255,0)");
    secSpike.addColorStop(0.5, `rgba(${rgb}, 0.34)`);
    secSpike.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = secSpike;
    ctx.beginPath();
    ctx.ellipse(0, 0, size * 0.22, 1.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Generates an engraved circular astronomical surveyor reticle (degree ticks + N/E/S/W hairlines). */
export function createSurveyorReticleTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Extended ultra-fine orthogonal crosshairs leaving central star clear
  ctx.strokeStyle = "rgba(186, 230, 253, 0.28)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx, 12);
  ctx.lineTo(cx, cy - 36);
  ctx.moveTo(cx, cy + 36);
  ctx.lineTo(cx, size - 12);
  ctx.moveTo(12, cy);
  ctx.lineTo(cx - 36, cy);
  ctx.moveTo(cx + 36, cy);
  ctx.lineTo(size - 12, cy);
  ctx.stroke();

  // Concentric calibrated surveyor rings
  ctx.strokeStyle = "rgba(203, 229, 255, 0.55)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "rgba(148, 163, 184, 0.36)";
  ctx.lineWidth = 1.0;
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.27, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = "rgba(186, 230, 253, 0.26)";
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.14, 0, Math.PI * 2);
  ctx.stroke();

  // Fine radial degree ticks along outer reticle ring
  const ringR = size * 0.34;
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 45 === 0;
    const isMid = deg % 15 === 0;
    const len = isMajor ? 14 : isMid ? 9 : 4.5;
    ctx.strokeStyle = isMajor
      ? "rgba(224, 242, 254, 0.88)"
      : isMid
        ? "rgba(186, 230, 253, 0.55)"
        : "rgba(148, 163, 184, 0.35)";
    ctx.lineWidth = isMajor ? 1.6 : 1.0;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * (ringR - len), cy + Math.sin(rad) * (ringR - len));
    ctx.lineTo(cx + Math.cos(rad) * (ringR + 1), cy + Math.sin(rad) * (ringR + 1));
    ctx.stroke();
  }

  // Cardinal compass markers (N / E / S / W)
  ctx.fillStyle = "rgba(224, 242, 254, 0.85)";
  ctx.font = "600 13px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("N", cx, cy - ringR - 14);
  ctx.fillText("S", cx, cy + ringR + 14);
  ctx.fillText("E", cx + ringR + 14, cy);
  ctx.fillText("W", cx - ringR - 14, cy);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}


/** Generates cratered silicate chondrite asteroid regolith albedo & depth bump maps. */
export function createAsteroidRegolithTexture(): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext("2d")!;
  const cImg = cCtx.createImageData(size, size);

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext("2d")!;
  const bImg = bCtx.createImageData(size, size);

  const craters = Array.from({ length: 42 }, (_, i) => ({
    u: hashNoise(i, 3.1, 17),
    v: hashNoise(i, 7.9, 53),
    r: 0.022 + Math.pow(hashNoise(i, 1.4, 89), 2.2) * 0.085,
  }));

  const darkStone = new THREE.Color("#4f4944");
  const midStone = new THREE.Color("#8d847c");
  const dustHighlight = new THREE.Color("#c0b6aa");

  for (let py = 0; py < size; py++) {
    const v = py / size;
    for (let px = 0; px < size; px++) {
      const u = px / size;
      const nCoarse = fbm(u * 4.5, v * 4.5, 29, 4);
      const nFine = fbm(u * 20, v * 20, 71, 4);
      const crack = 1 - Math.abs(fbm(u * 9 + nCoarse, v * 9, 43, 3) * 2 - 1);

      let elev = THREE.MathUtils.clamp(nCoarse * 0.55 + nFine * 0.3 + crack * 0.15, 0, 1);
      let craterShade = 0;

      for (const cr of craters) {
        let du = Math.abs(u - cr.u);
        let dv = Math.abs(v - cr.v);
        if (du > 0.5) du = 1 - du;
        if (dv > 0.5) dv = 1 - dv;
        const dist = Math.hypot(du, dv) / cr.r;
        if (dist < 1.35) {
          if (dist < 0.78) {
            const bowl = 1 - (dist / 0.78) ** 2;
            elev = THREE.MathUtils.clamp(elev - bowl * 0.42, 0, 1);
            craterShade -= bowl * 0.24;
          } else {
            const rim = Math.exp(-(((dist - 0.96) / 0.18) ** 2));
            elev = THREE.MathUtils.clamp(elev + rim * 0.28, 0, 1);
            craterShade += rim * 0.2;
          }
        }
      }

      const shade = THREE.MathUtils.clamp(elev + craterShade, 0, 1);
      const col = darkStone.clone().lerp(midStone, Math.min(shade * 1.15, 1));
      if (shade > 0.62) {
        col.lerp(dustHighlight, (shade - 0.62) * 1.8);
      }

      const idx = (py * size + px) * 4;
      cImg.data[idx] = Math.round(col.r * 255);
      cImg.data[idx + 1] = Math.round(col.g * 255);
      cImg.data[idx + 2] = Math.round(col.b * 255);
      cImg.data[idx + 3] = 255;

      const bVal = Math.round(elev * 255);
      bImg.data[idx] = bVal;
      bImg.data[idx + 1] = bVal;
      bImg.data[idx + 2] = bVal;
      bImg.data[idx + 3] = 255;
    }
  }

  cCtx.putImageData(cImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.needsUpdate = true;

  return { map, bumpMap };
}

/** Dual-band LEO atmospheric Rayleigh scatter + 557.7nm green-teal airglow horizon rim shader. */
export function createEarthOrbitAtmosphereMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunWorldPos: { value: new THREE.Vector3(-72, -16, -1696) },
      uEarthCenter: { value: new THREE.Vector3(-70, -24, -1640) },
      uSunrise: { value: 0.0 },
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying vec3 vWorldPos;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vViewPosition = -mvPosition.xyz;
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunWorldPos;
      uniform vec3 uEarthCenter;
      uniform float uSunrise;

      varying vec3 vNormal;
      varying vec3 vViewPosition;
      varying vec3 vWorldPos;

      void main() {
        vec3 viewDir = normalize(vViewPosition);
        // BackSide normal faces inward; rim approaches 1.0 grazing Earth's outer edge
        float rim = clamp(1.0 - abs(dot(vNormal, viewDir)), 0.0, 1.0);

        float sunFacing = smoothstep(
          -0.45,
          0.78,
          dot(normalize(vWorldPos - uEarthCenter), normalize(uSunWorldPos - uEarthCenter))
        );

        // Sharp cobalt-blue horizon ribbon hugging Earth edge (rim ~0.81) + thin sage airglow (rim ~0.895)
        float outerFeather = 1.0 - smoothstep(0.90, 0.965, rim);
        float horizonGlow = max(sunFacing, uSunrise * 0.95);
        float blueCrest = exp(-pow((rim - 0.81) / 0.065, 2.0)) * outerFeather * (0.48 + horizonGlow * 0.92);
        float airglowMask = exp(-pow((rim - 0.895) / 0.032, 2.0)) * outerFeather;

        vec3 rayleighBlue = mix(vec3(0.15, 0.50, 0.98), vec3(0.42, 0.80, 1.0), horizonGlow * 0.8);
        vec3 airglowTeal = vec3(0.42, 0.72, 0.40);

        vec3 col = rayleighBlue * blueCrest + airglowTeal * airglowMask * (0.20 + uSunrise * 0.36);
        float alpha = clamp(blueCrest * 0.92 + airglowMask * (0.24 + uSunrise * 0.28), 0.0, 0.95);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    depthWrite: false,
  });
}
