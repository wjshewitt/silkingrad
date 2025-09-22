"use client";
import React, { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePolygonStoreClient } from "../lib/hooks/usePolygonStoreClient";

interface DistanceMeasurementProps {
  mapContainer: HTMLDivElement | null;
  map?: any; // maplibregl.Map instance
}

export const DistanceMeasurement: React.FC<DistanceMeasurementProps> = ({
  mapContainer,
  map,
}) => {
  const { mode, drawCoords, drawDistance, cursor } = usePolygonStoreClient();
  const [position, setPosition] = useState<{ x: number; y: number } | null>(
    null
  );
  const containerRef = useRef<HTMLDivElement>(null);

  // Update position based on cursor coordinates
  useEffect(() => {
    if (
      !mapContainer ||
      !cursor ||
      mode !== "draw" ||
      drawCoords.length === 0
    ) {
      setPosition(null);
      return;
    }

    if (map && map.project) {
      // Use map's project method to convert coordinates to container pixels
      const pixelPosition = map.project([cursor.lng, cursor.lat]);

      setPosition({
        x: pixelPosition.x + 15, // Offset to the right of cursor
        y: pixelPosition.y - 35, // Offset above cursor
      });
    } else {
      // Fallback: use mouse movement tracking
      const handleMouseMove = (e: MouseEvent) => {
        if (mode === "draw" && drawCoords.length > 0) {
          const rect = mapContainer.getBoundingClientRect();
          setPosition({
            x: e.clientX - rect.left + 15,
            y: e.clientY - rect.top - 35,
          });
        }
      };

      mapContainer.addEventListener("mousemove", handleMouseMove);

      return () => {
        mapContainer.removeEventListener("mousemove", handleMouseMove);
      };
    }
  }, [mapContainer, map, mode, drawCoords, cursor]);

  if (!position || mode !== "draw" || drawCoords.length === 0) {
    return null;
  }

  return (
    <AnimatePresence>
      <motion.div
        ref={containerRef}
        initial={{ opacity: 0, scale: 0.8, y: -10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.8, y: -10 }}
        className="absolute pointer-events-none z-50"
        style={{
          left: position.x,
          top: position.y,
        }}
      >
        <div className="glass-card rounded-lg px-3 py-2 shadow-lg border border-white/20 backdrop-blur-xl">
          <div className="flex items-center gap-2">
            <div className="text-xs text-white/60">Distance:</div>
            <div className="text-sm font-semibold text-electric tabular-nums">
              {drawDistance ? `${drawDistance.toFixed(1)}m` : "Calculating..."}
            </div>
            {drawCoords.length > 1 && (
              <div className="text-xs text-white/50">
                ({drawCoords.length} pts)
              </div>
            )}
          </div>
          {drawCoords.length >= 3 && (
            <div className="mt-1 text-xs text-white/40">
              Double-click to complete
            </div>
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
};
