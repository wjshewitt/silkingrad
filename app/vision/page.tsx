"use client";

import { motion } from "framer-motion";
import { MapWidget } from "../../components/mapwidget";
import { GlassCard } from "../../components/glasscard";
import Header from "../../components/Header";
import { usePolygonStoreClient } from "../../lib/hooks/usePolygonStoreClient";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import MapControlsBox from "../../components/vision/MapControlsBox";
import SiteOverviewBox from "../../components/vision/SiteOverviewBox";
import MapStylesBox from "../../components/vision/MapStylesBox";
import ZoomControls from "../../components/vision/ZoomControls";
import { mapSources, type MapSource } from "../../components/MapStyleSelector";

export default function VisionPage() {
  const {
    boundaryPolygon,
    siteArea,
    sitePerimeter,
    polygons,
    startDrawing,
    mode,
    loadPolygonsFromBackend,
  } = usePolygonStoreClient();

  // Map style state
  const [currentMapStyle, setCurrentMapStyle] = useState<MapSource>(
    mapSources[0]
  ); // Default to satellite
  const [windowWidth, setWindowWidth] = useState(1200); // Default width

  // Get window width safely
  useEffect(() => {
    // Load persisted polygons from backend
    loadPolygonsFromBackend("default");

    const updateWidth = () => setWindowWidth(window.innerWidth);
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, [loadPolygonsFromBackend]);

  const handleMapStyleChange = useCallback((newMapSource: MapSource) => {
    setCurrentMapStyle(newMapSource);
    // MapWidget will automatically update via the mapStyle prop
  }, []);

  const getUiTone = useCallback((source: MapSource): "light" | "dark" => {
    return source.id === "osm-standard" || source.id === "carto-positron"
      ? "light"
      : "dark";
  }, []);

  // Keyboard shortcuts for map style switching
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Only handle shortcuts if no input element is focused
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }

      const key = e.key;
      if (key >= "1" && key <= "9") {
        const index = parseInt(key) - 1;
        if (index < mapSources.length) {
          e.preventDefault();
          handleMapStyleChange(mapSources[index]);
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleMapStyleChange]);

  // Sync fixed header width and left to match map container
  useEffect(() => {
    const headerEl = document.querySelector(
      ".vision-header"
    ) as HTMLElement | null;
    const mapEl = document.querySelector(
      ".vision-map-shell"
    ) as HTMLElement | null;
    if (!headerEl || !mapEl) return;

    const sync = () => {
      const rect = mapEl.getBoundingClientRect();
      headerEl.style.width = rect.width + "px";
      headerEl.style.left = rect.left + "px";
    };

    let raf = 0;
    const onScrollOrResize = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(sync);
    };

    window.addEventListener("resize", onScrollOrResize);
    window.addEventListener("scroll", onScrollOrResize);

    let ro: ResizeObserver | null = null;
    if (typeof window !== "undefined" && "ResizeObserver" in window) {
      ro = new ResizeObserver(onScrollOrResize);
      ro.observe(mapEl);
    }

    sync();

    return () => {
      window.removeEventListener("resize", onScrollOrResize);
      window.removeEventListener("scroll", onScrollOrResize);
      if (ro) ro.disconnect();
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div className="min-h-screen bg-cinema relative">
      {/* Navigation aligned to map width */}
      <div
        className="vision-header fixed top-4 z-50"
        role="banner"
        style={{ left: 0 }}
      >
        <Header
          className="w-full"
          rightItems={
            <li>
              <Link
                href="/"
                className="btn-glass rounded-xl px-4 py-2 text-white/90 hover:text-white hover:drop-shadow-[0_0_10px_rgba(0,212,255,0.6)]"
                aria-label="Back to Hub"
              >
                Hub
              </Link>
            </li>
          }
        />
      </div>

      {/* Prompt to designate a site when none exists */}
      {polygons.length === 0 && mode !== "draw" && (
        <div className="absolute top-24 left-1/2 -translate-x-1/2 z-40">
          <GlassCard
            tone={getUiTone(currentMapStyle)}
            className="px-4 py-2 flex items-center gap-3"
          >
            <span className="text-sm">Designate a site boundary to begin.</span>
            <button
              onClick={() => startDrawing()}
              className="btn-glass rounded-xl px-3 py-1 text-sm text-white/90 hover:text-white"
            >
              Start Drawing
            </button>
          </GlassCard>
        </div>
      )}

      {/* Full-screen map with rounded edges - Proper z-index for map interactions */}
      <div className="vision-map-shell absolute inset-4 rounded-[24px] overflow-hidden shadow-2xl z-10">
        <MapWidget
          mapStyle={currentMapStyle.style}
          mapStyleId={currentMapStyle.id}
          uiTone={getUiTone(currentMapStyle)}
        />
      </div>

      <SiteOverviewBox
        tone={getUiTone(currentMapStyle)}
        defaultPosition={{ x: 20, y: 120 }}
      />

      <MapControlsBox
        tone={getUiTone(currentMapStyle)}
        defaultPosition={{ x: 20, y: 380 }}
      />

      <MapStylesBox
        tone={getUiTone(currentMapStyle)}
        defaultPosition={{ x: windowWidth - 340, y: 120 }}
        currentStyleId={currentMapStyle.id}
        onStyleChange={handleMapStyleChange}
      />

      {/* Fixed zoom controls */}
      <ZoomControls tone={getUiTone(currentMapStyle)} />
    </div>
  );
}
