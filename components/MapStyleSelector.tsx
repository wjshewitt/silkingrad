"use client";

import React, { useState, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { GlassCard } from "./glasscard";

export interface MapSource {
  id: string;
  name: string;
  description: string;
  category: "satellite" | "street" | "terrain";
  style: any; // MapLibre style object
  attribution: string;
  thumbnail?: string;
  isActive?: boolean;
}

// Free map sources configuration
export const mapSources: MapSource[] = [
  // Satellite & Imagery
  {
    id: "arcgis-satellite",
    name: "Satellite",
    description: "High-resolution satellite imagery",
    category: "satellite",
    attribution: "Tiles © Esri — Source: Esri, i-cubed, USDA, USGS",
    style: {
      version: 8,
      sources: {
        satellite: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
        },
      },
      layers: [
        {
          id: "satellite",
          type: "raster",
          source: "satellite",
        },
      ],
    },
  },
  {
    id: "arcgis-hybrid",
    name: "Hybrid",
    description: "Satellite with street labels",
    category: "satellite",
    attribution: "Tiles © Esri — Source: Esri, i-cubed, USDA, USGS",
    style: {
      version: 8,
      sources: {
        satellite: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
        },
        labels: {
          type: "raster",
          tiles: [
            "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
          ],
          tileSize: 256,
        },
      },
      layers: [
        {
          id: "satellite",
          type: "raster",
          source: "satellite",
        },
        {
          id: "labels",
          type: "raster",
          source: "labels",
        },
      ],
    },
  },

  // Street Maps
  {
    id: "osm-standard",
    name: "OpenStreetMap",
    description: "Community-driven world map",
    category: "street",
    attribution: "© OpenStreetMap contributors",
    style: {
      version: 8,
      sources: {
        osm: {
          type: "raster",
          tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          maxzoom: 18,
        },
      },
      layers: [
        {
          id: "osm",
          type: "raster",
          source: "osm",
        },
      ],
    },
  },
  {
    id: "carto-positron",
    name: "Light Streets",
    description: "Clean, light street map",
    category: "street",
    attribution: "© CARTO, © OpenStreetMap contributors",
    style: {
      version: 8,
      sources: {
        carto: {
          type: "raster",
          tiles: [
            "https://cartodb-basemaps-a.global.ssl.fastly.net/light_all/{z}/{x}/{y}.png",
          ],
          tileSize: 256,
        },
      },
      layers: [
        {
          id: "carto-positron",
          type: "raster",
          source: "carto",
        },
      ],
    },
  },

  // Terrain
  {
    id: "stamen-terrain",
    name: "Terrain",
    description: "Topographic with hill shading",
    category: "terrain",
    attribution:
      "Map tiles by Stamen Design, CC BY 3.0 — Map data © OpenStreetMap contributors",
    style: {
      version: 8,
      sources: {
        stamen: {
          type: "raster",
          tiles: [
            "https://stamen-tiles.a.ssl.fastly.net/terrain/{z}/{x}/{y}.png",
          ],
          tileSize: 256,
        },
      },
      layers: [
        {
          id: "stamen-terrain",
          type: "raster",
          source: "stamen",
        },
      ],
    },
  },
  {
    id: "opentopomap",
    name: "Topographic",
    description: "Detailed topographic map",
    category: "terrain",
    attribution: "© OpenTopoMap contributors",
    style: {
      version: 8,
      sources: {
        topo: {
          type: "raster",
          tiles: ["https://tile.opentopomap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          maxzoom: 17,
        },
      },
      layers: [
        {
          id: "opentopomap",
          type: "raster",
          source: "topo",
        },
      ],
    },
  },
];

interface MapStyleSelectorProps {
  currentStyleId?: string;
  onStyleChange: (mapSource: MapSource) => void;
  className?: string;
  tone?: "light" | "dark";
}

export const MapStyleSelector: React.FC<MapStyleSelectorProps> = ({
  currentStyleId = "arcgis-satellite",
  onStyleChange,
  className = "",
  tone,
}) => {
  const [activeFilter, setActiveFilter] =
    useState<MapSource["category"] | "all">("all");

  const filteredSources = useMemo(() => {
    return activeFilter === "all"
      ? mapSources
      : mapSources.filter((s) => s.category === activeFilter);
  }, [activeFilter]);

  const [page, setPage] = useState(0);
  const pageSize = 6; // 2x3 grid
  const totalPages = Math.max(1, Math.ceil(filteredSources.length / pageSize));
  const pageItems = filteredSources.slice(
    page * pageSize,
    page * pageSize + pageSize
  );

  const handleStyleSelect = useCallback(
    (source: MapSource) => {
      onStyleChange(source);
    },
    [onStyleChange]
  );

  return (
    <GlassCard tone={tone} className={`p-4 ${className}`}>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium">Map Styles</h3>
          <div className="flex gap-1">
            {["all", "satellite", "street", "terrain"].map((f) => (
              <button
                key={f}
                onClick={() => {
                  setActiveFilter(f as any);
                  setPage(0);
                }}
                className={`px-2 py-1 rounded-none text-xs transition-colors ${
                  activeFilter === f
                    ? "bg-electric text-white"
                    : "bg-black/10 dark:bg-white/10"
                }`}
                aria-pressed={activeFilter === f}
              >
                {f === "all"
                  ? "All"
                  : f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="grid grid-cols-2 gap-2">
          {pageItems.map((source) => (
            <motion.button
              key={source.id}
              onClick={() => handleStyleSelect(source)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleStyleSelect(source);
                }
              }}
              role="button"
              aria-label={`Select ${source.name} map style`}
              className={`p-3 rounded-none text-left border transition-all ${
                currentStyleId === source.id
                  ? "bg-electric/20 border-electric/50"
                  : "bg-white/5 border-white/10 hover:bg-white/10 hover:border-white/20"
              }`}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              <div className="space-y-1">
                <div className="font-medium text-sm flex items-center gap-2">
                  {source.name}
                  {currentStyleId === source.id && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-none bg-electric text-white">Active</span>
                  )}
                </div>
                <div className="text-xs opacity-70 line-clamp-1">
                  {source.description}
                </div>
              </div>
            </motion.button>
          ))}
        </div>

        {/* Pager */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between">
            <button
              className="px-2 py-1 text-xs rounded-none bg-white/10 hover:bg-white/20"
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              disabled={page === 0}
            >
              ◀
            </button>
            <div className="text-xs opacity-70">
              Page {page + 1} / {totalPages}
            </div>
            <button
              className="px-2 py-1 text-xs rounded-none bg-white/10 hover:bg-white/20"
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              disabled={page >= totalPages - 1}
            >
              ▶
            </button>
          </div>
        )}

        {/* Quick Switch Shortcuts */}
        <div className="pt-2 border-t border-white/10">
          <div className="text-xs opacity-60 mb-2">
            Quick Switch: 1-9 keys
          </div>
          <div className="flex gap-1">
            {mapSources.slice(0, 3).map((source, index) => (
              <button
                key={source.id}
                onClick={() => handleStyleSelect(source)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleStyleSelect(source);
                  }
                }}
                role="button"
                aria-label={`Quick switch to ${source.name} with key ${
                  index + 1
                }`}
                className={`w-6 h-6 rounded-none text-xs font-mono transition-all ${
                  currentStyleId === source.id
                    ? "bg-electric text-white"
                    : "bg-white/10 hover:bg-white/20"
                }`}
                title={source.name}
              >
                {index + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
    </GlassCard>
  );
};
