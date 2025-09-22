"use client";

import React, { useEffect, useMemo, useState } from "react";
import LiquidGlassPanel from "../panels/LiquidGlassPanel";
import PanelSection from "../panels/PanelSection";
import GlassButton from "../panels/GlassButton";
import { usePolygonStoreClient } from "../../lib/hooks/usePolygonStoreClient";

type Tone = "light" | "dark";

interface MapControlsBoxProps {
  tone?: Tone;
  defaultPosition: { x: number; y: number };
}

export const MapControlsBox: React.FC<MapControlsBoxProps> = ({
  tone,
  defaultPosition,
}) => {
  const {
    polygons,
    boundaryPolygon,
    selectedPolygonId,
    setSelectedPolygonId,
    startDrawing,
    setMode,
    startEditSession,
    deletePolygon,
    mode,
    siteArea,
    reshapeActive,
    setReshapeActive,
  } = usePolygonStoreClient();

  const [isEditExpanded, setIsEditExpanded] = useState(false);

  useEffect(() => {
    if (selectedPolygonId !== null && polygons.length > 0) {
      setIsEditExpanded(true);
      startEditSession(selectedPolygonId);
    }
  }, [selectedPolygonId, polygons.length, startEditSession]);

  const hasBoundary = !!boundaryPolygon;
  const canEdit = hasBoundary;

  const metrics = useMemo(() => {
    const areaLabel = siteArea ? `${(siteArea / 10000).toFixed(2)} ha` : "—";
    return { areaLabel };
  }, [siteArea]);

  return (
    <LiquidGlassPanel
      id="map-controls"
      title="Map Controls"
      tone={tone}
      defaultPosition={defaultPosition}
      defaultSize={{ width: 360, height: 280 }}
      minWidth={360}
      minHeight={240}
      maxWidth={720}
      maxHeight={720}
      className="z-30"
    >
      <PanelSection>
        <div className="flex flex-col gap-1">
          <GlassButton tone={tone} onClick={startDrawing}>
            Draw Boundary
          </GlassButton>
          <GlassButton tone={tone} onClick={() => setMode("view")}>
            View Mode
          </GlassButton>
          {hasBoundary && (
            <GlassButton
              tone={tone}
              aria-pressed={isEditExpanded}
              onClick={() => {
                // Ensure a target polygon is selected; default to most recent
                let targetId = selectedPolygonId;
                if (targetId === null && polygons.length > 0) {
                  targetId = polygons.length - 1;
                  setSelectedPolygonId(targetId);
                }
                if (targetId !== null) {
                  startEditSession(targetId);
                }
                setIsEditExpanded((v) => !v);
              }}
            >
              {isEditExpanded ? "Exit Edit" : "Edit Boundary"}
            </GlassButton>
          )}
        </div>
      </PanelSection>

      <PanelSection title="Boundary" divideTop>
        {hasBoundary ? (
          <div
            role="list"
            aria-label="Boundary"
            className="flex flex-col gap-1"
          >
            <GlassButton
              tone={tone}
              onClick={() => {
                // Focus single boundary
                let targetId = selectedPolygonId;
                if (targetId === null && polygons.length > 0) {
                  targetId = polygons.length - 1;
                  setSelectedPolygonId(targetId);
                }
                if (targetId !== null) {
                  startEditSession(targetId);
                  setIsEditExpanded(true);
                }
              }}
              aria-current={selectedPolygonId !== null}
              className={
                selectedPolygonId !== null ? "ring-1 ring-electric/50" : ""
              }
            >
              Site Boundary
            </GlassButton>
          </div>
        ) : (
          <div className="text-xs opacity-70">No boundary yet.</div>
        )}
      </PanelSection>

      {isEditExpanded && hasBoundary && (
        <PanelSection title="Editing" divideTop>
          <div className="text-xs opacity-70 space-y-1 mb-2">
            <div>• Drag vertices to reshape</div>
            <div>• Click edges to add vertices</div>
            <div>• Right-click vertices to delete</div>
            <div>• Ctrl+S: Save, Esc: Cancel</div>
          </div>
          <div className="flex gap-1">
            <GlassButton
              tone={tone}
              aria-pressed={reshapeActive}
              onClick={() => {
                if (!reshapeActive) {
                  let targetId = selectedPolygonId;
                  if (targetId === null && polygons.length > 0) {
                    targetId = polygons.length - 1;
                    setSelectedPolygonId(targetId);
                  }
                  if (targetId !== null) {
                    startEditSession(targetId);
                    setMode("edit");
                    setReshapeActive(true);
                  }
                } else {
                  setReshapeActive(false);
                }
              }}
              className={reshapeActive ? "bg-electric/30 text-white" : ""}
            >
              {reshapeActive ? "Reshape: On" : "Reshape"}
            </GlassButton>
            <GlassButton
              tone={tone}
              variant="danger"
              onClick={() => {
                if (selectedPolygonId !== null)
                  deletePolygon(selectedPolygonId);
                setIsEditExpanded(false);
                setMode("view");
                setReshapeActive(false);
              }}
            >
              Delete Boundary
            </GlassButton>
          </div>
        </PanelSection>
      )}
    </LiquidGlassPanel>
  );
};

export default MapControlsBox;
