"use client";

import React from "react";
import { usePolygonStoreClient } from "../../lib/hooks/usePolygonStoreClient";
import { toBNG } from "@/lib/geo/projections";
import { formatNGR } from "@/lib/geo/osgrid";

export const PolygonEditorToolbar: React.FC = () => {
  const {
    mode,
    editSession,
    endEditSession,
    undoEdit,
    redoEdit,
    gridSnappingEnabled,
    setGridSnappingEnabled,
    gridSize,
    setGridSize,
    featureSnappingEnabled,
    setFeatureSnappingEnabled,
    siteArea,
    sitePerimeter,
    cursor,
    showExistingPolygons,
    setShowExistingPolygons,
    setMode,
  } = usePolygonStoreClient();

  if (mode !== "edit" || !editSession) return null;

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30">
      <div className="glass-card flex items-center gap-2 px-3 py-2 rounded-full">
        <button
          className="px-2 py-1 text-xs rounded bg-white/10 hover:bg-white/15"
          onClick={() => endEditSession(true)}
          aria-label="Save edits"
        >
          Save
        </button>
        <button
          className="px-2 py-1 text-xs rounded bg-white/10 hover:bg-white/15"
          onClick={() => endEditSession(false)}
          aria-label="Cancel edits"
        >
          Cancel
        </button>
        <div className="w-px h-4 bg-white/15 mx-1" />
        <button
          className="px-2 py-1 text-xs rounded bg-white/10 hover:bg-white/15"
          onClick={undoEdit}
          aria-label="Undo"
        >
          Undo
        </button>
        <button
          className="px-2 py-1 text-xs rounded bg-white/10 hover:bg-white/15"
          onClick={redoEdit}
          aria-label="Redo"
        >
          Redo
        </button>
        <div className="w-px h-4 bg-white/15 mx-1" />
        <label className="flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            className="accent-cyan-400"
            checked={gridSnappingEnabled}
            onChange={(e) => setGridSnappingEnabled(e.target.checked)}
          />
          Grid
        </label>
        <select
          value={gridSize}
          onChange={(e) => setGridSize(parseInt(e.target.value, 10))}
          className="text-xs bg-white/10 rounded px-2 py-1"
          aria-label="Grid size"
        >
          {[1, 5, 10, 25, 50].map((n) => (
            <option key={n} value={n}>
              {n} m
            </option>
          ))}
        </select>
        <label className="flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            className="accent-cyan-400"
            checked={featureSnappingEnabled}
            onChange={(e) => setFeatureSnappingEnabled(e.target.checked)}
          />
          Feature Snap
        </label>
        <label className="flex items-center gap-1 text-xs">
          <input
            type="checkbox"
            className="accent-cyan-400"
            checked={showExistingPolygons}
            onChange={(e) => setShowExistingPolygons(e.target.checked)}
          />
          Show All
        </label>
        <div className="w-px h-4 bg-white/15 mx-1" />
        <div className="text-xs opacity-80 whitespace-nowrap">
          {siteArea != null && <span>Area: {Math.round(siteArea)} m²</span>}
          {sitePerimeter != null && (
            <span className="ml-3">Perim: {Math.round(sitePerimeter)} m</span>
          )}
        </div>
        {cursor && (
          <div className="text-xs opacity-70 ml-3 whitespace-nowrap">
            {(() => {
              try {
                const { E, N } = toBNG([cursor.lng, cursor.lat]);
                return `${formatNGR(E, N, 3)}`;
              } catch {
                return `${cursor.lng.toFixed(5)}, ${cursor.lat.toFixed(5)}`;
              }
            })()}
          </div>
        )}
      </div>
    </div>
  );
};

export default PolygonEditorToolbar;
