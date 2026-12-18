"use client";

import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { COSMIC_PROGRESS, REALM_ANCHORS } from "@/lib/cosmicConfig";

/** Exact entry camera pose shared by the telescope eyepiece lens and Project Universe arrival. */
export const PORTAL_ENTRY_POS = new THREE.Vector3(0.0, 62.0, -196.0);
export const PORTAL_ENTRY_LOOK = REALM_ANCHORS.starSystem.clone();
export const PORTAL_ENTRY_FOV = 40;

interface EyepiecePortalRendererProps {
  syncedProgressRef: React.MutableRefObject<number>;
  onTextureReady: (texture: THREE.Texture) => void;
}

/**
 * Renders the live 3D Project Universe (`star_system.glb` + cosmos starfield) into an HDR
 * offscreen render target from `PORTAL_ENTRY_POS` while scrolling up to the Observatory eyepiece.
 * Because this pose and FOV match the post-eyepiece arrival camera pixel-for-pixel, zooming
 * inside the telescope seamlessly becomes the real 3D Project Universe.
 */
export function EyepiecePortalRenderer({
  syncedProgressRef,
  onTextureReady,
}: EyepiecePortalRendererProps) {
  const { gl, scene } = useThree();

  const portalCam = useMemo(() => {
    const cam = new THREE.PerspectiveCamera(PORTAL_ENTRY_FOV, 1.0, 1.0, 4500);
    cam.position.copy(PORTAL_ENTRY_POS);
    cam.up.set(0, 1, 0);
    cam.lookAt(PORTAL_ENTRY_LOOK);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld(true);
    return cam;
  }, []);

  const renderTarget = useMemo(() => {
    const rt = new THREE.WebGLRenderTarget(1024, 1024, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      generateMipmaps: false,
      samples: gl.capabilities.isWebGL2 ? 4 : 0,
    });
    rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
    return rt;
  }, [gl]);

  useEffect(() => {
    onTextureReady(renderTarget.texture);
    return () => {
      renderTarget.dispose();
    };
  }, [renderTarget, onTextureReady]);

  useFrame(() => {
    const p = syncedProgressRef.current;
    // Render live portal view cleanly before lens opens (warm up at 0.17 through 0.22 portal swap)
    if (p < 0.17 || p > COSMIC_PROGRESS.OBSERVATORY_END + 0.005) return;

    const obs = scene.getObjectByName("Observatory_Realm");
    const starSys = scene.getObjectByName("Project_Universe_StarSystem");
    const skillConst = scene.getObjectByName("Skill_Constellation_Sector");
    const solarRealms = scene.getObjectByName("Solar_System_Realms");
    if (!starSys) return;

    const prevObs = obs?.visible ?? false;
    const prevStar = starSys.visible;
    const prevSkill = skillConst?.visible ?? false;
    const prevSolar = solarRealms?.visible ?? false;
    const prevTarget = gl.getRenderTarget();

    try {
      if (obs) obs.visible = false;
      if (skillConst) skillConst.visible = false;
      if (solarRealms) solarRealms.visible = false;
      starSys.visible = true;

      gl.setRenderTarget(renderTarget);
      gl.clear();
      gl.render(scene, portalCam);
    } finally {
      if (obs) obs.visible = prevObs;
      if (skillConst) skillConst.visible = prevSkill;
      if (solarRealms) solarRealms.visible = prevSolar;
      starSys.visible = prevStar;
      gl.setRenderTarget(prevTarget);
    }
  });

  return null;
}
