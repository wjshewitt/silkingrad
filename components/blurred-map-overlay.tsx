"use client";

import Link from "next/link";
import { MapWidget } from "./mapwidget";

interface BlurredMapOverlayProps {
  onSetupClick?: () => void;
}

export function BlurredMapOverlay({ onSetupClick }: BlurredMapOverlayProps) {
  return (
    <div className="relative h-full">
      {/* Blurred map background */}
      <div className="absolute inset-0">
        <MapWidget />
        <div className="absolute inset-0 backdrop-blur-md bg-black/70" />
      </div>

      {/* Overlay content */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="text-center space-y-6 p-8 bg-black/60 backdrop-blur-sm rounded-2xl border border-white/10 max-w-md">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold text-white/90">
              Enter the Map
            </h2>
            <p className="text-sm text-white/60">
              You'll be prompted to designate a site boundary to begin analysis.
            </p>
          </div>

          <Link
            href="/vision"
            className="btn-glass rounded-xl px-6 py-3 text-white/90 hover:text-white hover:drop-shadow-[0_0_10px_rgba(0,212,255,0.6)] inline-block"
            aria-label="Enter full map view"
          >
            Enter Map
          </Link>

          <div className="text-xs text-white/40 space-y-1">
            <p>• Click to place boundary points</p>
            <p>• Double-click to complete polygon</p>
            <p>• Use the Vision view for advanced analysis</p>
          </div>
        </div>
      </div>
    </div>
  );
}
