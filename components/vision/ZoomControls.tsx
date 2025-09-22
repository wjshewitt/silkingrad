"use client";

import React from "react";
import { GlassCard } from "../glasscard";
import GlassButton from "../panels/GlassButton";

type Tone = "light" | "dark";

interface ZoomControlsProps {
  tone?: Tone;
}

const ZoomControls: React.FC<ZoomControlsProps> = ({ tone }) => {
  const emit = (delta: 1 | -1) => {
    window.dispatchEvent(
      new CustomEvent("vision-zoom", { detail: { delta } })
    );
  };

  return (
    <div className="fixed right-6 bottom-40 z-40 select-none">
      <GlassCard tone={tone} className="rounded-2xl overflow-hidden">
        <div className="flex flex-col divide-y divide-white/10">
          <GlassButton
            tone={tone}
            aria-label="Zoom in"
            className="w-12 h-12 flex items-center justify-center text-lg"
            onClick={() => emit(1)}
          >
            +
          </GlassButton>
          <GlassButton
            tone={tone}
            aria-label="Zoom out"
            className="w-12 h-12 flex items-center justify-center text-lg"
            onClick={() => emit(-1)}
          >
            −
          </GlassButton>
        </div>
      </GlassCard>
    </div>
  );
};

export default ZoomControls;
