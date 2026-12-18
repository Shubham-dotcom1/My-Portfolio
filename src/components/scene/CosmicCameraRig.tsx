"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { COSMIC_PROGRESS, REALM_ANCHORS } from "@/lib/cosmicConfig";
import { PORTAL_ENTRY_FOV, PORTAL_ENTRY_LOOK, PORTAL_ENTRY_POS } from "./EyepiecePortalRenderer";

interface Waypoint {
  t: number; // normalized [0..1] within its phase
  pos: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
  up?: THREE.Vector3;
}

const DEFAULT_UP = new THREE.Vector3(0, 1, 0);
const AFRICA_HORIZON_UP = new THREE.Vector3(0.97, 0.051, 0.238).normalize();

const OBSERVATORY_WAYPOINTS: Waypoint[] = [
  // Outside observatory mountain path across natural granite crags
  { t: 0.00, pos: new THREE.Vector3(-1.45, 0.72, 20.50), look: new THREE.Vector3(-4.20, 1.85, 7.00), fov: 38 },
  // Walking beside postbox as flap flips open
  { t: 0.11, pos: new THREE.Vector3(-2.05, 1.35, 13.80), look: new THREE.Vector3(-2.95, 1.50, 10.40), fov: 35 },
  // Pause directly framing open Welcome parchment card
  { t: 0.21, pos: new THREE.Vector3(-2.65, 1.56, 12.10), look: new THREE.Vector3(-3.35, 1.54, 10.20), fov: 33 },
  // Moving toward front steps as double doors open wide
  { t: 0.32, pos: new THREE.Vector3(-4.05, 1.66, 7.80), look: new THREE.Vector3(-5.38, 2.25, 4.50), fov: 38 },
  // Ascending front stairs to entrance landing
  { t: 0.40, pos: new THREE.Vector3(-4.95, 2.20, 5.45), look: new THREE.Vector3(-5.58, 2.38, 3.60), fov: 42 },
  // Passing clean through open double doors portal
  { t: 0.46, pos: new THREE.Vector3(-5.54, 2.48, 4.22), look: new THREE.Vector3(-6.95, 2.58, 2.85), fov: 43 },
  // Inside rotunda foyer annulus between core & outer wall, turning toward staircase
  { t: 0.54, pos: new THREE.Vector3(-7.35, 2.68, 3.25), look: new THREE.Vector3(-9.05, 3.02, 2.15), fov: 43 },
  // Climbing helical stairs lower-mid turn (dead center of tread annulus)
  { t: 0.62, pos: new THREE.Vector3(-9.28, 3.22, 2.28), look: new THREE.Vector3(-10.12, 3.72, 0.35), fov: 41 },
  // Mid-upper helical stairs turn
  { t: 0.70, pos: new THREE.Vector3(-10.22, 3.98, 0.35), look: new THREE.Vector3(-9.95, 4.42, -1.65), fov: 40 },
  // Stepping cleanly out top stair opening (DeckMesh_06..08 gap) onto observation deck
  { t: 0.78, pos: new THREE.Vector3(-9.38, 4.72, -2.18), look: new THREE.Vector3(-8.38, 4.92, -1.10), fov: 38 },
  // Standing on open deck behind telescope well clear of step ladder & mirror cell
  { t: 0.85, pos: new THREE.Vector3(-8.78, 4.86, -0.78), look: new THREE.Vector3(-8.284, 5.415, -0.182), fov: 35 },
  // Aligning coaxially behind sky-blue telescope eyepiece bezel
  { t: 0.90, pos: new THREE.Vector3(-8.464, 5.148, -0.313), look: new THREE.Vector3(-8.277, 5.424, -0.177), fov: 38 },
  // Leaning inside rubber eyecup until circular bore fills height completely (by t=0.955, p=0.210)
  { t: 0.955, pos: new THREE.Vector3(-8.348, 5.320, -0.229), look: new THREE.Vector3(-8.277, 5.424, -0.177), fov: PORTAL_ENTRY_FOV },
  // Holding steady inside sealed eyepiece bore while sky-blue glass clears into live Project Universe
  { t: 1.00, pos: new THREE.Vector3(-8.348, 5.320, -0.229), look: new THREE.Vector3(-8.277, 5.424, -0.177), fov: PORTAL_ENTRY_FOV },
];

const COSMOS_WAYPOINTS: Waypoint[] = [
  // 0.00 (global 0.22): Exact same pose & FOV as EyepiecePortalRenderer for undetectable handoff
  { t: 0.00, pos: PORTAL_ENTRY_POS.clone(), look: PORTAL_ENTRY_LOOK.clone(), fov: PORTAL_ENTRY_FOV },
  // 0.09 (global 0.29): Wide sweeping reveal of Star System & all 4 detailed Project Planets
  { t: 0.09, pos: new THREE.Vector3(-10.0, 26.0, -296.0), look: REALM_ANCHORS.starSystem.clone(), fov: 45 },
  // 0.20 (global 0.376): Oblique closer arc across outer orbits for crystal-clear planet picking
  { t: 0.20, pos: new THREE.Vector3(28.0, 29.0, -314.0), look: REALM_ANCHORS.starSystem.clone(), fov: 46 },
  // 0.245 (global 0.411): Project Universe exits behind/left cleanly before panning rightward
  { t: 0.245, pos: new THREE.Vector3(30.0, 30.0, -408.0), look: new THREE.Vector3(12.0, 24.0, -468.0), fov: 46 },
  // 0.32 (global 0.470): Smooth right sweep gliding organically onto Milky Way & Skill Constellation
  { t: 0.32, pos: new THREE.Vector3(212.0, 43.0, -448.0), look: new THREE.Vector3(280.0, 44.0, -500.0), fov: 46 },
  // 0.37 (global 0.509): Holding crisp Skill Constellation panorama through 047%–053%
  { t: 0.37, pos: new THREE.Vector3(248.0, 44.0, -456.0), look: REALM_ANCHORS.skillConstellation.clone(), fov: 45 },
  // 0.415 (global 0.544): Banking smoothly out of Skill Constellation directly toward Outer Solar System
  { t: 0.415, pos: new THREE.Vector3(68.0, 28.5, -600.0), look: new THREE.Vector3(-165.0, 19.5, -718.0), fov: 44 },
  // 0.455 (global 0.575): Sweeping cleanly into Outer Solar System approaching Voyager 1
  { t: 0.455, pos: new THREE.Vector3(-180.0, 16.5, -726.0), look: new THREE.Vector3(-246.0, 14.3, -758.0), fov: 41 },
  // 0.515 (global 0.622): Voyager 1 close-up hero framing on Left (Dawn/Asteroids/Earth off-screen)
  { t: 0.515, pos: new THREE.Vector3(-229.0, 14.8, -751.9), look: new THREE.Vector3(-248.8, 14.0, -763.2), fov: 40 },
  // 0.555 (global 0.653): Calm drift beside Voyager before turning smoothly into the Asteroid Corridor
  { t: 0.555, pos: new THREE.Vector3(-225.0, 15.0, -758.5), look: new THREE.Vector3(-240.0, 14.2, -772.0), fov: 41 },
  // 0.610 (global 0.696): Gliding past Voyager right into aligned Asteroid Corridor
  { t: 0.610, pos: new THREE.Vector3(-132.0, 14.0, -848.0), look: new THREE.Vector3(-15.0, 12.0, -960.0), fov: 44 },
  // 0.665 (global 0.739): Emerging from tumbling asteroids toward Dawn sector on far right
  { t: 0.665, pos: new THREE.Vector3(145.0, 11.2, -1088.0), look: new THREE.Vector3(238.0, 10.3, -1162.0), fov: 43 },
  // 0.715 (global 0.778): Dawn Spacecraft close-up hero framing on Left (same 22.5u proximity as Voyager)
  { t: 0.715, pos: new THREE.Vector3(248.8, 10.8, -1164.4), look: new THREE.Vector3(267.4, 10.0, -1177.5), fov: 40 },
  // 0.80 (global 0.844): Arcing smoothly away from Dawn toward 10K NASA Earth & Moon arrival
  { t: 0.80, pos: new THREE.Vector3(18.0, 5.5, -1536.0), look: new THREE.Vector3(-64.0, -1.0, -1638.0), fov: 44 },
  // 0.845 (global 0.879): Clean upright orbital arrival framing 10K Earth (daylight Americas, nighttime Africa) & 4K Moon
  { t: 0.845, pos: new THREE.Vector3(-44.0, 2.2, -1592.0), look: new THREE.Vector3(-68.5, -1.2, -1638.0), fov: 42 },
  // 0.865 (global 0.895): Banking smoothly rightward toward Central Africa night side as Moon exits off-screen
  {
    t: 0.865,
    pos: new THREE.Vector3(-47.0, -0.3, -1616.5),
    look: new THREE.Vector3(-59.5, 3.0, -1646.5),
    fov: 38,
    up: DEFAULT_UP.clone().lerp(AFRICA_HORIZON_UP, 0.62).normalize(),
  },
  // 0.882 (global 0.908): Low-Earth-Orbit curve over nighttime Central Africa
  {
    t: 0.882,
    pos: new THREE.Vector3(-56.316, -1.282, -1636.644),
    look: new THREE.Vector3(-58.113, 6.463, -1657.157),
    fov: 34,
    up: AFRICA_HORIZON_UP,
  },
  // 0.918 (global 0.936): Gliding smoothly along Africa's curved orbital horizon
  {
    t: 0.918,
    pos: new THREE.Vector3(-56.192, -0.911, -1637.545),
    look: new THREE.Vector3(-59.459, 6.581, -1657.97),
    fov: 35,
    up: new THREE.Vector3(0.982, 0.077, 0.175).normalize(),
  },
  // 0.96 (global 0.969): Descending gently toward Earth's glowing blue horizon as whiteout ramps
  {
    t: 0.96,
    pos: new THREE.Vector3(-56.152, -0.374, -1638.905),
    look: new THREE.Vector3(-61.866, 6.614, -1658.968),
    fov: 36,
    up: new THREE.Vector3(0.99, 0.116, 0.078).normalize(),
  },
  // 1.00 (global 1.00): Entering peak Bloom & whiteout -> loop cleanly back to Observatory
  {
    t: 1.00,
    pos: new THREE.Vector3(-56.22, 0.055, -1640.031),
    look: new THREE.Vector3(-64.073, 6.511, -1659.542),
    fov: 37,
    up: new THREE.Vector3(0.989, 0.148, -0.002).normalize(),
  },
];

function catmullRomPoint(
  p0: THREE.Vector3,
  p1: THREE.Vector3,
  p2: THREE.Vector3,
  p3: THREE.Vector3,
  u: number,
  out: THREE.Vector3
) {
  const u2 = u * u;
  const u3 = u2 * u;
  out.set(
    0.5 *
      (2 * p1.x +
        (-p0.x + p2.x) * u +
        (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 +
        (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3),
    0.5 *
      (2 * p1.y +
        (-p0.y + p2.y) * u +
        (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 +
        (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3),
    0.5 *
      (2 * p1.z +
        (-p0.z + p2.z) * u +
        (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * u2 +
        (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * u3)
  );
}

function sampleTimedWaypoints(
  waypoints: Waypoint[],
  tNorm: number,
  outPos: THREE.Vector3,
  outLook: THREE.Vector3,
  smoothCurve = true,
  outUp?: THREE.Vector3
): number {
  const clamped = THREE.MathUtils.clamp(tNorm, 0, 1);
  let idx = 0;
  for (let i = 0; i < waypoints.length - 1; i++) {
    if (clamped >= waypoints[i].t && clamped <= waypoints[i + 1].t) {
      idx = i;
      break;
    }
  }
  const w0 = waypoints[Math.max(0, idx - 1)];
  const w1 = waypoints[idx];
  const w2 = waypoints[Math.min(waypoints.length - 1, idx + 1)];
  const w3 = waypoints[Math.min(waypoints.length - 1, idx + 2)];
  const span = w2.t - w1.t || 0.001;
  const raw = THREE.MathUtils.clamp((clamped - w1.t) / span, 0, 1);

  if (smoothCurve) {
    catmullRomPoint(w0.pos, w1.pos, w2.pos, w3.pos, raw, outPos);
    catmullRomPoint(w0.look, w1.look, w2.look, w3.look, raw, outLook);
  } else {
    const smooth = 0.5 - 0.5 * Math.cos(raw * Math.PI);
    outPos.lerpVectors(w1.pos, w2.pos, smooth);
    outLook.lerpVectors(w1.look, w2.look, smooth);
  }
  const smoothFov = 0.5 - 0.5 * Math.cos(raw * Math.PI);
  if (outUp) {
    outUp.lerpVectors(w1.up ?? DEFAULT_UP, w2.up ?? DEFAULT_UP, smoothFov).normalize();
  }
  return THREE.MathUtils.lerp(w1.fov, w2.fov, smoothFov);
}

interface CosmicCameraRigProps {
  scrollProgressRef: React.MutableRefObject<number>;
  syncedProgressRef: React.MutableRefObject<number>;
  focusedObjectRef: React.MutableRefObject<{
    object: THREE.Object3D;
    worldRadius: number;
  } | null>;
}

export function CosmicCameraRig({
  scrollProgressRef,
  syncedProgressRef,
  focusedObjectRef,
}: CosmicCameraRigProps) {
  const { camera } = useThree();
  const smoothProgress = useRef(0);
  const wasInObservatoryRef = useRef(true);
  const currentLookAt = useRef(new THREE.Vector3(-4.2, 1.85, 7.0));
  const tempPos = useRef(new THREE.Vector3());
  const tempLook = useRef(new THREE.Vector3());
  const tempUp = useRef(new THREE.Vector3(0, 1, 0));
  const tempMatrix = useRef(new THREE.Matrix4());
  const tempQuat = useRef(new THREE.Quaternion());
  const focusOrbitAngle = useRef(0);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);

    // 1. Live Planet Focus Orbit Lock (when user clicks a project planet)
    if (focusedObjectRef.current) {
      const { object, worldRadius } = focusedObjectRef.current;
      const planetWorld = new THREE.Vector3();
      object.getWorldPosition(planetWorld);

      focusOrbitAngle.current += dt * 0.28;
      const dist = Math.max(worldRadius * 4.4, 3.6);
      const offsetX = Math.sin(focusOrbitAngle.current) * dist * 0.65;
      const offsetZ = Math.cos(focusOrbitAngle.current) * dist;
      const desiredCam = planetWorld
        .clone()
        .add(new THREE.Vector3(offsetX, worldRadius * 1.15, offsetZ));

      camera.position.lerp(desiredCam, 1 - Math.exp(-5 * dt));
      currentLookAt.current.lerp(planetWorld, 1 - Math.exp(-7 * dt));
      camera.lookAt(currentLookAt.current);

      if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
        const persp = camera as THREE.PerspectiveCamera;
        if (Math.abs(persp.fov - 40) > 0.1) {
          persp.fov = THREE.MathUtils.lerp(persp.fov, 40, 1 - Math.exp(-5 * dt));
          persp.updateProjectionMatrix();
        }
      }
      return;
    }

    // Reset gentle focus orbit angle when returning to spline
    focusOrbitAngle.current = 0.4;

    const targetP = THREE.MathUtils.clamp(scrollProgressRef.current, 0, 0.999);
    // Instant snap across the whiteout boundary (0.985 -> 0.0) without visible reverse rewind
    if (Math.abs(targetP - smoothProgress.current) > 0.45) {
      smoothProgress.current = targetP;
      if (targetP < 0.05) {
        camera.position.copy(OBSERVATORY_WAYPOINTS[0].pos);
        currentLookAt.current.copy(OBSERVATORY_WAYPOINTS[0].look);
        tempUp.current.set(0, 1, 0);
        camera.up.set(0, 1, 0);
      }
    } else {
      smoothProgress.current = THREE.MathUtils.lerp(
        smoothProgress.current,
        targetP,
        1 - Math.exp(-12 * dt)
      );
    }

    const p = smoothProgress.current;
    syncedProgressRef.current = p;
    const isInObservatory = p < COSMIC_PROGRESS.OBSERVATORY_END;
    const crossedPortal = isInObservatory !== wasInObservatoryRef.current;
    wasInObservatoryRef.current = isInObservatory;

    let targetFov = 38;

    if (isInObservatory) {
      // Phase 1: Timed Catmull-Rom Observatory Traverse (keeps animation mixer & camera 100% synced)
      const localP = THREE.MathUtils.clamp(p / COSMIC_PROGRESS.OBSERVATORY_END, 0, 1);
      // Avoid Catmull-Rom overshoot on final tight coaxial eyepiece zoom (linear+smooth easing >= 0.88)
      const useSpline = localP < 0.88;
      tempUp.current.set(0, 1, 0);
      targetFov = sampleTimedWaypoints(
        OBSERVATORY_WAYPOINTS,
        localP,
        tempPos.current,
        tempLook.current,
        useSpline
      );
    } else {
      // Phase 2..6: Deep Cosmos Spline Trajectory
      const st = THREE.MathUtils.clamp(
        (p - COSMIC_PROGRESS.OBSERVATORY_END) / (1 - COSMIC_PROGRESS.OBSERVATORY_END),
        0,
        1
      );
      targetFov = sampleTimedWaypoints(
        COSMOS_WAYPOINTS,
        st,
        tempPos.current,
        tempLook.current,
        false,
        tempUp.current
      );
    }

    if (crossedPortal) {
      // Instant synchronous optical portal swap so camera NEVER flies through walls or mountain peaks
      camera.position.copy(tempPos.current);
      currentLookAt.current.copy(tempLook.current);
      tempMatrix.current.lookAt(camera.position, currentLookAt.current, tempUp.current);
      tempQuat.current.setFromRotationMatrix(tempMatrix.current);
      camera.quaternion.copy(tempQuat.current);
    } else {
      camera.position.lerp(tempPos.current, 1 - Math.exp(-14 * dt));
      currentLookAt.current.lerp(tempLook.current, 1 - Math.exp(-13 * dt));
      tempMatrix.current.lookAt(camera.position, currentLookAt.current, tempUp.current);
      tempQuat.current.setFromRotationMatrix(tempMatrix.current);
      camera.quaternion.slerp(tempQuat.current, 1 - Math.exp(-14 * dt));
    }

    if ((camera as THREE.PerspectiveCamera).isPerspectiveCamera) {
      const persp = camera as THREE.PerspectiveCamera;
      const desiredNear = isInObservatory ? 0.015 : 0.4;
      let projDirty = false;
      if (Math.abs(persp.near - desiredNear) > 0.005) {
        persp.near = desiredNear;
        projDirty = true;
      }
      if (crossedPortal) {
        persp.fov = targetFov;
        projDirty = true;
      } else if (Math.abs(persp.fov - targetFov) > 0.05) {
        persp.fov = THREE.MathUtils.lerp(persp.fov, targetFov, 1 - Math.exp(-8 * dt));
        projDirty = true;
      }
      if (projDirty) persp.updateProjectionMatrix();
    }
  });

  return null;
}
