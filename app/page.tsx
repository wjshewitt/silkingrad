"use client";

import Link from "next/link";
import Header from "../components/Header";
import { MapWidget } from "../components/mapwidget";
import { BlurredMapOverlay } from "../components/blurred-map-overlay";
import { AnalysisWidget } from "../components/analysiswidget";
import { RiskGauge } from "../components/riskgauge";
import { MetricRow, MetricRowData } from "../components/metricrow";
import { KeyMetrics } from "../components/keymetrics";
import { AnalysisTabs } from "../components/analysistabs";
import { usePolygonStoreClient } from "../lib/hooks/usePolygonStoreClient";
import { useEffect, useState } from "react";

type PoliticalRiskMetric = MetricRowData & { descriptor?: string };
type HazardMetric = MetricRowData & { trend?: "up" | "down" | "steady" };

const politicalRiskData: PoliticalRiskMetric[] = [
  { label: "Policy Compliance", score: 78, descriptor: "NPPF-aligned" },
  { label: "Authority Alignment", score: 62, descriptor: "Mixed signals" },
  { label: "Committee Volatility", score: 48, descriptor: "Moderate" },
  { label: "Election Horizon", score: 66, descriptor: "12–18 mo" },
];

const hazardData: HazardMetric[] = [
  { label: "Flood Risk (FZ2/3)", score: 34, trend: "down" },
  { label: "Protected Species", score: 58, trend: "steady" },
  { label: "Soil Contamination", score: 22, trend: "down" },
  { label: "Air Quality NO2", score: 46, trend: "up" },
  { label: "Heat Island Index", score: 39, trend: "steady" },
];

type ProjectState = "setup" | "active";

export default function Page() {
  const {
    boundaryPolygon,
    siteArea,
    sitePerimeter,
    drawDistance,
    mode,
    polygons,
    mapLoaded,
  } = usePolygonStoreClient();

  const [projectState, setProjectState] = useState<ProjectState>("setup");
  const [center, setCenter] = useState<[number, number] | null>(null);
  const [bounds, setBounds] = useState<
    [[number, number], [number, number]] | null
  >(null);

  // Home page now uses a blurred overlay with an Enter Map action to /vision when no site is designated.

  // Determine project state based on polygons
  useEffect(() => {
    if (polygons.length > 0) {
      setProjectState("active");
    } else {
      setProjectState("setup");
    }
  }, [polygons]);

  // Update metrics when boundary polygon changes
  useEffect(() => {
    if (boundaryPolygon) {
      try {
        // Calculate center point
        const coords = boundaryPolygon.geometry.coordinates[0] as [
          number,
          number
        ][];
        const lngSum = coords.reduce(
          (sum: number, coord: [number, number]) => sum + coord[0],
          0
        );
        const latSum = coords.reduce(
          (sum: number, coord: [number, number]) => sum + coord[1],
          0
        );
        const centerLng = lngSum / coords.length;
        const centerLat = latSum / coords.length;
        setCenter([centerLng, centerLat]);

        // Calculate bounds
        const lngs = coords.map((coord: [number, number]) => coord[0]);
        const lats = coords.map((coord: [number, number]) => coord[1]);
        const minLng = Math.min(...lngs);
        const maxLng = Math.max(...lngs);
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        setBounds([
          [minLng, minLat],
          [maxLng, maxLat],
        ]);
      } catch (error) {
        console.error("Error calculating metrics:", error);
      }
    } else {
      setCenter(null);
      setBounds(null);
    }
  }, [boundaryPolygon]);

  // When we have bounds and the map is loaded, fit the home map view to the boundary
  useEffect(() => {
    if (!mapLoaded || !bounds) return;
    try {
      window.dispatchEvent(
        new CustomEvent("fitToBounds", {
          detail: { bounds, padding: 60 },
        })
      );
    } catch {}
  }, [mapLoaded, bounds]);

  return (
    <main className="min-h-screen">
      <div className="mx-auto max-w-[1500px] px-5 pt-5 pb-10">
        <Header />

        <section className="mt-6">
          <div className="mb-6 flex items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-semibold">
                <span className="text-white/85">
                  Planning & Development Intelligence
                </span>{" "}
                <span className="text-gradient">for Professionals</span>
              </h1>
              <p className="mt-1 text-sm text-white/60">
                Draw a boundary using the polygon selection tool, then view site
                information on the right.
              </p>
            </div>
            <div className="hidden md:flex items-center gap-2">
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs">
                Beta Build
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs">
                iOS 26 Aesthetic
              </span>
              {projectState === "active" && (
                <Link
                  href="/vision"
                  className="px-3 py-1 rounded-full bg-gradient-to-r from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 text-cyan-300 text-xs hover:from-cyan-500/30 hover:to-blue-500/30 transition-all duration-200"
                >
                  Full Map View
                </Link>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            {/* Left: Map (50%) */}
            <div className="xl:col-span-6 order-1 h-[600px]">
              {projectState === "setup" ? <BlurredMapOverlay /> : <MapWidget />}
            </div>

            {/* Right: Key metrics and analysis tabs (50%) */}
            <div className="xl:col-span-6 order-2 flex flex-col gap-6">
              {/* Key Metrics Section */}
              <KeyMetrics
                area={siteArea}
                perimeter={
                  sitePerimeter ||
                  (mode === "draw" && drawDistance ? drawDistance : null)
                }
                elevationData={{
                  min: 45,
                  max: 87,
                  avg: 62,
                  steepness: 12.5,
                }}
                coordinates={
                  center && bounds
                    ? {
                        center,
                        bounds,
                      }
                    : undefined
                }
              />

              {/* Analysis Tabs */}
              <AnalysisTabs
                data={{
                  political: {
                    risk: 72,
                    factors: [
                      {
                        name: "Policy Compliance",
                        value: 78,
                        description:
                          "Aligns with NPPF guidelines for sustainable development",
                      },
                      {
                        name: "Authority Alignment",
                        value: 62,
                        description:
                          "Mixed support from local planning officers",
                      },
                      {
                        name: "Committee Volatility",
                        value: 48,
                        description:
                          "Moderate risk based on recent voting patterns",
                      },
                      {
                        name: "Election Horizon",
                        value: 66,
                        description:
                          "Local elections in 12-18 months may affect priorities",
                      },
                    ],
                    summary:
                      "Moderate political risk with manageable concerns around election timing and committee alignment.",
                  },
                  environmental: {
                    risk: 45,
                    factors: [
                      {
                        name: "Flood Risk",
                        value: 34,
                        description:
                          "Within Flood Zone 2, requires drainage strategy",
                      },
                      {
                        name: "Ecological Impact",
                        value: 58,
                        description:
                          "Potential protected species habitat survey required",
                      },
                      {
                        name: "Land Contamination",
                        value: 22,
                        description: "Low risk based on historical land use",
                      },
                      {
                        name: "Air Quality",
                        value: 46,
                        description: "NO2 levels within acceptable limits",
                      },
                      {
                        name: "Heat Island Effect",
                        value: 39,
                        description:
                          "Moderate urban heat impact mitigation needed",
                      },
                    ],
                    summary:
                      "Moderate environmental risks primarily related to flooding and ecological considerations.",
                  },
                  transport: {
                    risk: 38,
                    factors: [
                      {
                        name: "Road Access",
                        value: 42,
                        description:
                          "B-road access may require junction improvements",
                      },
                      {
                        name: "Public Transport",
                        value: 65,
                        description:
                          "Good bus links within 400m walking distance",
                      },
                      {
                        name: "Cycle Infrastructure",
                        value: 45,
                        description:
                          "Existing cycle lanes, potential for improvements",
                      },
                      {
                        name: "Parking Provision",
                        value: 28,
                        description:
                          "Limited on-site parking, shared solutions available",
                      },
                    ],
                    summary:
                      "Low transport risks with good public transport accessibility.",
                  },
                }}
              />
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
