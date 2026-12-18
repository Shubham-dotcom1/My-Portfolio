"use client";

import * as THREE from "three";

export type RealisticPlanetKind =
  | "terrestrial_rust"
  | "ocean_biosphere"
  | "ringed_giant"
  | "storm_giant";

const GLSL_NOISE_3D = /* glsl */ `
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

float fbm3(vec3 p) {
  float val = 0.0;
  float amp = 0.5;
  for (int i = 0; i < 4; i++) {
    val += amp * snoise(p);
    p *= 2.04;
    amp *= 0.5;
  }
  return val;
}
`;

/** Animated solar photosphere with plasma granulation cells, sunspot pores, faculae & limb darkening. */
export function createDetailedSolarMaterial(): THREE.ShaderMaterial {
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
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vObjPos;
      varying vec3 vNormalView;
      varying vec3 vViewPos;
      ${GLSL_NOISE_3D}

      void main() {
        vec3 p = vObjPos * 3.8;
        float t = uTime * 0.05;
        float n1 = snoise(p + vec3(t, -t * 0.5, t * 0.35));
        float n2 = snoise(p * 2.5 + vec3(n1 * 0.9 - t * 1.1));
        float fineCells = abs(snoise(p * 7.2 + vec3(t * 1.4, n2 * 0.5, -t * 0.9)));

        float plasma = clamp(0.5 + 0.5 * (n1 * 0.55 + n2 * 0.33 + (fineCells - 0.35) * 0.25), 0.0, 1.0);
        float sunspot = smoothstep(0.18, 0.36, plasma);
        float flareArc = smoothstep(0.75, 0.96, plasma);

        vec3 umbra = vec3(0.36, 0.08, 0.01);
        vec3 magma = vec3(0.92, 0.34, 0.04);
        vec3 goldCell = vec3(1.16, 0.80, 0.18);
        vec3 hotFlare = vec3(1.48, 1.32, 0.88);

        vec3 col = mix(umbra, magma, sunspot);
        col = mix(col, goldCell, smoothstep(0.36, 0.78, plasma));
        col = mix(col, hotFlare, flareArc);

        float mu = clamp(dot(normalize(vNormalView), normalize(vViewPos)), 0.0, 1.0);
        float limb = pow(mu, 0.56);
        vec3 limbDarkCol = col * vec3(0.76, 0.24, 0.04);
        vec3 finalCol = mix(limbDarkCol, col, limb);
        finalCol += pow(1.0 - mu, 3.0) * vec3(1.02, 0.32, 0.04);

        gl_FragColor = vec4(finalCol, 1.0);
      }
    `,
  });
}

const PLANET_KIND_INDEX: Record<RealisticPlanetKind, number> = {
  terrestrial_rust: 0,
  ocean_biosphere: 1,
  ringed_giant: 2,
  storm_giant: 3,
};

/**
 * 3D seamless object-space planetary shader producing photorealistic terrain bump,
 * bathymetry, ocean specular glints, atmospheric Fresnel scatter, zonal storm jets & storm ovals.
 */
export function createDetailedPlanetMaterial(
  kind: RealisticPlanetKind,
  sunWorldPos: THREE.Vector3,
  opacity = 1.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uKind: { value: PLANET_KIND_INDEX[kind] },
      uSunWorldPos: { value: sunWorldPos.clone() },
      uOpacity: { value: opacity },
      uHoverBoost: { value: 0.0 },
    },
    transparent: opacity < 0.99,
    depthWrite: opacity >= 0.99,
    vertexShader: `
      varying vec3 vObjPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldViewDir;
      varying vec3 vWorldX;
      varying vec3 vWorldY;
      varying vec3 vWorldZ;
      void main() {
        vObjPos = normalize(position);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        vWorldViewDir = cameraPosition - worldPos.xyz;
        vWorldX = normalize((modelMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
        vWorldY = normalize((modelMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
        vWorldZ = normalize((modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uKind;
      uniform vec3 uSunWorldPos;
      uniform float uOpacity;
      uniform float uHoverBoost;

      varying vec3 vObjPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vWorldViewDir;
      varying vec3 vWorldX;
      varying vec3 vWorldY;
      varying vec3 vWorldZ;

      ${GLSL_NOISE_3D}

      // Compute continuous scalar elevation for rock/continent relief bump perturbation
      float sampleElevation(vec3 p, float kind) {
        if (kind < 0.5) {
          float n1 = fbm3(p * 2.3 + vec3(1.4));
          float n2 = fbm3(p * 7.2 + vec3(4.1));
          float canyon = clamp(1.0 - abs(snoise(p * 3.8 + vec3(n1 * 0.8))), 0.0001, 1.0);
          return n1 * 0.55 + n2 * 0.25 + pow(canyon, 3.0) * 0.25;
        }
        if (kind < 1.5) {
          float warp = fbm3(p * 1.4 + vec3(2.3));
          float cont = fbm3(p * 2.1 + vec3(warp * 0.65));
          float relief = fbm3(p * 8.5 + vec3(6.2));
          return cont > 0.02 ? 0.35 + cont * 0.45 + relief * 0.35 : 0.0;
        }
        return 0.0;
      }

      void main() {
        vec3 p = normalize(vObjPos);
        vec3 N = normalize(vWorldNormal);
        vec3 L = normalize(uSunWorldPos - vWorldPos);
        vec3 V = normalize(vWorldViewDir);
        float absLat = abs(p.y);

        vec3 albedo = vec3(0.5);
        float specMask = 0.0;
        float bumpWeight = 0.0;
        vec3 atmoColor = vec3(0.25, 0.65, 0.95);
        float atmoStrength = 0.55;

        if (uKind < 0.5) {
          // 1. Mars-style rocky iron-oxide planet (craters, basalt plains, rift canyons, frost poles)
          float broad = fbm3(p * 2.3 + vec3(1.4));
          float detail = fbm3(p * 7.2 + vec3(4.1));
          float ridge = 1.0 - abs(snoise(p * 3.8 + vec3(broad * 0.8)));
          float craters = abs(snoise(p * 14.5 + vec3(detail * 0.6)));

          vec3 cBasalt = vec3(0.20, 0.08, 0.05);
          vec3 cRust = vec3(0.68, 0.25, 0.10);
          vec3 cOchre = vec3(0.86, 0.49, 0.25);
          vec3 cIce = vec3(0.92, 0.94, 0.97);

          float desertMask = smoothstep(-0.22, 0.28, broad);
          albedo = mix(cBasalt, cRust, desertMask);
          albedo = mix(albedo, cOchre, smoothstep(0.05, 0.55, broad + detail * 0.35));
          // Dark tectonic canyon rift scars
          albedo = mix(albedo, cBasalt * 0.72, smoothstep(0.80, 0.96, ridge) * 0.78);
          // Micro-crater rim dust variation
          albedo *= 0.86 + 0.22 * craters;
          // Frosted polar caps
          float poleMask = smoothstep(0.82, 0.92, absLat - detail * 0.06);
          albedo = mix(albedo, cIce, poleMask);

          bumpWeight = 0.38;
          atmoColor = vec3(0.92, 0.46, 0.22);
          atmoStrength = 0.38;
        } else if (uKind < 1.5) {
          // 2. Earth-style oceanic & biosphere world (continents, deserts, forests, shelves, ocean gloss)
          float warp = fbm3(p * 1.4 + vec3(2.3));
          float cont = fbm3(p * 2.1 + vec3(warp * 0.65));
          float relief = fbm3(p * 8.5 + vec3(6.2));
          float moisture = fbm3(p * 2.9 + vec3(11.7));

          vec3 cAbyss = vec3(0.015, 0.075, 0.22);
          vec3 cOcean = vec3(0.035, 0.24, 0.46);
          vec3 cShelf = vec3(0.05, 0.54, 0.70);
          vec3 cSand = vec3(0.76, 0.67, 0.48);
          vec3 cForest = vec3(0.09, 0.34, 0.16);
          vec3 cSavanna = vec3(0.62, 0.52, 0.28);
          vec3 cRock = vec3(0.42, 0.39, 0.36);
          vec3 cSnow = vec3(0.94, 0.96, 0.99);

          float seaLevel = 0.02;
          if (cont < seaLevel) {
            float depth = clamp((cont + 0.45) / (seaLevel + 0.45), 0.0, 1.0);
            albedo = mix(cAbyss, cOcean, smoothstep(0.15, 0.78, depth));
            albedo = mix(albedo, cShelf, smoothstep(0.84, 1.0, depth));
            specMask = 1.0;
          } else {
            float elev = clamp((cont - seaLevel) * 2.8 + relief * 0.32, 0.0, 1.0);
            float aridZone = smoothstep(-0.15, 0.28, moisture) * (1.0 - smoothstep(0.18, 0.55, absLat));
            vec3 biome = mix(cForest, cSavanna, aridZone);
            albedo = mix(cSand, biome, smoothstep(0.0, 0.09, elev));
            albedo = mix(albedo, cRock, smoothstep(0.55, 0.82, elev));
            albedo = mix(albedo, cSnow, smoothstep(0.78, 0.95, elev));
            bumpWeight = 0.34;
            specMask = 0.06;
          }
          // Arctic & Antarctic ice sheets
          float polarIce = smoothstep(0.80, 0.90, absLat + relief * 0.06);
          albedo = mix(albedo, cSnow, polarIce);
          specMask *= (1.0 - polarIce);

          atmoColor = vec3(0.24, 0.68, 1.0);
          atmoStrength = 0.82;
        } else if (uKind < 2.5) {
          // 3. Saturn-style golden silky banded gas giant + northern polar hex dusk
          float swirl = fbm3(vec3(p.x * 2.2, p.y * 8.5, p.z * 2.2) + vec3(3.1));
          float band1 = sin(p.y * 24.0 + swirl * 1.15) * 0.5 + 0.5;
          float band2 = cos(p.y * 52.0 + swirl * 1.8) * 0.5 + 0.5;
          float jet = clamp(band1 * 0.72 + band2 * 0.28, 0.0, 1.0);

          vec3 cOchre = vec3(0.58, 0.42, 0.22);
          vec3 cGold = vec3(0.84, 0.68, 0.40);
          vec3 cCream = vec3(0.96, 0.90, 0.74);
          vec3 cPolarSlate = vec3(0.32, 0.40, 0.46);

          albedo = mix(cOchre, cGold, smoothstep(0.12, 0.62, jet));
          albedo = mix(albedo, cCream, smoothstep(0.56, 0.95, jet));
          float polarCap = smoothstep(0.72, 0.95, absLat);
          albedo = mix(albedo, cPolarSlate, polarCap * 0.78);

          atmoColor = vec3(0.96, 0.82, 0.48);
          atmoStrength = 0.45;
        } else {
          // 4. Jupiter-style turbulent storm-belt gas giant + Great Crimson Storm Oval
          float jetShear = fbm3(vec3(p.x * 2.6, p.y * 9.5, p.z * 2.6) + vec3(5.4));
          float eddy = fbm3(vec3(p.x * 6.5, p.y * 18.0, p.z * 6.5) + vec3(jetShear * 1.4));
          float beltWave = sin(p.y * 21.0 + jetShear * 1.55 + eddy * 0.55) * 0.5 + 0.5;

          vec3 cRustBelt = vec3(0.56, 0.22, 0.10);
          vec3 cAmberZone = vec3(0.78, 0.52, 0.30);
          vec3 cIvoryCloud = vec3(0.95, 0.90, 0.81);
          vec3 cFestoon = vec3(0.42, 0.46, 0.50);
          vec3 cSpot = vec3(0.74, 0.23, 0.11);

          albedo = mix(cRustBelt, cAmberZone, smoothstep(0.15, 0.52, beltWave));
          albedo = mix(albedo, cIvoryCloud, smoothstep(0.50, 0.86, beltWave));
          // Subtle equatorial blue-grey festoon turbulence
          float eqMask = 1.0 - smoothstep(0.05, 0.26, abs(p.y));
          albedo = mix(albedo, cFestoon, eqMask * smoothstep(0.25, 0.58, eddy) * 0.52);

          // Great Anticyclonic Storm Oval positioned cleanly at southern belt
          vec3 spotCenter = normalize(vec3(0.92, -0.34, 0.19));
          vec3 dSpot = p - spotCenter;
          float ovalDist = length(vec3(dSpot.x * 2.6, dSpot.y * 5.2, dSpot.z * 2.6));
          if (ovalDist < 1.2) {
            float angle = atan(dSpot.y, dSpot.z) + ovalDist * 5.0;
            float swirlRing = 0.5 + 0.5 * sin(angle * 2.0 + ovalDist * 10.0);
            float outerMask = 1.0 - smoothstep(0.65, 1.15, ovalDist);
            float innerCore = 1.0 - smoothstep(0.25, 0.72, ovalDist);
            vec3 ovalCol = mix(cIvoryCloud, mix(cSpot, cAmberZone, swirlRing * 0.45), innerCore);
            albedo = mix(albedo, ovalCol, outerMask * 0.92);
          }

          atmoColor = vec3(0.95, 0.72, 0.45);
          atmoStrength = 0.48;
        }

        // Finite-difference 3D normal perturbation for solid terrain relief bump
        vec3 shadeN = N;
        if (bumpWeight > 0.0) {
          float eps = 0.014;
          float h0 = sampleElevation(p, uKind);
          float hx = sampleElevation(normalize(p + vec3(eps, 0.0, 0.0)), uKind);
          float hy = sampleElevation(normalize(p + vec3(0.0, eps, 0.0)), uKind);
          float hz = sampleElevation(normalize(p + vec3(0.0, 0.0, eps)), uKind);
          vec3 gradObj = vec3(hx - h0, hy - h0, hz - h0) / eps;
          // Project gradient onto sphere tangent plane and transform to world space
          vec3 tangentGrad = gradObj - p * dot(gradObj, p);
          vec3 worldTangentGrad = vWorldX * tangentGrad.x + vWorldY * tangentGrad.y + vWorldZ * tangentGrad.z;
          shadeN = normalize(N - worldTangentGrad * bumpWeight);
        }

        float NdotL = dot(shadeN, L);
        // Wrapped solar illumination + soft cosmic starlight/camera fill so planets stay richly detailed from all angles
        float wrapNdotL = clamp((NdotL + 0.45) / 1.45, 0.0, 1.0);
        float diffuse = smoothstep(0.0, 0.95, wrapNdotL);
        float camFill = clamp(dot(shadeN, V), 0.0, 1.0);
        vec3 litColor = albedo * (0.42 + 0.28 * camFill + 1.05 * diffuse);

        // Specular sunlight sheen on oceanic surface
        if (specMask > 0.01 && NdotL > -0.15) {
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(shadeN, H), 0.0001), 36.0);
          litColor += vec3(1.0, 0.96, 0.88) * spec * specMask * 0.62 * diffuse;
        }

        // Rayleigh & atmospheric sunset terminator limb glow
        float fresnel = pow(clamp(1.0 - max(dot(N, V), 0.0), 0.0001, 1.0), 2.8);
        litColor += atmoColor * fresnel * atmoStrength * (0.35 + 0.65 * diffuse);

        // Subtle interactive hover aura when user points at planet
        if (uHoverBoost > 0.01) {
          litColor += atmoColor * fresnel * uHoverBoost * 0.72;
        }

        gl_FragColor = vec4(litColor, uOpacity);
      }
    `,
  });
}

/** 3D animated cloud swirl layer fading cleanly into planetary night shadow. */
export function createDetailedCloudMaterial(
  sunWorldPos: THREE.Vector3,
  tintHex = "#f8fafc",
  opacity = 0.62
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uSunWorldPos: { value: sunWorldPos.clone() },
      uTint: { value: new THREE.Color(tintHex) },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 vObjPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vObjPos = normalize(position);
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize((modelMatrix * vec4(normal, 0.0)).xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunWorldPos;
      uniform vec3 uTint;
      uniform float uOpacity;
      varying vec3 vObjPos;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      ${GLSL_NOISE_3D}

      void main() {
        vec3 p = normalize(vObjPos);
        float swirl = fbm3(p * 2.1 + vec3(uTime * 0.012, 0.0, -uTime * 0.008));
        float clouds = fbm3(p * 3.6 + vec3(swirl * 1.15));
        float alpha = smoothstep(0.06, 0.42, clouds) * uOpacity;

        vec3 L = normalize(uSunWorldPos - vWorldPos);
        float sunLit = smoothstep(-0.35, 0.75, dot(normalize(vWorldNormal), L));
        vec3 col = uTint * (sunLit * 0.82 + 0.38);
        gl_FragColor = vec4(col, alpha * (sunLit * 0.55 + 0.45));
      }
    `,
  });
}

/**
 * Cassini-grade icy planetary ring shader with concentric ringlets, Cassini/Encke gaps,
 * translucent solar scattering, and true spherical planet shadow cast across the night rings.
 */
export function createDetailedRingMaterial(
  ringTexture: THREE.CanvasTexture,
  sunWorldPos: THREE.Vector3,
  planetWorldPos: THREE.Vector3,
  planetWorldRadius: number,
  opacity = 0.94
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRingTex: { value: ringTexture },
      uSunWorldPos: { value: sunWorldPos.clone() },
      uPlanetWorldPos: { value: planetWorldPos.clone() },
      uPlanetRadius: { value: planetWorldRadius },
      uOpacity: { value: opacity },
    },
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform sampler2D uRingTex;
      uniform vec3 uSunWorldPos;
      uniform vec3 uPlanetWorldPos;
      uniform float uPlanetRadius;
      uniform float uOpacity;

      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec4 ringSample = texture2D(uRingTex, vUv);
        vec3 sunDir = normalize(uSunWorldPos - uPlanetWorldPos);
        vec3 rel = vWorldPos - uPlanetWorldPos;

        // Cylindrical planet shadow test along antisolar ray
        float proj = dot(rel, sunDir);
        float shadowFactor = 1.0;
        if (proj < 0.0) {
          float perpDist = length(rel - sunDir * proj);
          shadowFactor = mix(0.28, 1.0, smoothstep(uPlanetRadius * 0.88, uPlanetRadius * 1.05, perpDist));
        }

        vec3 col = ringSample.rgb * (0.78 * shadowFactor + 0.42);
        gl_FragColor = vec4(col, ringSample.a * uOpacity);
      }
    `,
  });
}

/** Generates radial (0=inner, 1=outer) UVs cleanly on ring geometries lacking TEXCOORD_0. */
export function applyRadialRingUVs(
  geometry: THREE.BufferGeometry,
  rInner: number,
  rOuter: number
) {
  const posAttr = geometry.getAttribute("position");
  if (!posAttr) return;
  const span = Math.max(rOuter - rInner, 0.001);
  const uvs = new Float32Array(posAttr.count * 2);
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const r = Math.hypot(x, z);
    const u = THREE.MathUtils.clamp((r - rInner) / span, 0, 1);
    uvs[i * 2] = u;
    uvs[i * 2 + 1] = 0.5;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
}
