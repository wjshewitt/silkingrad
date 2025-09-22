"use client";

import React from "react";
import LiquidGlassPanel from "../panels/LiquidGlassPanel";
import PanelSection from "../panels/PanelSection";
import GlassButton from "../panels/GlassButton";
import { usePolygonStoreClient } from "../../lib/hooks/usePolygonStoreClient";

type Tone = "light" | "dark";

interface SiteOverviewBoxProps {
  tone?: Tone;
  defaultPosition: { x: number; y: number };
}

export const SiteOverviewBox: React.FC<SiteOverviewBoxProps> = ({
  tone,
  defaultPosition,
}) => {
  const { polygons, siteArea, sitePerimeter, startDrawing, mode } =
    usePolygonStoreClient();
  const hasPolygons = polygons.length > 0;

  const statusLabel =
    mode === "view"
      ? "Complete"
      : mode === "draw"
      ? "Drawing…"
      : mode === "edit"
      ? "Editing"
      : "Ready";

  return (
    <LiquidGlassPanel
      id="site-overview"
      title="Site Overview"
      tone={tone}
      defaultPosition={defaultPosition}
      defaultSize={{ width: 360, height: 260 }}
      minWidth={360}
      minHeight={220}
      maxWidth={480}
      maxHeight={420}
      className="z-30"
    >
      {!hasPolygons ? (
        <PanelSection>
          <div className="space-y-3">
            <div className="text-sm opacity-70">No boundary drawn yet</div>
            <GlassButton
              tone={tone}
              variant="primary"
              className="w-full"
              onClick={startDrawing}
            >
              Start Drawing
            </GlassButton>
          </div>
        </PanelSection>
      ) : (
        <PanelSection>
          <div className="grid grid-cols-2 gap-3">
            <div className="glass-card bg-white/5 p-3 rounded-none">
              <div className="text-xs opacity-70 mb-1">Area</div>
              <div className="text-lg font-semibold">
                {siteArea ? `${(siteArea / 10000).toFixed(2)} ha` : "—"}
              </div>
            </div>
            <div className="glass-card bg-white/5 p-3 rounded-none">
              <div className="text-xs opacity-70 mb-1">Perimeter</div>
              <div className="text-lg font-semibold">
                {sitePerimeter ? `${sitePerimeter.toFixed(0)}m` : "—"}
              </div>
            </div>
            <div className="glass-card bg-white/5 p-3 rounded-none">
              <div className="text-xs opacity-70 mb-1">Boundary Status</div>
              <div className="text-sm font-medium">{statusLabel}</div>
            </div>
          </div>
        </PanelSection>
      )}
    </LiquidGlassPanel>
  );
};

export default SiteOverviewBox;
