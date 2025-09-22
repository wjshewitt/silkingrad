"use client";

import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { GlassCard } from "./glasscard";
import { usePolygonStoreClient } from "../lib/hooks/usePolygonStoreClient";

interface MetricCardProps {
  title: string;
  value: string;
  unit?: string;
  icon?: React.ReactNode;
}

const MetricCard: React.FC<MetricCardProps> = ({
  title,
  value,
  unit,
  icon,
}) => {
  return (
    <div className="glass-card rounded-lg p-3 flex items-center gap-3">
      {icon && <div className="text-electric flex-shrink-0">{icon}</div>}
      <div className="flex-1 min-w-0">
        <div className="text-xs text-white/60 truncate">{title}</div>
        <div className="flex items-baseline gap-1">
          <span className="text-lg font-semibold text-white truncate">
            {value}
          </span>
          {unit && (
            <span className="text-sm text-white/60 flex-shrink-0">{unit}</span>
          )}
        </div>
      </div>
    </div>
  );
};

interface ElevationProfileProps {
  elevationData: {
    min: number;
    max: number;
    avg: number;
    steepness: number;
    profile?: number[];
  };
}

const ElevationProfile: React.FC<ElevationProfileProps> = ({
  elevationData,
}) => {
  const [showDetails, setShowDetails] = useState(false);

  // Generate a sample elevation profile if not provided
  const elevationProfile = elevationData.profile || [
    45, 48, 52, 58, 62, 65, 68, 70, 72, 75, 78, 80, 82, 83, 85, 87, 85, 82, 78,
    75, 70, 65, 60, 55, 50, 45,
  ];

  const minElev = elevationData.min;
  const maxElev = elevationData.max;
  const range = maxElev - minElev;

  return (
    <div className="mt-3">
      <div
        className="flex items-center justify-between cursor-pointer"
        onClick={() => setShowDetails(!showDetails)}
      >
        <h4 className="text-sm font-medium text-white">Elevation Profile</h4>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          className={`text-white/60 transition-transform ${
            showDetails ? "rotate-180" : ""
          }`}
        >
          <path
            d="M19 9L12 16L5 9"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      <AnimatePresence>
        {showDetails && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-2 relative h-24 glass-card rounded-lg p-2">
              <svg
                width="100%"
                height="100%"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                {/* Grid lines */}
                <line
                  x1="0"
                  y1="25"
                  x2="100"
                  y2="25"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="0.5"
                />
                <line
                  x1="0"
                  y1="50"
                  x2="100"
                  y2="50"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="0.5"
                />
                <line
                  x1="0"
                  y1="75"
                  x2="100"
                  y2="75"
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="0.5"
                />

                {/* Elevation line */}
                <polyline
                  points={elevationProfile
                    .map((elev, i) => {
                      const x = (i / (elevationProfile.length - 1)) * 100;
                      const y = 100 - ((elev - minElev) / range) * 80 - 10;
                      return `${x},${y}`;
                    })
                    .join(" ")}
                  fill="none"
                  stroke="#00D4FF"
                  strokeWidth="2"
                />

                {/* Fill area under curve */}
                <polygon
                  points={`${elevationProfile
                    .map((elev, i) => {
                      const x = (i / (elevationProfile.length - 1)) * 100;
                      const y = 100 - ((elev - minElev) / range) * 80 - 10;
                      return `${x},${y}`;
                    })
                    .join(" ")} 100,100 0,100`}
                  fill="url(#elevationGradient)"
                  opacity="0.3"
                />

                <defs>
                  <linearGradient
                    id="elevationGradient"
                    x1="0%"
                    y1="0%"
                    x2="0%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="#00D4FF" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#00D4FF" stopOpacity="0" />
                  </linearGradient>
                </defs>
              </svg>

              {/* Labels */}
              <div className="absolute left-2 top-2 text-xs text-white/60">
                {maxElev.toFixed(0)}m
              </div>
              <div className="absolute left-2 bottom-2 text-xs text-white/60">
                {minElev.toFixed(0)}m
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="text-center">
                <div className="text-xs text-white/60">Average Slope</div>
                <div className="text-sm font-semibold text-white">
                  {elevationData.steepness.toFixed(1)}%
                </div>
              </div>
              <div className="text-center">
                <div className="text-xs text-white/60">Elevation Range</div>
                <div className="text-sm font-semibold text-white">
                  {(elevationData.max - elevationData.min).toFixed(0)}m
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export const KeyMetrics: React.FC<{
  area: number | null;
  perimeter: number | null;
  elevationData: {
    min: number;
    max: number;
    avg: number;
    steepness: number;
    profile?: number[];
  };
  coordinates?: {
    center: [number, number];
    bounds: [[number, number], [number, number]];
  };
}> = ({ area, perimeter, elevationData, coordinates }) => {
  const [showDistanceDetails, setShowDistanceDetails] = useState(false);
  const {
    mode,
    drawDistance,
    drawCoords,
    boundaryPolygon,
    sitePerimeter,
    polygonDistances,
    polygonPerimeters,
  } = usePolygonStoreClient();

  // Calculate derived metrics
  const areaSqm = area ?? null;
  const areaHectares = area ? area / 10000 : null;

  return (
    <GlassCard className="p-6">
      <h3 className="text-lg font-semibold text-white mb-4">Site Analysis</h3>

      <div className="grid grid-cols-2 gap-3">
        {/* Area Metrics */}
        <MetricCard
          title="Site Area"
          value={areaSqm ? areaSqm.toFixed(0) : "--"}
          unit="m²"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <rect
                x="3"
                y="3"
                width="18"
                height="18"
                rx="2"
                stroke="currentColor"
                strokeWidth="2"
              />
            </svg>
          }
        />

        <MetricCard
          title="Site Area"
          value={areaHectares ? areaHectares.toFixed(2) : "--"}
          unit="ha"
        />

        {/* Perimeter with dropdown */}
        <div className="relative">
          <MetricCard
            title="Perimeter"
            value={perimeter ? perimeter.toFixed(0) : "--"}
            unit="m"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M3 12L7 8L12 12L17 8L21 12"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            }
          />
          {(perimeter || (mode === "draw" && drawDistance)) && (
            <button
              onClick={() => setShowDistanceDetails(!showDistanceDetails)}
              className="absolute top-2 right-2 text-xs text-electric hover:text-electric/80 transition-colors"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path
                  d="M19 9L12 16L5 9"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          )}
        </div>

        {/* Distance Details Dropdown */}
        <AnimatePresence>
          {showDistanceDetails && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="col-span-2 overflow-hidden"
            >
              <div className="glass-card rounded-lg p-3 mt-2 space-y-2">
                <h5 className="text-xs font-medium text-white/80 uppercase tracking-wide">
                  Distance Details
                </h5>

                {/* Current drawing distance */}
                {mode === "draw" && drawDistance && (
                  <div className="flex justify-between items-center py-1">
                    <span className="text-xs text-white/60">Current Path:</span>
                    <span className="text-sm font-medium text-electric">
                      {drawDistance.toFixed(1)}m
                    </span>
                  </div>
                )}

                {/* Completed perimeter */}
                {sitePerimeter && boundaryPolygon && (
                  <div className="flex justify-between items-center py-1">
                    <span className="text-xs text-white/60">
                      Total Perimeter:
                    </span>
                    <span className="text-sm font-medium text-electric">
                      {sitePerimeter.toFixed(1)}m
                    </span>
                  </div>
                )}

                {/* Number of points */}
                {drawCoords.length > 0 && (
                  <div className="flex justify-between items-center py-1">
                    <span className="text-xs text-white/60">
                      Points Placed:
                    </span>
                    <span className="text-sm font-medium text-white">
                      {drawCoords.length}
                    </span>
                  </div>
                )}

                {/* Estimated completion */}
                {mode === "draw" && drawCoords.length >= 3 && drawDistance && (
                  <div className="pt-2 mt-2 border-t border-white/10">
                    <div className="text-xs text-white/60 mb-1">
                      Estimated total perimeter:
                    </div>
                    <div className="text-sm font-medium text-azure">
                      {(drawDistance * 1.2).toFixed(1)}m
                      <span className="text-xs text-white/40 ml-1">
                        (approx)
                      </span>
                    </div>
                  </div>
                )}

                {/* Drawing tip */}
                {mode === "draw" && (
                  <div className="pt-2 mt-2 border-t border-white/10">
                    <div className="text-xs text-white/40 italic">
                      Tip: Double-click to complete the polygon
                    </div>
                  </div>
                )}

                {/* Polygon distances */}
                {polygonDistances.length > 0 && (
                  <div className="pt-2 mt-2 border-t border-white/10">
                    <h5 className="text-xs font-medium text-white/80 uppercase tracking-wide mb-2">
                      Inter-Polygon Distances
                    </h5>

                    {/* Summary stats */}
                    <div className="grid grid-cols-1 gap-2 mb-3">
                      <div className="glass-card rounded p-2 text-center">
                        <div className="text-xs text-white/60">Connections</div>
                        <div className="text-lg font-semibold text-azure">
                          {polygonDistances.length}
                        </div>
                      </div>
                    </div>

                    {/* Individual distances */}
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {polygonDistances.map((dist, index) => (
                        <div
                          key={index}
                          className="flex justify-between items-center py-1 px-2 rounded bg-white/5 hover:bg-white/10 transition-colors"
                        >
                          <span className="text-xs text-white/70 flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-electric"></span>
                            Site {dist.fromPolygonId + 1} ↔ Site{" "}
                            {dist.toPolygonId + 1}
                          </span>
                          <span className="text-sm font-medium text-white">
                            {dist.distance.toFixed(1)}m
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Distance statistics */}
                    <div className="mt-3 pt-2 border-t border-white/10 grid grid-cols-3 gap-2">
                      <div className="text-center">
                        <div className="text-xs text-white/60">Minimum</div>
                        <div className="text-sm font-semibold text-green-400">
                          {Math.min(
                            ...polygonDistances.map((d) => d.distance)
                          ).toFixed(1)}
                          m
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-xs text-white/60">Maximum</div>
                        <div className="text-sm font-semibold text-red-400">
                          {Math.max(
                            ...polygonDistances.map((d) => d.distance)
                          ).toFixed(1)}
                          m
                        </div>
                      </div>
                      <div className="text-center">
                        <div className="text-xs text-white/60">Average</div>
                        <div className="text-sm font-semibold text-electric">
                          {(
                            polygonDistances.reduce(
                              (sum, d) => sum + d.distance,
                              0
                            ) / polygonDistances.length
                          ).toFixed(1)}
                          m
                        </div>
                      </div>
                    </div>

                    {/* Total perimeter of all polygons */}
                    <div className="mt-3 pt-2 border-t border-white/10">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-white/60 font-medium">
                          Combined Perimeter:
                        </span>
                        <span className="text-sm font-semibold text-electric">
                          {polygonPerimeters.length > 0
                            ? polygonPerimeters
                                .reduce((sum, p) => sum + p.perimeter, 0)
                                .toFixed(1)
                            : sitePerimeter?.toFixed(1) || "--"}
                          m
                        </span>
                      </div>

                      {/* Individual polygon perimeters */}
                      {polygonPerimeters.length > 1 && (
                        <div className="mt-2 space-y-1">
                          <div className="text-xs text-white/50 mb-1">
                            Individual Perimeters:
                          </div>
                          {polygonPerimeters.map((perim) => (
                            <div
                              key={perim.polygonId}
                              className="flex justify-between items-center text-xs"
                            >
                              <span className="text-white/60">
                                Site {perim.polygonId + 1}:
                              </span>
                              <span className="text-white/80">
                                {perim.perimeter.toFixed(1)}m
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Total combined perimeter for multiple polygons */}
        {polygonPerimeters.length > 1 && (
          <MetricCard
            title="Total Perimeter"
            value={polygonPerimeters
              .reduce((sum, p) => sum + p.perimeter, 0)
              .toFixed(1)}
            unit="m"
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path
                  d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"
                  stroke="currentColor"
                  strokeWidth="2"
                />
              </svg>
            }
          />
        )}

        {/* Distance metrics for multiple polygons */}
        {polygonDistances.length > 0 && (
          <>
            <MetricCard
              title="Min. Distance"
              value={Math.min(
                ...polygonDistances.map((d) => d.distance)
              ).toFixed(1)}
              unit="m"
              icon={
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <line
                    x1="5"
                    y1="12"
                    x2="19"
                    y2="12"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <line
                    x1="12"
                    y1="5"
                    x2="12"
                    y2="19"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                </svg>
              }
            />
            <MetricCard
              title="Max. Distance"
              value={Math.max(
                ...polygonDistances.map((d) => d.distance)
              ).toFixed(1)}
              unit="m"
              icon={
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M8 18L16 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <path
                    d="M16 18L8 6"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              }
            />
          </>
        )}

        {/* Coordinates */}
        {coordinates?.center && (
          <MetricCard
            title="Center Point"
            value={`${coordinates.center[1].toFixed(4)}°N`}
            icon={
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <circle cx="12" cy="12" r="3" fill="currentColor" />
              </svg>
            }
          />
        )}
      </div>

      {/* Elevation Data */}
      {elevationData && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <h4 className="text-sm font-medium text-white mb-3">
            Elevation & Topography
          </h4>

          <div className="grid grid-cols-3 gap-2">
            <MetricCard
              title="Min Elevation"
              value={elevationData.min.toFixed(0)}
              unit="m"
            />
            <MetricCard
              title="Max Elevation"
              value={elevationData.max.toFixed(0)}
              unit="m"
            />
            <MetricCard
              title="Avg Elevation"
              value={elevationData.avg.toFixed(0)}
              unit="m"
            />
          </div>

          <ElevationProfile elevationData={elevationData} />
        </div>
      )}

      {/* Location Info */}
      {coordinates?.bounds && (
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="text-xs text-white/60">
            <div>
              Bounds: {coordinates.bounds[0][1].toFixed(4)}°N,{" "}
              {coordinates.bounds[0][0].toFixed(4)}°W -
              {coordinates.bounds[1][1].toFixed(4)}°N,{" "}
              {coordinates.bounds[1][0].toFixed(4)}°W
            </div>
          </div>
        </div>
      )}
    </GlassCard>
  );
};
