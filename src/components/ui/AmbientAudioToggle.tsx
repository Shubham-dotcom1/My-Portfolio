"use client";

import { Volume2, VolumeX } from "lucide-react";

interface AmbientAudioToggleProps {
  enabled: boolean;
  onToggle: () => void;
}

export function AmbientAudioToggle({ enabled, onToggle }: AmbientAudioToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={enabled ? "Mute Interstellar theme audio" : "Enable Interstellar theme audio"}
      aria-pressed={enabled}
      className={`flex items-center gap-1.5 border-b pb-0.5 font-mono text-[10px] tracking-[0.18em] transition focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#F4F3EF] ${
        enabled
          ? "border-[#F4F3EF] text-[#F4F3EF]"
          : "border-transparent text-[#A4A4AE] hover:border-[#F4F3EF]/50 hover:text-[#F4F3EF]"
      }`}
    >
      {enabled ? (
        <Volume2 className="h-3.5 w-3.5 text-[#F4F3EF]" aria-hidden="true" />
      ) : (
        <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{enabled ? "AUDIO ON" : "AUDIO"}</span>
    </button>
  );
}
