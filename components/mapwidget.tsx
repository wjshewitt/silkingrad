"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import maplibregl, { Map, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
// Support both CJS/ESM builds of Mapbox GL Draw
const MapboxDrawModule = require("@mapbox/mapbox-gl-draw");
const MapboxDrawCtor = MapboxDrawModule?.default || MapboxDrawModule;

// MapLibre v3-compatible styles for Mapbox GL Draw (avoid bare arrays in expressions)
const drawStyles: any[] = [
  {
    id: "gl-draw-polygon-fill-inactive",
    type: "fill",
    filter: ["all", ["==", "$type", "Polygon"], ["!=", "active", "true"]],
    paint: { "fill-color": "#00D4FF", "fill-opacity": 0.1 },
  },
  {
    id: "gl-draw-polygon-fill-active",
    type: "fill",
    filter: ["all", ["==", "$type", "Polygon"], ["==", "active", "true"]],
    paint: { "fill-color": "#00D4FF", "fill-opacity": 0.2 },
  },
  {
    id: "gl-draw-polygon-stroke-inactive",
    type: "line",
    filter: ["all", ["==", "$type", "Polygon"], ["!=", "active", "true"]],
    paint: {
      "line-color": "#00D4FF",
      "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2, 16, 3],
    },
  },
  {
    id: "gl-draw-polygon-stroke-active",
    type: "line",
    filter: ["all", ["==", "$type", "Polygon"], ["==", "active", "true"]],
    paint: {
      "line-color": "#00D4FF",
      "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2, 16, 3],
      "line-dasharray": ["literal", [0.5, 1]],
    },
  },
  {
    id: "gl-draw-line-inactive",
    type: "line",
    filter: ["all", ["==", "$type", "LineString"], ["!=", "active", "true"]],
    paint: {
      "line-color": "#00D4FF",
      "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2, 16, 3],
      "line-dasharray": [
        "step",
        ["zoom"],
        ["literal", [0.2, 2]],
        16,
        ["literal", [2, 2]],
      ],
    },
  },
  {
    id: "gl-draw-line-active",
    type: "line",
    filter: ["all", ["==", "$type", "LineString"], ["==", "active", "true"]],
    paint: {
      "line-color": "#00D4FF",
      "line-width": ["interpolate", ["linear"], ["zoom"], 12, 2, 16, 3],
      "line-dasharray": [
        "step",
        ["zoom"],
        ["literal", [0.2, 2]],
        16,
        ["literal", [2, 2]],
      ],
    },
  },
  {
    id: "gl-draw-polygon-and-line-vertex-halo-active",
    type: "circle",
    filter: ["all", ["==", "meta", "vertex"], ["==", "active", "true"]],
    paint: {
      "circle-radius": 7,
      "circle-color": "#000000",
      "circle-opacity": 0.3,
    },
  },
  {
    id: "gl-draw-polygon-and-line-vertex-active",
    type: "circle",
    filter: ["all", ["==", "meta", "vertex"], ["==", "active", "true"]],
    paint: {
      "circle-radius": 5,
      "circle-color": "#ffffff",
      "circle-stroke-color": "#000000",
      "circle-stroke-width": 2,
    },
  },
  {
    id: "gl-draw-polygon-midpoint",
    type: "circle",
    filter: ["all", ["==", "meta", "midpoint"]],
    paint: { "circle-radius": 4, "circle-color": "#00D4FF" },
  },
];
import { motion } from "framer-motion";
import { GlassCard } from "./glasscard";
import { DistanceMeasurement } from "./DistanceMeasurement";
import { usePolygonStoreClient } from "../lib/hooks/usePolygonStoreClient";

import { DirectSelectBoundaryMode } from "../lib/boundary-editing/modes/direct_select_boundary";
import { lineString } from "@turf/helpers";
import length from "@turf/length";
import { ResizablePanel } from "./ResizablePanel";
import {
  buildFeatureIndex,
  snapToBNGGrid,
  snapToFeatures,
} from "../lib/geo/snap";

// Draggable Panel Component
interface DraggablePanelProps {
  children: React.ReactNode;
  defaultPosition: { x: number; y: number };
  className?: string;
}

const DraggablePanel: React.FC<DraggablePanelProps> = ({
  children,
  defaultPosition,
  className = "",
}) => {
  const [position, setPosition] = useState(defaultPosition);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const panelRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.target !== e.currentTarget) return; // Only drag on the panel itself

      setIsDragging(true);
      setDragStart({
        x: e.clientX - position.x,
        y: e.clientY - position.y,
      });

      // Prevent text selection during drag
      e.preventDefault();
    },
    [position]
  );

  const handleMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!isDragging) return;

      const newX = e.clientX - dragStart.x;
      const newY = e.clientY - dragStart.y;

      // Constrain to viewport bounds
      const maxX = window.innerWidth - (panelRef.current?.offsetWidth || 300);
      const maxY = window.innerHeight - (panelRef.current?.offsetHeight || 200);

      setPosition({
        x: Math.max(0, Math.min(newX, maxX)),
        y: Math.max(0, Math.min(newY, maxY)),
      });
    },
    [isDragging, dragStart]
  );

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);

    // Save position to localStorage
    const panelId =
      panelRef.current?.getAttribute("data-panel-id") || "default";
    localStorage.setItem(`panel-position-${panelId}`, JSON.stringify(position));
  }, [position]);

  useEffect(() => {
    if (isDragging) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "none";
    } else {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.userSelect = "";
    };
  }, [isDragging, handleMouseMove, handleMouseUp]);

  // Load saved position on mount
  useEffect(() => {
    const panelId =
      panelRef.current?.getAttribute("data-panel-id") || "default";
    const savedPosition = localStorage.getItem(`panel-position-${panelId}`);
    if (savedPosition) {
      try {
        const parsed = JSON.parse(savedPosition);
        setPosition(parsed);
      } catch (error) {
        console.warn("Failed to parse saved panel position:", error);
      }
    }
  }, []);

  return (
    <div
      ref={panelRef}
      data-panel-id="map-controls"
      className={`absolute ${className}`}
      style={{
        left: position.x,
        top: position.y,
        zIndex: isDragging ? 1000 : 10,
        cursor: isDragging ? "grabbing" : "grab",
      }}
      onMouseDown={handleMouseDown}
    >
      {children}
    </div>
  );
};

type Coord = [number, number];

// Custom point-in-polygon implementation
function isPointInPolygon(
  point: Coord,
  polygon: GeoJSON.Feature<GeoJSON.Polygon>
): boolean {
  const x = point[0];
  const y = point[1];
  const coords = polygon.geometry.coordinates[0];
  let inside = false;

  for (let i = 0, j = coords.length - 1; i < coords.length; j = i++) {
    const xi = coords[i][0];
    const yi = coords[i][1];
    const xj = coords[j][0];
    const yj = coords[j][1];

    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;

    if (intersect) inside = !inside;
  }

  return inside;
}

// Helper to validate coordinates without altering original indices
function isValidCoord(coord: any): coord is Coord {
  return (
    Array.isArray(coord) &&
    coord.length === 2 &&
    typeof coord[0] === "number" &&
    typeof coord[1] === "number" &&
    isFinite(coord[0]) &&
    isFinite(coord[1])
  );
}

interface MapWidgetProps {
  mapStyle?: any; // MapLibre style object
  mapStyleId?: string; // stable id for the style
  uiTone?: "light" | "dark";
}

export const MapWidget: React.FC<MapWidgetProps> = ({
  mapStyle,
  mapStyleId,
  uiTone,
}) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const [mapInstance, setMapInstance] = useState<Map | null>(null);
  const markersRef = useRef<Marker[]>([]);

  const drawRef = useRef<any>(null);
  const clientIdToDrawIdRef = useRef<globalThis.Map<string, string>>(
    new globalThis.Map()
  );
  const drawIdToClientIdRef = useRef<globalThis.Map<string, string>>(
    new globalThis.Map()
  );
  const featureIndexRef = useRef<any | null>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [currentMousePosition, setCurrentMousePosition] =
    useState<Coord | null>(null);
  const [windowWidth, setWindowWidth] = useState(1200);
  const altDownRef = useRef(false);

  // Update window width on mount
  useEffect(() => {
    setWindowWidth(window.innerWidth);
  }, []);

  const {
    mode,
    editMode,
    drawCoords,
    drawDistance,
    polygons,
    selectedPolygonId,
    boundaryPolygon,
    editSession,
    validationState,
    showExistingPolygons,
    setShowExistingPolygons,
    loadPolygonsFromBackend,
    saveStatus,
    setSaveStatus,
    setMapLoaded: setStoreMapLoaded,
    addDrawCoord,
    setSelectedPolygonId,
    setEditingVertex,
    updateVertexPosition,
    updateVertexPositionSilent,
    addVertex,
    deleteVertex,
    setMode,
    completePolygon,
    cancelDrawing,
    setDrawDistance,
    setCursor,
    deletePolygon,
    addPolygon,
    updatePolygon,
    calculateAndSetArea,
    calculateAndSetPerimeter,
    reshapeActive,
    // Enhanced editing actions
    startEditSession,
    endEditSession,
    applyEditOperation,
    undoEdit,
    redoEdit,
    validateGeometry,
    setEditMode,
    setMultiSelectMode,
    selectVertex,
    deselectVertex,
    clearVertexSelection,
    setValidationState,
    clearValidation,
    // Snapping settings
    gridSnappingEnabled,
    featureSnappingEnabled,
    gridSize,
    snapTolerancePx,
  } = usePolygonStoreClient();

  // MapboxDraw is used for editing; BoundaryEditor is not used.

  // Initialize map (run once)
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    // Prevent page scrolling when zooming the map with mouse wheel
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
    };

    try {
      // Default satellite style if no mapStyle is provided
      const defaultStyle = {
        version: 8,
        sources: {
          satellite: {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            attribution:
              "Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community",
          },
        },
        layers: [
          {
            id: "satellite",
            type: "raster",
            source: "satellite",
          },
        ],
      };

      map.current = new maplibregl.Map({
        container: mapContainer.current,
        style: mapStyle || defaultStyle,
        center: [-0.118092, 51.509865], // London
        zoom: 13,
        attributionControl: false,
        // Enable scroll wheel zoom by default
        scrollZoom: true,
        // Ensure proper touch interactions
        touchZoomRotate: true,
        // Enable double click zoom (will be managed manually for drawing mode)
        doubleClickZoom: true,
        // Enable drag pan
        dragPan: true,
        // Enable drag rotate
        dragRotate: true,
        // Ensure keyboard interactions work
        keyboard: true,
      });

      // Manage double-click zoom based on mode
      const updateDoubleClickZoom = () => {
        if (map.current) {
          if (mode === "draw") {
            map.current.doubleClickZoom.disable();
          } else {
            map.current.doubleClickZoom.enable();
          }
        }
      };

      // Initial setup
      updateDoubleClickZoom();

      map.current.addControl(
        new maplibregl.AttributionControl({
          compact: true,
        }),
        "bottom-right"
      );

      map.current.on("load", () => {
        setMapLoaded(true);
        setStoreMapLoaded(true);
        try {
          if (!drawRef.current) {
            console.log("[DEBUG] MapWidget: Initializing MapboxDraw instance");
            const draw = new (MapboxDrawCtor as any)({
              displayControlsDefault: false,
              styles: drawStyles,
              modes: {
                ...MapboxDrawCtor.modes,
                direct_select_boundary: DirectSelectBoundaryMode,
              },
            });
            (map.current as any).addControl?.(draw);
            drawRef.current = draw;

            // Draw event handlers
            map.current!.on("draw.create", (e: any) => {
              try {
                const feat = e.features?.[0];
                if (!feat || feat.geometry?.type !== "Polygon") return;
                // Generate a stable clientId for store mapping
                let clientId: string;
                try {
                  const { v4: uuidv4 } = require("uuid");
                  clientId = uuidv4();
                } catch {
                  clientId = `cid-${Date.now()}-${Math.random()
                    .toString(36)
                    .slice(2, 9)}`;
                }
                const newPolygon = {
                  type: "Feature",
                  geometry: feat.geometry,
                  properties: { createdAt: Date.now(), clientId },
                } as any;
                addPolygon(newPolygon);
                const drawId =
                  feat.id || feat.properties?.id || `draw-${Date.now()}`;
                clientIdToDrawIdRef.current.set(clientId, drawId);
                drawIdToClientIdRef.current.set(drawId, clientId);
                // Select newly created polygon by clientId (resolve index lazily)
                setTimeout(() => {
                  try {
                    const idx2 = polygons.findIndex(
                      (p: any) => p?.properties?.clientId === clientId
                    );
                    if (idx2 >= 0) {
                      setSelectedPolygonId(idx2);
                      calculateAndSetArea(idx2);
                      calculateAndSetPerimeter(idx2);
                    }
                  } catch {}
                }, 0);
                try {
                  draw.changeMode("direct_select", { featureId: drawId });
                } catch {}
              } catch {}
            });

            map.current!.on("draw.update", (e: any) => {
              try {
                const feat = e.features?.[0];
                if (!feat || feat.geometry?.type !== "Polygon") return;
                const drawId = feat.id || feat.properties?.id;
                const clientId = drawId
                  ? drawIdToClientIdRef.current.get(drawId)
                  : undefined;
                if (!clientId) return;
                const polyId = polygons.findIndex(
                  (p: any) => p?.properties?.clientId === clientId
                );
                if (polyId < 0) return;
                const updated = {
                  type: "Feature",
                  geometry: feat.geometry,
                  properties: polygons[polyId]?.properties || {},
                } as any;
                updatePolygon(polyId, updated);
                calculateAndSetArea(polyId);
                calculateAndSetPerimeter(polyId);
              } catch {}
            });

            map.current!.on("draw.delete", (e: any) => {
              try {
                const feat = e.features?.[0];
                const drawId = feat?.id || feat?.properties?.id;
                if (!drawId) return;
                const clientId = drawIdToClientIdRef.current.get(drawId);
                if (!clientId) return;
                const polyId = polygons.findIndex(
                  (p: any) => p?.properties?.clientId === clientId
                );
                if (polyId < 0) return;
                deletePolygon(polyId);
                drawIdToClientIdRef.current.delete(drawId);
                clientIdToDrawIdRef.current.delete(clientId);
              } catch {}
            });
          }
        } catch (err) {
          console.warn("Failed to initialize MapboxDraw:", err);
        }

        // Load polygons from backend into store (not Draw yet)
        loadPolygonsFromBackend();

        setMapInstance(map.current);
      });

      map.current.on("error", (evt: any) => {
        try {
          const err = evt?.error ?? evt;
          const rawMsg = String(err?.message || "");
          const status = err?.status ?? err?.statusCode;
          const code = err?.code;
          const name = err?.name;
          const isCanceled =
            /cancel/i.test(rawMsg) || name === "AbortError" || code === 20;
          const isNetwork =
            !navigator.onLine ||
            /network|failed to fetch|timeout|cors|ERR_/i.test(rawMsg);

          if (isCanceled) return; // ignore benign cancellations
          console.error("Map error:", err);

          if (
            isNetwork ||
            status === 0 ||
            (typeof status === "number" && status >= 400)
          ) {
            setMapError(
              !navigator.onLine
                ? "You appear to be offline. Check your connection or firewall."
                : "Failed to load map tiles. Please check your connection or tile source."
            );
          }
        } catch (e2) {
          console.error("Map error (unparsed):", evt);
        }
      });
      // Allow natural map wheel zooming - removed preventDefault to enable proper MapLibre GL JS wheel handling
      const handleWheel = (e: WheelEvent) => {
        // Only prevent default for specific cases, let MapLibre handle zoom naturally
        if (e.ctrlKey || e.metaKey) {
          // Prevent page zoom when Ctrl/Cmd + scroll
          e.preventDefault();
        }
        // Let MapLibre GL JS handle regular wheel zoom naturally
      };

      const mapContainerElement = map.current.getContainer();
      mapContainerElement.addEventListener("wheel", handleWheel, {
        passive: true, // Changed to passive: true for better browser compatibility
      });

      // Add fallback event listeners for better cross-browser support
      const handleWheelCrossBrowser = (e: Event) => {
        const wheelEvent = e as WheelEvent;
        if (wheelEvent.ctrlKey || wheelEvent.metaKey) {
          e.preventDefault();
        }
      };

      mapContainerElement.addEventListener(
        "mousewheel",
        handleWheelCrossBrowser,
        {
          passive: false, // Need to be false to allow preventDefault
        }
      );
      mapContainerElement.addEventListener(
        "DOMMouseScroll",
        handleWheelCrossBrowser,
        {
          passive: false,
        }
      );
    } catch (error) {
      console.error("Error initializing map:", error);
      setMapError("Failed to initialize map");
    }

    const savedMarkers = [...markersRef.current];
    return () => {
      if (map.current) {
        // Clean up wheel event listener
        const mapContainerElement = map.current.getContainer();
        mapContainerElement.removeEventListener("wheel", handleWheel);

        // Clean up all markers
        savedMarkers.forEach((marker) => marker.remove());

        // Cleanup boundary editor hook

        // Clean up MapboxDraw control
        if (drawRef.current) {
          try {
            (map.current as any).removeControl?.(drawRef.current);
            drawRef.current = null;
          } catch (error) {
            console.warn("Error removing MapboxDraw control:", error);
          }
        }

        // Remove drawing line if present
        const sourceId = "drawing-line";
        if (map.current.getLayer("drawing-line-layer")) {
          map.current.removeLayer("drawing-line-layer");
        }
        if (map.current.getSource(sourceId)) {
          map.current.removeSource(sourceId);
        }

        // Clean up Draw sources and layers
        try {
          const style = map.current.getStyle();
          if (style) {
            style.layers.forEach((layer: any) => {
              if (layer.id && layer.id.startsWith("gl-draw-")) {
                if (map.current!.getLayer(layer.id)) {
                  map.current!.removeLayer(layer.id);
                }
              }
            });

            // Remove Draw sources
            ["mapbox-gl-draw-cold", "mapbox-gl-draw-hot"].forEach(
              (sourceId) => {
                if (map.current!.getSource(sourceId)) {
                  map.current!.removeSource(sourceId);
                }
              }
            );
          }
        } catch (error) {
          console.warn("Error cleaning up Draw sources/layers:", error);
        }

        map.current.remove();
        map.current = null;
      }
    };
  }, []);

  // Build/refresh feature index for snapping when polygons change
  useEffect(() => {
    try {
      const geoms = polygons.map((f: any) => f.geometry) as GeoJSON.Polygon[];
      featureIndexRef.current = buildFeatureIndex(geoms);
    } catch {
      featureIndexRef.current = null;
    }
    // Ensure polygons exist in Draw as features (id mapping) - conditional on visibility
    try {
      const draw = drawRef.current;
      const { showExistingPolygons, boundaryPolygon } =
        usePolygonStoreClient.getState();
      if (draw && mapLoaded) {
        polygons.forEach((p: any) => {
          const clientId = p?.properties?.clientId;
          if (!clientId) return;
          const isBoundary =
            boundaryPolygon &&
            boundaryPolygon.properties?.clientId === clientId;
          if (!showExistingPolygons && !isBoundary) return; // Skip non-boundary when hidden
          let drawId = clientIdToDrawIdRef.current.get(clientId);
          if (!drawId) {
            const feature = {
              type: "Feature",
              properties: { id: clientId },
              geometry: p.geometry,
            };
            const ids = draw.add(feature);
            const newId = Array.isArray(ids) ? ids[0] : ids;
            if (newId) {
              clientIdToDrawIdRef.current.set(clientId, newId);
              drawIdToClientIdRef.current.set(newId, clientId);
            }
          } else {
            // Keep Draw feature updated to store geometry
            try {
              draw.set({
                type: "Feature",
                id: drawId,
                properties: { id: clientId },
                geometry: p.geometry,
              });
            } catch {}
          }
        });
      }
    } catch {}
  }, [polygons, mapLoaded]); // Removed boundaryPolygon dep to avoid loops; use getState inside

  // Track previous style to avoid unnecessary resets and maintain stable deps length
  const prevStyleIdRef = useRef<string | null>(null);

  // Handle dynamic map style changes (run only when actual style object changes), preserve camera
  useEffect(() => {
    if (!map.current || !mapLoaded || !mapStyle) return;
    if (prevStyleIdRef.current === (mapStyleId || "")) return;
    prevStyleIdRef.current = mapStyleId || "";
    if (map.current && mapLoaded && mapStyle) {
      try {
        const center = map.current.getCenter();
        const zoom = map.current.getZoom();
        const bearing = map.current.getBearing();
        const pitch = map.current.getPitch();
        map.current.setStyle(mapStyle);

        const handleStyleLoad = () => {
          try {
            if (!map.current) return;
            // Restore camera
            try {
              map.current.jumpTo({ center, zoom, bearing, pitch });
            } catch {}

            // Clean up existing Draw sources and layers before reinitializing
            try {
              const draw = drawRef.current;
              if (draw) {
                // Remove existing Draw layers and sources
                const style = map.current.getStyle();
                if (style) {
                  style.layers.forEach((layer: any) => {
                    if (layer.id && layer.id.startsWith("gl-draw-")) {
                      if (map.current!.getLayer(layer.id)) {
                        map.current!.removeLayer(layer.id);
                      }
                    }
                  });

                  // Remove Draw sources
                  ["mapbox-gl-draw-cold", "mapbox-gl-draw-hot"].forEach(
                    (sourceId) => {
                      if (map.current!.getSource(sourceId)) {
                        map.current!.removeSource(sourceId);
                      }
                    }
                  );
                }

                // Reinitialize Draw layers and sources
                if (typeof draw.addLayers === "function") {
                  draw.addLayers();
                }
              }
            } catch (drawError) {
              console.warn(
                "Error reinitializing Draw after style change:",
                drawError
              );
            }

            // Ensure existing store polygons exist in Draw (id mapping may reset) - conditional
            try {
              const draw = drawRef.current;
              const { showExistingPolygons, boundaryPolygon } =
                usePolygonStoreClient.getState();
              if (draw) {
                polygons.forEach((p: any) => {
                  const clientId = p?.properties?.clientId;
                  if (!clientId) return;
                  const isBoundary =
                    boundaryPolygon &&
                    boundaryPolygon.properties?.clientId === clientId;
                  if (!showExistingPolygons && !isBoundary) return;
                  const drawId = clientIdToDrawIdRef.current.get(clientId);
                  if (!drawId) {
                    const feature = {
                      type: "Feature",
                      properties: { id: clientId },
                      geometry: p.geometry,
                    };
                    const ids = draw.add(feature);
                    const newId = Array.isArray(ids) ? ids[0] : ids;
                    if (newId) {
                      clientIdToDrawIdRef.current.set(clientId, newId);
                      drawIdToClientIdRef.current.set(newId, clientId);
                    }
                  }
                });
              }
            } catch {}
          } catch (e) {
            console.warn("Non-fatal style load error:", e);
          }
        };

        map.current.once("style.load", handleStyleLoad);
      } catch (error) {
        console.error("Error changing map style:", error);
        setMapError("Failed to load new map style");
      }
    }
  }, [mapStyleId, mapStyle, mapLoaded]);

  // Handle showExistingPolygons toggle: Add/remove non-boundary polygons from Draw
  useEffect(() => {
    const { showExistingPolygons, boundaryPolygon, polygons } =
      usePolygonStoreClient.getState();
    const draw = drawRef.current;
    if (!draw || !mapLoaded || !polygons.length) return;

    const boundaryClientId = boundaryPolygon?.properties?.clientId;
    const batchSize = 50;
    let batchIndex = 0;

    const processBatch = () => {
      const endIndex = Math.min(batchIndex + batchSize, polygons.length);
      for (let i = batchIndex; i < endIndex; i++) {
        const p = polygons[i];
        const clientId = p?.properties?.clientId;
        if (!clientId) continue;
        const isBoundary = clientId === boundaryClientId;
        const drawId = clientIdToDrawIdRef.current.get(clientId);

        if (showExistingPolygons || isBoundary) {
          // Add or update
          if (!drawId) {
            const feature = {
              type: "Feature",
              properties: { id: clientId },
              geometry: p.geometry,
            };
            const ids = draw.add(feature);
            const newId = Array.isArray(ids) ? ids[0] : ids;
            if (newId) {
              clientIdToDrawIdRef.current.set(clientId, newId);
              drawIdToClientIdRef.current.set(newId, clientId);
            }
          } else {
            try {
              draw.set({
                type: "Feature",
                id: drawId,
                properties: { id: clientId },
                geometry: p.geometry,
              });
            } catch {}
          }
        } else if (drawId && !isBoundary) {
          // Delete non-boundary when hiding
          draw.delete(drawId);
          drawIdToClientIdRef.current.delete(drawId);
          clientIdToDrawIdRef.current.delete(clientId);
        }
      }
      batchIndex = endIndex;
      if (batchIndex < polygons.length) {
        setTimeout(processBatch, 0); // Yield to UI
      }
    };

    if (showExistingPolygons) {
      processBatch(); // Batch add when showing
    } else {
      // Immediate delete for hiding (non-batch for speed)
      polygons.forEach((p: any) => {
        const clientId = p?.properties?.clientId;
        if (!clientId || clientId === boundaryClientId) return;
        const drawId = clientIdToDrawIdRef.current.get(clientId);
        if (drawId) {
          draw.delete(drawId);
          drawIdToClientIdRef.current.delete(drawId);
          clientIdToDrawIdRef.current.delete(clientId);
        }
      });
    }
  }, [showExistingPolygons, mapLoaded]); // boundaryPolygon changes trigger via store, but dep on show for toggle

  // Online/offline status handling
  useEffect(() => {
    const offlineHandler = () =>
      setMapError(
        "You appear to be offline. Check your connection or firewall."
      );
    const onlineHandler = () => setMapError(null);

    window.addEventListener("offline", offlineHandler);
    window.addEventListener("online", onlineHandler);
    return () => {
      window.removeEventListener("offline", offlineHandler);
      window.removeEventListener("online", onlineHandler);
    };
  }, []);

  // Track Alt/Option to temporarily disable snapping
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey) altDownRef.current = true;
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!e.altKey) altDownRef.current = false;
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  // Listen for global zoom commands from /vision ZoomControls
  useEffect(() => {
    const handler = (e: Event) => {
      if (!map.current) return;
      const ce = e as CustomEvent<{ delta?: number }>;
      const delta = ce.detail?.delta ?? 0;
      try {
        if (delta > 0) {
          (map.current as any).zoomIn({ duration: 200 });
        } else if (delta < 0) {
          (map.current as any).zoomOut({ duration: 200 });
        }
      } catch {
        const z = map.current.getZoom();
        map.current.easeTo({ zoom: z + (delta > 0 ? 1 : -1), duration: 200 });
      }
    };
    window.addEventListener("vision-zoom", handler as EventListener);
    return () =>
      window.removeEventListener("vision-zoom", handler as EventListener);
  }, [mapLoaded]);

  // Listen for fit to bounds requests
  useEffect(() => {
    const handler = (e: Event) => {
      if (!map.current) return;
      const ce = e as CustomEvent<{
        bounds: [[number, number], [number, number]];
        padding?: number;
      }>;
      const { bounds, padding = 50 } = ce.detail;
      try {
        map.current.fitBounds(bounds, {
          padding: padding,
          duration: 1000,
          maxZoom: 18,
        });
      } catch (error) {
        console.error("Error fitting to bounds:", error);
      }
    };
    window.addEventListener("fitToBounds", handler as EventListener);
    return () =>
      window.removeEventListener("fitToBounds", handler as EventListener);
  }, [mapLoaded]);

  // Vertex editing is now handled by MapboxDraw

  // First point marker is now handled by MapboxDraw

  // Handle map click events
  const handleMapClick = useCallback(
    (e: maplibregl.MapMouseEvent) => {
      // MapboxDraw handles vertex dragging internally

      const lng = e.lngLat.lng;
      const lat = e.lngLat.lat;
      setCursor({ lng, lat });

      // Detect if this click is part of a double-click (detail > 1)
      const isSecondClickOfDouble = (e.originalEvent as MouseEvent)?.detail > 1;

      if (mode === "draw") {
        // Only add point for the first click (detail === 1)
        if (!isSecondClickOfDouble) {
          addDrawCoord([lng, lat]);
        }
      } else if (mode === "view" || mode === "edit") {
        // Check if clicked on a polygon
        const clickedPoint: Coord = [lng, lat];
        let clickedPolygonId: number | null = null;

        for (let i = 0; i < polygons.length; i++) {
          if (isPointInPolygon(clickedPoint, polygons[i])) {
            clickedPolygonId = i;
            break;
          }
        }
        if (mode === "edit") {
          // In edit mode, do not clear the current selection on empty clicks
          if (
            clickedPolygonId !== null &&
            clickedPolygonId === selectedPolygonId
          ) {
            setSelectedPolygonId(clickedPolygonId);
            // Boundary editor will already be active for this polygon
          } else {
            // Ignore click-away to keep the current shape active
            return;
          }
        } else {
          // View mode: normal selection behavior
          setSelectedPolygonId(clickedPolygonId);
        }
      }
    },
    [
      mode,
      polygons,
      addDrawCoord,
      setCursor,
      setSelectedPolygonId,
      selectedPolygonId,
    ]
  );

  // Handle double-click to complete polygon
  const handleMapDoubleClick = useCallback(
    (e: maplibregl.MapMouseEvent) => {
      e.preventDefault();
      e.originalEvent.preventDefault();
      e.originalEvent.stopPropagation();

      if (mode === "draw" && drawCoords.length >= 3) {
        // Do not add any additional points for the double-click, just complete
        completePolygon();
      }
    },
    [mode, drawCoords, completePolygon]
  );

  useEffect(() => {
    if (!map.current || !mapLoaded) return;
    const draw = drawRef.current;
    if (!draw) return;

    const mapInstance = map.current;
    if (!mapInstance || typeof mapInstance.on !== "function") {
      console.warn("Map instance not available for event handlers");
      return;
    }

    try {
      mapInstance.on("click", handleMapClick);
      mapInstance.on("dblclick", handleMapDoubleClick);
    } catch (error) {
      console.error("Failed to add map event listeners:", error);
      return;
    }

    return () => {
      try {
        if (mapInstance && typeof mapInstance.off === "function") {
          mapInstance.off("click", handleMapClick);
          mapInstance.off("dblclick", handleMapDoubleClick);
        }
      } catch (error) {
        console.warn("Failed to remove map event listeners:", error);
      }
    };
  }, [mapLoaded, handleMapClick, handleMapDoubleClick]);

  // Handle mouse move for drawing distance and real-time line following (rAF throttled)
  const drawMoveRaf = useRef<number | null>(null);
  const lastDrawEvent = useRef<maplibregl.MapMouseEvent | null>(null);
  const handleMouseMove = useCallback(
    (e: maplibregl.MapMouseEvent) => {
      lastDrawEvent.current = e;
      if (drawMoveRaf.current != null) return;
      drawMoveRaf.current = requestAnimationFrame(() => {
        drawMoveRaf.current = null;
        const ev = lastDrawEvent.current;
        if (!ev) return;
        const lng = ev.lngLat.lng;
        const lat = ev.lngLat.lat;
        setCurrentMousePosition([lng, lat]);
        if (mode === "draw" && drawCoords.length > 0) {
          const lastCoord = drawCoords[drawCoords.length - 1];
          const ln = lineString([lastCoord, [lng, lat]]);
          const dist = length(ln, { units: "meters" });
          setDrawDistance(dist);
        }
      });
    },
    [drawCoords, setDrawDistance, mode]
  );

  useEffect(() => {
    if (!map.current || !mapLoaded || mode !== "draw") return;

    const mapInstance = map.current;
    if (!mapInstance) {
      console.warn("Map instance not available for mousemove handler");
      return;
    }

    try {
      mapInstance.on("mousemove", handleMouseMove);
    } catch (error) {
      console.error("Failed to add mousemove listener:", error);
      return;
    }

    return () => {
      try {
        if (mapInstance && typeof mapInstance.off === "function") {
          mapInstance.off("mousemove", handleMouseMove);
        }
      } catch (error) {
        console.warn("Failed to remove mousemove listener:", error);
      }
    };
  }, [mode, mapLoaded, handleMouseMove]);

  // Handle keyboard controls for edit mode
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (mode === "edit") {
        switch (e.key) {
          case "Escape":
            endEditSession(false);
            setMode("view");
            setEditingVertex(null);
            break;
          case "z":
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              if (e.shiftKey) {
                redoEdit();
              } else {
                undoEdit();
              }
            }
            break;
          case "s":
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              endEditSession(true);
              setMode("view");
            }
            break;
          case "Delete":
          case "Backspace":
            if (editSession && editSession.selectedVertices.length > 0) {
              e.preventDefault();
              // Delete selected vertices
              editSession.selectedVertices.forEach((vertexIndex) => {
                deleteVertex(selectedPolygonId || 0, vertexIndex);
              });
            }
            break;
        }
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [
    mode,
    editSession,
    selectedPolygonId,
    deleteVertex,
    endEditSession,
    redoEdit,
    setEditingVertex,
    setMode,
    undoEdit,
  ]);

  // BoundaryEditController not used; MapboxDraw handles edit mode

  // Manage double-click zoom and Draw modes based on current mode
  useEffect(() => {
    if (map.current && mapLoaded) {
      const draw = drawRef.current;

      // Clean up temporary features when switching modes
      if (draw) {
        const allFeatures = draw.getAll();
        // Remove any orphaned features that don't have corresponding store polygons
        allFeatures.features.forEach((feature: any) => {
          const drawId = feature.id;
          const clientId = drawIdToClientIdRef.current.get(drawId);
          if (clientId) {
            const hasStorePolygon = polygons.some(
              (p: any) => p?.properties?.clientId === clientId
            );
            if (!hasStorePolygon) {
              draw.delete(drawId);
              drawIdToClientIdRef.current.delete(drawId);
              clientIdToDrawIdRef.current.delete(clientId);
            }
          }
        });
      }

      if (mode === "draw") {
        map.current.doubleClickZoom.disable();
        setShowExistingPolygons(false);
        if (draw) {
          try {
            draw.changeMode("draw_polygon");
          } catch {}
        }
      } else if (mode === "edit" && selectedPolygonId !== null) {
        map.current.doubleClickZoom.disable();
        setShowExistingPolygons(false);
        const clientId = polygons[selectedPolygonId]?.properties?.clientId;
        const drawId = clientId
          ? clientIdToDrawIdRef.current.get(clientId)
          : undefined;
        if (drawId && draw) {
          try {
            draw.changeMode("direct_select_boundary", { featureId: drawId });
          } catch {}
        }
      } else {
        map.current.doubleClickZoom.enable();
        if (draw) {
          try {
            draw.changeMode("simple_select");
          } catch {}
        }
      }
    }
  }, [mode, mapLoaded, selectedPolygonId]);

  // Handle polygon deletion cleanup
  useEffect(() => {
    const handlePolygonDeleted = (event: CustomEvent) => {
      const { deletedIndex } = event.detail;

      if (map.current) {
        // Remove MapLibre layers and sources for the deleted polygon
        const sourceId = `polygon-${deletedIndex}`;
        const fillLayerId = `polygon-fill-${deletedIndex}`;
        const outlineLayerId = `polygon-outline-${deletedIndex}`;

        // Remove layers if they exist
        if (map.current.getLayer(fillLayerId)) {
          map.current.removeLayer(fillLayerId);
        }
        if (map.current.getLayer(outlineLayerId)) {
          map.current.removeLayer(outlineLayerId);
        }
        if (map.current.getSource(sourceId)) {
          map.current.removeSource(sourceId);
        }

        // Boundary editor manages its own features

        // Force map re-render
        map.current.triggerRepaint();
      }
    };

    // Add event listener for polygon deletion
    window.addEventListener(
      "polygonDeleted",
      handlePolygonDeleted as EventListener
    );

    return () => {
      // Cleanup event listener
      window.removeEventListener(
        "polygonDeleted",
        handlePolygonDeleted as EventListener
      );
    };
  }, []);

  // First point marker is now handled by MapboxDraw

  // Remove manual polygon drawing; MapboxDraw handles rendering

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (mode === "draw") {
          cancelDrawing();
        } else if (mode === "edit") {
          setMode("view");
          setEditingVertex(null);
        }
      } else if (
        e.key === "Enter" &&
        mode === "draw" &&
        drawCoords.length >= 3
      ) {
        completePolygon();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    mode,
    drawCoords,
    cancelDrawing,
    setMode,
    setEditingVertex,
    completePolygon,
  ]);

  return (
    <div className="relative h-full w-full rounded-xl overflow-hidden map-container">
      <div
        ref={mapContainer}
        className="absolute inset-0 w-full h-full map-container"
        style={{ zIndex: 1 }}
      />

      {/* Status bar */}
      <div className="absolute bottom-4 left-4 right-4 z-10">
        <GlassCard
          tone={uiTone}
          className="p-3 flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="text-xs opacity-70">
              {mode === "draw" ? (
                <span>
                  Drawing: Click to place points • Double-click to complete
                </span>
              ) : mode === "edit" ? (
                <span>
                  Edit Mode: Drag blue vertices • Click dots to add •
                  Right-click to delete
                </span>
              ) : (
                <span>
                  Click on a polygon to select it • Use &ldquo;Fit to
                  Boundary&rdquo; to zoom to polygon
                </span>
              )}
            </div>
            {mode === "draw" && drawCoords.length > 0 && (
              <div className="text-sm font-medium text-electric">
                Distance:{" "}
                {drawDistance !== null ? `${Math.round(drawDistance)}m` : "0m"}
                {drawCoords.length >= 3 && (
                  <span className="text-xs opacity-60 ml-2">
                    &ldquo;• Double-click to complete&rdquo;
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <div className="text-xs opacity-60">
              {mapLoaded ? "Map loaded" : "Loading map..."}
            </div>

            {/* Save Status Indicator */}
            {saveStatus !== "idle" && (
              <div
                className={`text-xs px-2 py-1 rounded-full flex items-center gap-1 ${
                  saveStatus === "saving"
                    ? "bg-yellow-500/20 text-yellow-400"
                    : saveStatus === "saved"
                    ? "bg-green-500/20 text-green-400"
                    : "bg-red-500/20 text-red-400"
                }`}
              >
                {saveStatus === "saving" && (
                  <>
                    <div className="w-3 h-3 border border-yellow-400 border-t-transparent rounded-full animate-spin"></div>
                    Saving...
                  </>
                )}
                {saveStatus === "saved" && (
                  <>
                    <div className="w-3 h-3 rounded-full bg-green-400"></div>
                    Saved
                  </>
                )}
                {saveStatus === "error" && (
                  <>
                    <div className="w-3 h-3 rounded-full bg-red-400"></div>
                    Save Error
                  </>
                )}
              </div>
            )}

            {/* Validation Error Display */}
            {validationState && !validationState.isValid && (
              <div className="text-xs px-2 py-1 rounded-full bg-red-500/20 text-red-400 flex items-center gap-1">
                <div className="w-3 h-3 rounded-full bg-red-400"></div>
                {validationState.errors[0]?.message || "Validation Error"}
              </div>
            )}
          </div>
        </GlassCard>
      </div>

      {/* Error message */}
      {mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/70 z-20">
          <GlassCard tone={uiTone} className="p-6 max-w-md">
            <h3 className="text-lg font-semibold mb-2">Map Error</h3>
            <p className="opacity-80 mb-4">{mapError}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-electric text-white rounded text-sm"
            >
              Reload Page
            </button>
          </GlassCard>
        </div>
      )}

      {/* Distance measurement overlay */}
      <DistanceMeasurement
        mapContainer={mapContainer.current}
        map={map.current}
      />

      {/* Loading overlay */}
      {!mapLoaded && !mapError && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/30 z-10">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="w-12 h-12 border-4 border-electric border-t-transparent rounded-full"
          />
        </div>
      )}
    </div>
  );
};
