"use client";

import { useEffect, useState } from "react";
import { useProgress } from "@react-three/drei";

interface CosmicPreloaderProps {
  started: boolean;
  onStart: () => void;
}

export function CosmicPreloader({ started, onStart }: CosmicPreloaderProps) {
  const { active, progress } = useProgress();
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  // Mark optics ready once 3D models finish streaming (stay paused until user clicks START)
  useEffect(() => {
    if (!active && progress >= 99) {
      const id = setTimeout(() => setReady(true), 250);
      return () => clearTimeout(id);
    }
  }, [active, progress]);

  // Fail-safe ceiling so cached or slow secondary streams never block the START gate
  useEffect(() => {
    const failSafe = setTimeout(() => setReady(true), 6500);
    return () => clearTimeout(failSafe);
  }, []);

  // Only fade out and unmount after the visitor clicks START
  useEffect(() => {
    if (!started) return;
    const id = setTimeout(() => setDismissed(true), 600);
    return () => clearTimeout(id);
  }, [started]);

  if (dismissed) return null;

  const pct = ready ? 100 : Math.min(99, Math.round(progress));

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#070709] px-6 transition-opacity duration-500 ${
        started ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="hero-entry-tagline"
    >
      <div className="w-full max-w-lg space-y-7 text-center">
        <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#2B2B33] bg-[#0C0C0F]">
          <div className="h-1.5 w-1.5 rounded-full bg-[#F4F3EF]" />
        </div>

        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.28em] text-[#8E8E98]">
            Astral Observatory
          </p>
          <h1
            id="hero-entry-tagline"
            className="mt-3 font-serif text-3xl font-normal leading-[1.15] tracking-[-0.015em] text-[#F4F3EF] sm:text-5xl"
          >
            Code Is My Craft. Curiosity Is My Fuel.
          </h1>
        </div>

        {!ready ? (
          <div className="mx-auto max-w-xs space-y-3 pt-1">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#9A9AA3]">
              Calibrating Telescope &amp; Celestial Models
            </p>
            <div className="h-[2px] w-full overflow-hidden bg-[#1D1D23]">
              <div
                className="h-full bg-[#F4F3EF] transition-all duration-200"
                style={{ width: `${Math.max(8, pct)}%` }}
              />
            </div>
            <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.16em] tabular-nums text-[#7E7E88]">
              <span>STREAMING GLB OPTICS</span>
              <span className="text-[#D8D6D0]">{pct}%</span>
            </div>
          </div>
        ) : (
          <div className="pt-2">
            <button
              type="button"
              onClick={onStart}
              className="animate-fade-in inline-flex items-center justify-center bg-[#F4F3EF] px-10 py-3.5 font-mono text-xs font-medium uppercase tracking-[0.28em] text-[#09090B] transition hover:bg-[#DFDDD6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F3EF]"
            >
              START
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
