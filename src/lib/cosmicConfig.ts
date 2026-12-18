import * as THREE from "three";

export const COSMIC_PROGRESS = {
  OBSERVATORY_END: 0.22,
  PROJECT_UNIVERSE_START: 0.22,
  PROJECT_UNIVERSE_END: 0.43,
  SKILLS_START: 0.43,
  SKILLS_END: 0.56,
  VOYAGER_START: 0.56,
  VOYAGER_END: 0.70,
  DAWN_START: 0.70,
  DAWN_END: 0.84,
  EARTH_START: 0.84,
  WHITEOUT_START: 0.945,
  WHITEOUT_PEAK: 0.985,
} as const;

export const REALM_ANCHORS = {
  observatory: new THREE.Vector3(0, 0, 0),
  starSystem: new THREE.Vector3(0, 14, -360),
  skillConstellation: new THREE.Vector3(285, 44, -500),
  voyager: new THREE.Vector3(-250, 14, -760),
  asteroidCorridorCenter: new THREE.Vector3(-15, 12, -960),
  dawn: new THREE.Vector3(265, 10, -1180),
  earthOrbit: new THREE.Vector3(-70, -2, -1640),
  sunriseHorizon: new THREE.Vector3(-76, 4, -1690),
} as const;

export const PLANET_SLOTS = [
  "Planet_Slot_01",
  "Planet_Slot_02",
  "Planet_Slot_03",
  "Planet_Slot_04",
  "Planet_Slot_05",
  "Planet_Slot_06",
  "Planet_Slot_07",
  "Planet_Slot_08",
  "Planet_Slot_09",
  "Planet_Slot_10",
] as const;

export interface DetectedSlotInfo {
  slotId: string;
  modelFile: string;
  meshNames: string[];
  role: string;
}

export const DETECTED_3D_SLOTS: DetectedSlotInfo[] = [
  {
    slotId: "POSTBOX_Letter_Card",
    modelFile: "observatory_master.glb",
    meshNames: ["POSTBOX_Root", "POSTBOX_Flap_Pivot", "POSTBOX_Letter_Card", "POSTBOX_Letter_Sheet"],
    role: "Observatory entrance greeting letter synced to site welcome copy",
  },
  {
    slotId: "Eyepiece_Portal",
    modelFile: "observatory_master.glb",
    meshNames: ["TEL_Eyepiece_RubberEyecup", "TEL_Eyepiece_GlassElement", "TEL_Eyepiece_StarImage_Plane"],
    role: "Zero-cut optical portal from Observatory deck to Project Universe",
  },
  {
    slotId: "Planet_Slot_01",
    modelFile: "star_system.glb",
    meshNames: ["Carrier_Planet1_SuperVenus", "Planet1_SuperVenus", "Planet1_SuperVenus_VolumetricClouds"],
    role: "Innermost terrestrial planet (amber atmospheric bands)",
  },
  {
    slotId: "Planet_Slot_02",
    modelFile: "star_system.glb",
    meshNames: ["Carrier_Planet2_EarthLike", "Planet2_EarthLike", "Planet2_EarthLike_VolumetricClouds"],
    role: "Second temperate biosphere orbit planet",
  },
  {
    slotId: "Planet_Slot_03",
    modelFile: "star_system.glb",
    meshNames: ["Carrier_Planet3_SaturnLike", "Planet3_SaturnLike", "Planet3_Saturn_Rings"],
    role: "Ringed gas giant orbit planet",
  },
  {
    slotId: "Planet_Slot_04",
    modelFile: "star_system.glb",
    meshNames: ["Carrier_Planet4_NeptuneLike", "Planet4_NeptuneLike", "Planet4_NeptuneLike_VolumetricClouds"],
    role: "Outer ice giant orbit planet",
  },
  {
    slotId: "Planet_Slot_05..10",
    modelFile: "star_system.glb (Dynamic Outer Orbits)",
    meshNames: ["Exoplanet_Outer_Orbit_05 .. 10"],
    role: "Additional outer exoplanet orbits dynamically enabled when assigned in Admin",
  },
  {
    slotId: "SkillConst_Hubs",
    modelFile: "star_system.glb",
    meshNames: [
      "SkillConst_Hub_AI & ML",
      "SkillConst_Hub_PYTHON",
      "SkillConst_Hub_C++",
      "SkillConst_Hub_JAVA",
      "SkillConst_Hub_WEB & 3D",
    ],
    role: "5 primary Skill Constellation cluster hubs + 23 satellite stars",
  },
  {
    slotId: "Voyager_1",
    modelFile: "voyager_1.glb",
    meshNames: ["Voyager_Master_Control", "Object_2..Object_15"],
    role: "Outer Solar System spacecraft framing Journey Timeline on the right",
  },
  {
    slotId: "Dawn_Craft",
    modelFile: "dawn_craft.glb + asteroids.glb",
    meshNames: ["Dawn_Probe_Root", "mesh01..mesh203", "Realistic_Asteroid_Base_0..4"],
    role: "Inner Solar System spacecraft framing About & Resume PDF on the right",
  },
  {
    slotId: "Earth",
    modelFile: "earth_10k.glb",
    meshNames: ["Earth", "Clouds", "Atmosphere", "Moon"],
    role: "10K NASA Earth & Moon for First Contact form & Horizon Sunrise loop",
  },
];
