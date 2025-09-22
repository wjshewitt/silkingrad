"use client";

import React, { useState, useEffect } from "react";
import { GlassCard } from "./glasscard";
import { usePolygonStoreClient } from "../lib/hooks/usePolygonStoreClient";

interface VisionControlsPanelProps {
  polygons: any[];
  tone?: "light" | "dark";
}

export const VisionControlsPanel: React.FC<VisionControlsPanelProps> = ({
  polygons,
  tone,
}) => {
  const [isEditExpanded, setIsEditExpanded] = useState(false);
  const {
    startDrawing,
    setMode,
    deletePolygon,
    selectedPolygonId,
    startEditSession,
    fitToPolygon,
    gridSnappingEnabled,
    gridSize,
    setGridSnappingEnabled,
    setGridSize,
    setReshapeActive,
  } = usePolygonStoreClient();

  // Auto-trigger edit mode when a boundary is selected
  useEffect(() => {
    if (selectedPolygonId !== null && polygons.length > 0) {
      setIsEditExpanded(true);
      startEditSession(selectedPolygonId);
      setReshapeActive(true); // Immediately show vertices
      // Jump camera to the selected polygon
      fitToPolygon(selectedPolygonId);
    }
  }, [
    selectedPolygonId,
    polygons.length,
    startEditSession,
    fitToPolygon,
    setReshapeActive,
  ]);

  const handleEditClick = () => {
    if (polygons.length > 0) {
      setIsEditExpanded(!isEditExpanded);
      if (!isEditExpanded && selectedPolygonId !== null) {
        startEditSession(selectedPolygonId);
        setReshapeActive(true); // Immediately show vertices
        // Jump camera to the selected polygon when entering edit mode
        fitToPolygon(selectedPolygonId);
      } else if (isEditExpanded) {
        setReshapeActive(false); // Hide vertices when exiting edit mode
      }
    }
  };

  const handleDeleteClick = () => {
    if (selectedPolygonId !== null) {
      deletePolygon(selectedPolygonId);
      setMode("view");
      setIsEditExpanded(false);
    }
  };

  const subtleBg =
    tone === "light"
      ? "bg-black/10 hover:bg-black/15"
      : "bg-white/10 hover:bg-white/20";

  return (
    <div className="flex flex-col gap-2">
      <GlassCard tone={tone} className="p-3">
        <div className="text-xs opacity-70 mb-1">Controls</div>
        <div className="flex flex-col gap-1">
          <button
            onClick={() => {
              const { startDrawing } = usePolygonStoreClient.getState();
              startDrawing();
            }}
            className={`px-3 py-1 text-xs text-left ${subtleBg} rounded-none`}
          >
            Draw Polygon
          </button>
          <button
            onClick={() => {
              const { setMode } = usePolygonStoreClient.getState();
              setMode("view");
            }}
            className={`px-3 py-1 text-xs text-left ${subtleBg} rounded-none`}
          >
            View Mode
          </button>
          {polygons.length > 0 && (
            <button
              onClick={handleEditClick}
              className={`px-3 py-1 text-xs text-left ${
                isEditExpanded ? "bg-electric text-white" : subtleBg
              } rounded-none`}
            >
              {isEditExpanded ? "Exit Edit" : "Edit Boundary"}
            </button>
          )}
          {isEditExpanded && polygons.length > 0 && (
            <div className="mt-2 pt-2 border-t border-white/10">
              <button
                onClick={handleDeleteClick}
                className="px-3 py-1 text-xs text-left bg-red-500/20 text-red-400 hover:bg-red-500/30 w-full rounded-none"
              >
                Delete Boundary
              </button>
              <div className="text-xs opacity-70 mt-2 space-y-1">
                <div>• Drag white vertices to reshape</div>
                <div>• Click dots to add vertices</div>
                <div>• Right-click vertices to delete</div>
                <div>• Ctrl+S: Save, Esc: Cancel</div>
              </div>
            </div>
          )}
        </div>
      </GlassCard>

      {/* Grid Snapping Controls */}
      <GlassCard tone={tone} className="p-3">
        <div className="text-xs opacity-70 mb-1">Grid Snapping</div>
        <div className="flex flex-col gap-1">
          <label className="flex items-center gap-2 text-xs">
            <input
              type="checkbox"
              checked={gridSnappingEnabled}
              onChange={(e) => setGridSnappingEnabled(e.target.checked)}
              className="w-3 h-3 rounded border-white/20 bg-white/10 text-electric focus:ring-electric focus:ring-1"
            />
            <span>Enable Grid Snapping</span>
          </label>

          {gridSnappingEnabled && (
            <div className="mt-2 space-y-2">
              <div className="text-xs opacity-70">Grid Size</div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min="1"
                  max="50"
                  value={gridSize}
                  onChange={(e) => setGridSize(parseInt(e.target.value))}
                  className="flex-1 h-2 bg-white/20 rounded appearance-none cursor-pointer
                    [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-4 [&::-webkit-slider-thumb]:w-4
                    [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-electric
                    [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-white
                    [&::-moz-range-thumb]:h-4 [&::-moz-range-thumb]:w-4 [&::-moz-range-thumb]:rounded-full
                    [&::-moz-range-thumb]:bg-electric [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-white
                    [&::-moz-range-thumb]:border-none"
                  style={{
                    background: `linear-gradient(to right, #00D4FF 0%, #00D4FF ${
                      ((gridSize - 1) / 49) * 100
                    }%, rgba(255,255,255,0.2) ${
                      ((gridSize - 1) / 49) * 100
                    }%, rgba(255,255,255,0.2) 100%)`,
                  }}
                />
                <span className="text-xs min-w-[3rem] text-right">
                  {gridSize}m
                </span>
              </div>
              <div className="text-xs opacity-60">
                Vertices snap to {gridSize}m grid points
              </div>
            </div>
          )}
        </div>
      </GlassCard>
    </div>
  );
};
