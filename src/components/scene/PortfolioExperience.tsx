"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Canvas } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ChromaticAberration } from "@react-three/postprocessing";
import Lenis from "lenis";
import * as THREE from "three";
import { PortfolioPayload, ProjectDTO } from "@/types/portfolio";
import { COSMIC_PROGRESS } from "@/lib/cosmicConfig";
import { CosmicCameraRig } from "./CosmicCameraRig";
import { ObservatoryScene } from "./ObservatoryScene";
import { EyepiecePortalRenderer } from "./EyepiecePortalRenderer";
import { ProjectUniverseScene } from "./ProjectUniverseScene";
import { SkillConstellationScene } from "./SkillConstellationScene";
import { MilkyWaySkyDome } from "./MilkyWaySkyDome";
import { SolarSystemScene } from "./SolarSystemScene";
import { HudOverlays } from "../ui/HudOverlays";
import { CosmicPreloader } from "../ui/CosmicPreloader";

interface PortfolioExperienceProps {
  data: PortfolioPayload;
  isAdmin?: boolean;
}

const SLOT_CARRIER_NAMES: Record<string, string> = {
  Planet_Slot_01: "Carrier_Planet1_SuperVenus",
  Planet_Slot_02: "Carrier_Planet2_EarthLike",
  Planet_Slot_03: "Carrier_Planet3_SaturnLike",
  Planet_Slot_04: "Carrier_Planet4_NeptuneLike",
};

const THEME_AUDIO_SRC = "/audio/interstellar-theme.webm";
const THEME_START_SECONDS = 10;
const THEME_TARGET_VOLUME = 0.38;

export function PortfolioExperience({ data, isAdmin = false }: PortfolioExperienceProps) {
  const router = useRouter();
  const scrollProgressRef = useRef(0);
  const syncedProgressRef = useRef(0);
  const focusedObjectRef = useRef<{ object: THREE.Object3D; worldRadius: number } | null>(null);
  const starSystemWrapperRef = useRef<THREE.Group>(null);
  const lenisRef = useRef<Lenis | null>(null);
  const isResettingRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fadeRafRef = useRef<number | null>(null);

  const [uiProgress, setUiProgress] = useState(0);
  const [portalTexture, setPortalTexture] = useState<THREE.Texture | null>(null);
  const [selectedProject, setSelectedProject] = useState<ProjectDTO | null>(null);
  const [isFormFocused, setIsFormFocused] = useState(false);
  const [liteMode, setLiteMode] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [postLoopFade, setPostLoopFade] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);

  const fadeAudioVolume = useCallback(
    (audio: HTMLAudioElement, toVolume: number, durationMs: number, onComplete?: () => void) => {
      if (fadeRafRef.current !== null) {
        cancelAnimationFrame(fadeRafRef.current);
        fadeRafRef.current = null;
      }
      const fromVolume = audio.volume;
      const startedAt = performance.now();

      const step = (now: number) => {
        const t = Math.min(1, (now - startedAt) / durationMs);
        const eased = 1 - Math.pow(1 - t, 2);
        audio.volume = THREE.MathUtils.clamp(fromVolume + (toVolume - fromVolume) * eased, 0, 1);
        if (t < 1) {
          fadeRafRef.current = requestAnimationFrame(step);
        } else {
          fadeRafRef.current = null;
          onComplete?.();
        }
      };

      fadeRafRef.current = requestAnimationFrame(step);
    },
    []
  );

  useEffect(() => {
    const audio = new Audio(THEME_AUDIO_SRC);
    audio.preload = "auto";
    audio.volume = 0;

    const primeStartOffset = () => {
      if (audio.currentTime < THEME_START_SECONDS) {
        try {
          audio.currentTime = THEME_START_SECONDS;
        } catch {
          // Ignore until buffered seekable metadata is available
        }
      }
    };

    const handleEnded = () => {
      audio.currentTime = THEME_START_SECONDS;
      void audio.play().catch(() => {});
    };

    audio.addEventListener("loadedmetadata", primeStartOffset);
    audio.addEventListener("ended", handleEnded);
    audioRef.current = audio;

    return () => {
      if (fadeRafRef.current !== null) {
        cancelAnimationFrame(fadeRafRef.current);
        fadeRafRef.current = null;
      }
      audio.removeEventListener("loadedmetadata", primeStartOffset);
      audio.removeEventListener("ended", handleEnded);
      audio.pause();
      audio.src = "";
      audioRef.current = null;
    };
  }, []);

  const playThemeAudio = useCallback(
    (forceStartOffset: boolean, durationMs: number) => {
      const audio = audioRef.current;
      if (!audio) return;

      const seekToStart = () => {
        if (audio.currentTime < THEME_START_SECONDS - 0.1 || forceStartOffset) {
          try {
            audio.currentTime = THEME_START_SECONDS;
          } catch {
            // Ignored if browser delays seek until metadata arrives
          }
        }
      };

      if (audio.readyState >= 1) {
        seekToStart();
      } else {
        audio.addEventListener("loadedmetadata", seekToStart, { once: true });
      }

      if (audio.paused || forceStartOffset) {
        audio.volume = 0;
      }
      const playPromise = audio.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            if (audio.currentTime < THEME_START_SECONDS - 0.1) {
              try {
                audio.currentTime = THEME_START_SECONDS;
              } catch {
                // Ignore if already seeked cleanly
              }
            }
            setAudioEnabled(true);
            fadeAudioVolume(audio, THEME_TARGET_VOLUME, durationMs);
          })
          .catch(() => {
            setAudioEnabled(false);
          });
      } else {
        setAudioEnabled(true);
        fadeAudioVolume(audio, THEME_TARGET_VOLUME, durationMs);
      }
    },
    [fadeAudioVolume]
  );

  const toggleThemeAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audioEnabled) {
      setAudioEnabled(false);
      fadeAudioVolume(audio, 0, 350, () => {
        audio.pause();
      });
    } else {
      playThemeAudio(audio.currentTime < THEME_START_SECONDS, 650);
    }
  }, [audioEnabled, fadeAudioVolume, playThemeAudio]);

  const handleStartExperience = useCallback(() => {
    setHasStarted(true);
    playThemeAudio(true, 1200);
  }, [playThemeAudio]);

  const isScrollLocked = (!hasStarted && !liteMode) || Boolean(selectedProject) || isFormFocused;

  // Direct owner shortcut (Ctrl+Shift+A / Cmd+Shift+A) -> straight to admin login (or /admin if signed in)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        if (isAdmin) {
          router.push("/admin");
          return;
        }
        fetch("/api/auth/gate", { method: "POST" })
          .then((res) => {
            if (res.ok) router.push("/admin/login");
          })
          .catch(() => {});
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isAdmin, router]);

  // Keep visitor pinned at scroll 0 until clicking START on the Hero entry screen
  useEffect(() => {
    if (liteMode || hasStarted) {
      document.body.style.overflow = "";
      return;
    }
    window.scrollTo(0, 0);
    scrollProgressRef.current = 0;
    setUiProgress(0);
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, [hasStarted, liteMode]);

  // Initialize Lenis smooth scroll & continuous infinite whiteout loop (0.985 -> 0.0)
  useEffect(() => {
    if (liteMode) return;

    const lenis = new Lenis({
      duration: 1.3,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);

      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const rawProgress = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
      scrollProgressRef.current = rawProgress;
      setUiProgress(rawProgress);

      if (rawProgress >= COSMIC_PROGRESS.WHITEOUT_PEAK && !isResettingRef.current) {
        isResettingRef.current = true;
        setPostLoopFade(true);
        lenis.scrollTo(0, { immediate: true });
        scrollProgressRef.current = 0;
        setUiProgress(0);
        setTimeout(() => {
          setPostLoopFade(false);
        }, 550);
        setTimeout(() => {
          isResettingRef.current = false;
        }, 700);
      }

      rafId = requestAnimationFrame(raf);
    };

    rafId = requestAnimationFrame(raf);
    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [liteMode]);

  // Lock/unlock Lenis when modal is open or user is typing in First Contact form
  useEffect(() => {
    if (!lenisRef.current) return;
    if (isScrollLocked) lenisRef.current.stop();
    else lenisRef.current.start();
  }, [isScrollLocked]);

  const clearProjectSelection = useCallback(() => {
    setSelectedProject(null);
    focusedObjectRef.current = null;
  }, []);

  const handleSelectProject = useCallback(
    (project: ProjectDTO, targetObj: THREE.Object3D, worldRadius: number) => {
      setSelectedProject(project);
      focusedObjectRef.current = { object: targetObj, worldRadius };
    },
    []
  );

  const handleSelectProjectFromHud = useCallback((project: ProjectDTO) => {
    setSelectedProject(project);
    const carrierName = SLOT_CARRIER_NAMES[project.planetSlot];
    if (carrierName && starSystemWrapperRef.current) {
      const target = starSystemWrapperRef.current.getObjectByName(carrierName);
      if (target) {
        focusedObjectRef.current = { object: target, worldRadius: 1.45 };
      }
    }
  }, []);

  const jumpToProgress = useCallback(
    (targetProgress: number) => {
      clearProjectSelection();
      const maxScroll = Math.max(document.documentElement.scrollHeight - window.innerHeight, 1);
      const targetY = targetProgress * maxScroll;
      if (lenisRef.current) {
        lenisRef.current.start();
        lenisRef.current.scrollTo(targetY, { duration: 1.7 });
      } else {
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
    },
    [clearProjectSelection]
  );

  // Compute sunrise whiteout ramp & smooth optical telescope iris around 0.220 portal swap
  const endFlash = THREE.MathUtils.smoothstep(
    uiProgress,
    COSMIC_PROGRESS.WHITEOUT_START,
    COSMIC_PROGRESS.WHITEOUT_PEAK
  );

  const irisEnter = THREE.MathUtils.smoothstep(uiProgress, 0.204, 0.210);
  const irisExit = THREE.MathUtils.smoothstep(uiProgress, COSMIC_PROGRESS.OBSERVATORY_END, 0.250);
  const eyepiecePulse = irisEnter * (1 - irisExit);

  // Inner clear aperture starts cleanly matching 92% of viewport height at 0.220 and dilates wide open
  const irisInnerPct = 86 + irisExit * 175;
  const irisOuterPct = 100 + irisExit * 185;

  const chromaticOffset = useMemo(() => {
    const shift = eyepiecePulse * 0.0012;
    return new THREE.Vector2(shift, shift * 0.5);
  }, [eyepiecePulse]);

  return (
    <div className="relative bg-[#03060D] text-white">
      {/* Continuous 1800vh scroll runway driving normalized 0.0 -> 1.0 journey */}
      {!liteMode && <div className="h-[1800vh] w-full" aria-hidden="true" />}

      {/* Fixed 3D WebGL Viewport */}
      {!liteMode && (
        <div className="fixed inset-0 z-0">
          <Canvas
            dpr={[1, 2]}
            camera={{ fov: 38, near: 0.015, far: 4500, position: [-1.45, 0.72, 20.5] }}
            gl={{
              antialias: true,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 0.90,
            }}
          >
            <color attach="background" args={["#03060D"]} />
            <ambientLight intensity={0.24} />
            <Stars
              radius={550}
              depth={400}
              count={7000}
              factor={4.5}
              saturation={0.22}
              fade
              speed={0.35}
            />
            <MilkyWaySkyDome />

            <Suspense fallback={null}>
              <CosmicCameraRig
                scrollProgressRef={scrollProgressRef}
                syncedProgressRef={syncedProgressRef}
                focusedObjectRef={focusedObjectRef}
              />
              <ObservatoryScene
                scrollProgressRef={syncedProgressRef}
                eyepiecePortalTexture={portalTexture}
              />
              <group ref={starSystemWrapperRef}>
                <ProjectUniverseScene
                  scrollProgressRef={syncedProgressRef}
                  projects={data.projects}
                  selectedProjectId={selectedProject?.id ?? null}
                  onSelectProject={handleSelectProject}
                />
              </group>
              <SkillConstellationScene
                scrollProgressRef={syncedProgressRef}
                skills={data.skills}
              />
              <SolarSystemScene scrollProgressRef={syncedProgressRef} />
              <EyepiecePortalRenderer
                syncedProgressRef={syncedProgressRef}
                onTextureReady={setPortalTexture}
              />
            </Suspense>

            <EffectComposer>
              <Bloom
                mipmapBlur
                luminanceThreshold={1.32}
                luminanceSmoothing={0.22}
                intensity={0.40 + endFlash * 4.4}
              />
              <ChromaticAberration
                offset={chromaticOffset}
                radialModulation
                modulationOffset={0.25}
              />
              <Vignette
                eskil={false}
                offset={0.25}
                darkness={0.45 + eyepiecePulse * 0.35}
              />
            </EffectComposer>
          </Canvas>
        </div>
      )}

      {/* Space-Themed Progressive Preloader / Hero Entry Gate */}
      {!liteMode && (
        <CosmicPreloader started={hasStarted} onStart={handleStartExperience} />
      )}

      {/* Responsive Circular Telescope Optical Aperture Iris (matches lens bore across 0.220 swap) */}
      {!liteMode && eyepiecePulse > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-10"
          style={{
            opacity: eyepiecePulse,
            background: `radial-gradient(circle closest-side at center, rgba(2,5,13,0) ${irisInnerPct.toFixed(
              1
            )}%, rgba(2,5,13,0.98) ${irisOuterPct.toFixed(1)}%)`,
          }}
        />
      )}

      {/* Horizon Sunrise Whiteout Layer for Zero-Cut Infinite Loop */}
      {!liteMode && (
        <div
          className="pointer-events-none fixed inset-0 z-40 bg-white transition-opacity duration-500"
          style={{ opacity: postLoopFade ? 0.95 : endFlash }}
        />
      )}

      {/* HUD Overlays, Quick-Jump Nav, Modals, and 2D Lite Mode */}
      <HudOverlays
        data={data}
        progress={uiProgress}
        selectedProject={selectedProject}
        onSelectProjectFromHud={handleSelectProjectFromHud}
        onCloseProject={clearProjectSelection}
        onJump={jumpToProgress}
        onFormFocusChange={setIsFormFocused}
        liteMode={liteMode}
        onToggleLiteMode={() => setLiteMode((v) => !v)}
        audioEnabled={audioEnabled}
        onToggleAudio={toggleThemeAudio}
        isAdmin={isAdmin}
      />
    </div>
  );
}
