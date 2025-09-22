"use client";

import React, { useCallback, useMemo, useState } from "react";
import LiquidGlassPanel from "../panels/LiquidGlassPanel";
import PanelSection from "../panels/PanelSection";
import GlassButton from "../panels/GlassButton";
import { mapSources, type MapSource } from "../MapStyleSelector";

type Tone = "light" | "dark";

interface MapStylesBoxProps {
  tone?: Tone;
  defaultPosition: { x: number; y: number };
  currentStyleId: string;
  onStyleChange: (source: MapSource) => void;
}

export const MapStylesBox: React.FC<MapStylesBoxProps> = ({
  tone,
  defaultPosition,
  currentStyleId,
  onStyleChange,
}) => {
  const [activeFilter, setActiveFilter] = useState<MapSource["category"] | "all">("all");
  const filtered = useMemo(
    () => (activeFilter === "all" ? mapSources : mapSources.filter((s) => s.category === activeFilter)),
    [activeFilter]
  );
  const pageSize = 6;
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice(page * pageSize, page * pageSize + pageSize);

  const select = useCallback((s: MapSource) => onStyleChange(s), [onStyleChange]);

  return (
    <LiquidGlassPanel
      id="map-styles"
      title="Map Styles"
      tone={tone}
      defaultPosition={defaultPosition}
      defaultSize={{ width: 360, height: 340 }}
      minWidth={360}
      minHeight={260}
      maxWidth={520}
      maxHeight={720}
      className="z-30"
    >
      <PanelSection>
        <div className="flex items-center justify-between">
          <div className="text-sm font-medium">Styles</div>
          <div className="flex gap-1">
            {["all", "satellite", "street", "terrain"].map((f) => (
              <button
                key={f}
                onClick={() => {
                  setActiveFilter(f as any);
                  setPage(0);
                }}
                className={`px-2 py-1 text-xs rounded-none ${
                  activeFilter === f ? "bg-electric text-white" : tone === "light" ? "bg-black/10" : "bg-white/10"
                }`}
                aria-pressed={activeFilter === f}
              >
                {f === "all" ? "All" : (f as string).charAt(0).toUpperCase() + (f as string).slice(1)}
              </button>
            ))}
          </div>
        </div>
      </PanelSection>

      <PanelSection divideTop>
        <div className="grid grid-cols-2 gap-2">
          {pageItems.map((source) => (
            <button
              key={source.id}
              onClick={() => select(source)}
              className={`p-3 text-left border rounded-none transition-all ${
                currentStyleId === source.id
                  ? "bg-electric/20 border-electric/50"
                  : tone === "light"
                  ? "bg-black/5 border-black/10 hover:bg-black/10"
                  : "bg-white/5 border-white/10 hover:bg-white/10"
              }`}
              aria-label={`Select ${source.name} map style`}
            >
              <div className="space-y-1">
                <div className="font-medium text-sm flex items-center gap-2">
                  {source.name}
                  {currentStyleId === source.id && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-none bg-electric text-white">Active</span>
                  )}
                </div>
                <div className="text-xs opacity-70 line-clamp-1">{source.description}</div>
              </div>
            </button>
          ))}
        </div>
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-2">
            <button
              className="px-2 py-1 text-xs rounded-none bg-white/10 hover:bg-white/20 disabled:opacity-50"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
            >
              ◀
            </button>
            <div className="text-xs opacity-70">Page {page + 1} / {totalPages}</div>
            <button
              className="px-2 py-1 text-xs rounded-none bg-white/10 hover:bg-white/20 disabled:opacity-50"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
            >
              ▶
            </button>
          </div>
        )}
      </PanelSection>

      <PanelSection title="Quick Switch" divideTop>
        <div className="flex gap-1">
          {mapSources.slice(0, 3).map((s, i) => (
            <button
              key={s.id}
              onClick={() => select(s)}
              aria-label={`Quick switch to ${s.name} with key ${i + 1}`}
              className={`w-6 h-6 text-xs font-mono rounded-none ${
                currentStyleId === s.id ? "bg-electric text-white" : "bg-white/10 hover:bg-white/20"
              }`}
              title={s.name}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </PanelSection>
    </LiquidGlassPanel>
  );
};

export default MapStylesBox;
