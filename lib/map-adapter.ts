import maplibregl, { Map as MapLibreMap } from "maplibre-gl";
// Support both CommonJS and ESM builds of @mapbox/mapbox-gl-draw
const MapboxDrawModule = require("@mapbox/mapbox-gl-draw");
const MapboxDrawCtor = MapboxDrawModule?.default || MapboxDrawModule;
import type { Coord, PolygonFeature } from "./stores/polygon-store";
import { polygon as turfPolygon } from "@turf/helpers";
import kinks from "@turf/kinks";

// Type declaration for MapboxDraw since @types/mapbox__mapbox-gl-draw doesn't exist
declare module "@mapbox/mapbox-gl-draw" {
  interface MapboxDraw {
    // Add basic type information
    add(feature: any): void;
    delete(ids: string | string[]): void;
    deleteAll(): void;
    get(featureId: string): any;
    getAll(): any;
    getSelected(): any;
    getSelectedIds(): string[];
    set(feature: any): void;
    trash(): void;
    combineFeatures(): void;
    uncombineFeatures(): void;
    changeMode(mode: string, options?: any): void;
    getMode(): string;
    onAdd(map: any): HTMLElement;
    onRemove(map: any): void;
  }

  interface MapboxDrawConstructor {
    new (options?: any): MapboxDraw;
    modes: {
      draw_polygon: any;
      direct_select: any;
      simple_select: any;
      [key: string]: any;
    };
  }

  const MapboxDraw: MapboxDrawConstructor;
}

export interface EditEventHandlers {
  onVertexDragStart?: (vertexId: number, position: Coord) => void;
  onVertexDrag?: (vertexId: number, position: Coord) => void;
  onVertexDragEnd?: (vertexId: number, position: Coord) => void;
  onVertexClick?: (vertexId: number, position: Coord) => void;
  onEdgeClick?: (edgeIndex: number, position: Coord) => void;
  onPolygonClick?: (polygonId: number, position: Coord) => void;
  onPolygonUpdate?: (polygonId: number, updatedPolygon: PolygonFeature) => void;
  onValidationError?: (error: string) => void;
  onRevertToLastValid?: (polygonId: number) => void;
  snap?: (coord: Coord) => Coord;
}

export class PolygonEditLayer {
  private map: MapLibreMap;
  private draw!: any; // runtime-compatible instance (CJS/ESM)
  private eventHandlers: EditEventHandlers;
  private currentPolygonId: number | null = null;
  private isEnabled = false;
  private controlAdded = false;
  private lastValidPolygon: PolygonFeature | null = null;

  // Feature ID mapping for synchronization
  private featureIdMap: Map<string, number> = new Map(); // MapboxDraw ID -> polygon index
  private polygonIdMap: Map<number, string> = new Map(); // polygon index -> MapboxDraw ID
  private isDragging = false;
  private pendingCommit: { polygonId: number; polygon: PolygonFeature } | null =
    null;

  constructor(map: MapLibreMap, eventHandlers: EditEventHandlers = {}) {
    this.map = map;
    this.eventHandlers = eventHandlers;
    this.initializeDraw();
  }

  private initializeDraw(): void {
    try {
      const ctor: any = MapboxDrawCtor;
      if (typeof ctor !== "function") {
        throw new Error("MapboxDraw constructor unavailable (interop)");
      }
      const drawStyles = [
        {
          id: "gl-draw-polygon-fill-inactive",
          type: "fill",
          filter: ["all", ["==", "$type", "Polygon"], ["!=", "active", "true"]],
          paint: {
            "fill-color": "#00D4FF",
            "fill-opacity": 0.1,
          },
        },
        {
          id: "gl-draw-polygon-fill-active",
          type: "fill",
          filter: ["all", ["==", "$type", "Polygon"], ["==", "active", "true"]],
          paint: {
            "fill-color": "#00D4FF",
            "fill-opacity": 0.2,
          },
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
          },
        },
        {
          id: "gl-draw-line-inactive",
          type: "line",
          filter: [
            "all",
            ["==", "$type", "LineString"],
            ["!=", "active", "true"],
          ],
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
          filter: [
            "all",
            ["==", "$type", "LineString"],
            ["==", "active", "true"],
          ],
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
          paint: {
            "circle-radius": 4,
            "circle-color": "#00D4FF",
          },
        },
      ];

      // Initialize MapboxDraw using its built-in modes and styles
      // Avoid referencing MapboxDraw.modes directly to prevent runtime issues in certain bundlers
      this.draw = new ctor({
        displayControlsDefault: false,
        controls: {},
        styles: drawStyles,
      });

      // Add draw control to map
      console.log("DEBUG: Adding MapboxDraw control to map");
      (this.map as any).addControl?.(this.draw);
      this.controlAdded = true;
      this.setupEventListeners();
    } catch (error) {
      console.error("Failed to initialize MapboxDraw:", error);
      // Create a minimal draw instance that won't break the app
      this.draw = {
        add: () => {},
        delete: () => {},
        deleteAll: () => {},
        get: () => null,
        getAll: () => ({ features: [] }),
        getSelected: () => ({ features: [] }),
        getSelectedIds: () => [],
        set: () => {},
        trash: () => {},
        combineFeatures: () => {},
        uncombineFeatures: () => {},
        changeMode: () => {},
        getMode: () => "simple_select",
        onAdd: () => document.createElement("div"),
        onRemove: () => {},
      } as any;
      console.warn(
        "Using fallback draw implementation due to initialization error"
      );
    }
  }

  private setupEventListeners(): void {
    // Handle polygon updates during editing
    this.map.on("draw.update", (e: any) => {
      if (e.features && e.features.length > 0) {
        const feature = e.features[0];
        if (feature.geometry.type === "Polygon") {
          // Resolve polygon ID from feature ID mapping
          const polygonId = this.resolvePolygonId(feature.id);
          if (polygonId === null) return;

          // Apply snapping (feature + grid) if provided
          let coordinates = feature.geometry.coordinates[0] as Coord[];
          if (this.eventHandlers.snap) {
            // Keep ring open while snapping to avoid duplicating closing point
            const open =
              coordinates.length > 1 &&
              coordinates[0][0] === coordinates[coordinates.length - 1][0] &&
              coordinates[0][1] === coordinates[coordinates.length - 1][1]
                ? coordinates.slice(0, -1)
                : coordinates.slice();
            const snappedOpen = open.map((coord: Coord) =>
              this.eventHandlers.snap!(coord)
            );
            coordinates = [...snappedOpen, snappedOpen[0]] as Coord[];
          }

          // Normalize and close the polygon ring
          coordinates = this.normalizePolygonRing(coordinates);

          const updatedPolygon: PolygonFeature = {
            type: "Feature",
            geometry: {
              type: "Polygon",
              coordinates: [coordinates],
            },
            properties: {
              ...feature.properties,
              id: polygonId,
            },
          };

          // Real-time validation
          if (!this.validatePolygon(updatedPolygon)) {
            return; // Validation failed, don't update
          }

          // Store the pending commit for synchronous processing
          this.pendingCommit = { polygonId, polygon: updatedPolygon };

          // Immediately commit the change to store (synchronous)
          this.commitPendingChange();
        }
      }
    });

    // Handle create events (for new polygons)
    this.map.on("draw.create", (e: any) => {
      if (e.features && e.features.length > 0) {
        const feature = e.features[0];
        if (feature.geometry.type === "Polygon") {
          const newPolygon: PolygonFeature = {
            type: "Feature",
            geometry: feature.geometry,
            properties: {
              ...feature.properties,
              createdAt: Date.now(),
            },
          };

          // For new polygons, we'll let the parent component handle this
          if (
            this.eventHandlers.onPolygonUpdate &&
            this.currentPolygonId !== null
          ) {
            this.eventHandlers.onPolygonUpdate(
              this.currentPolygonId,
              newPolygon
            );
          }
        }
      }
    });

    // Handle selection changes
    this.map.on("draw.selectionchange", (e: any) => {
      if (e.features && e.features.length > 0) {
        const feature = e.features[0];
        if (feature.geometry.type === "Polygon") {
          this.currentPolygonId = feature.properties?.id || null;
        }
      }
    });

    // Handle when editing actions are completed (mouse up, etc.)
    this.map.on("draw.actionable", (e: any) => {
      // Commit any pending changes when action is complete
      if (this.pendingCommit) {
        this.commitPendingChange();
      }
    });

    // Handle mode changes to commit pending changes
    this.map.on("draw.modechange", (e: any) => {
      // When switching away from direct_select, commit any pending changes
      if (e.mode !== "direct_select" && this.pendingCommit) {
        this.commitPendingChange();
      }

      if (e.mode === "direct_select") {
        this.map.getCanvas().style.cursor = "pointer";
      } else {
        this.map.getCanvas().style.cursor = "";
      }
    });
  }

  private validatePolygon(polygon: PolygonFeature): boolean {
    try {
      const coords = polygon.geometry.coordinates[0];
      const poly = turfPolygon([coords]);
      const polygonKinks = kinks(poly);

      // Check for self-intersection
      if (polygonKinks.features.length > 0) {
        if (this.eventHandlers.onValidationError) {
          this.eventHandlers.onValidationError(
            "Polygon cannot intersect itself - reverting to last valid state"
          );
        }
        this.revertToLastValid();
        return false;
      }

      // Check minimum vertices
      if (coords.length < 4) {
        if (this.eventHandlers.onValidationError) {
          this.eventHandlers.onValidationError(
            "Polygon must have at least 3 vertices - reverting to last valid state"
          );
        }
        this.revertToLastValid();
        return false;
      }

      // If validation passes, save as last valid state
      this.lastValidPolygon = JSON.parse(JSON.stringify(polygon));
      return true;
    } catch (error) {
      console.error("Polygon validation error:", error);
      if (this.eventHandlers.onValidationError) {
        this.eventHandlers.onValidationError(
          "Invalid polygon geometry - reverting to last valid state"
        );
      }
      this.revertToLastValid();
      return false;
    }
  }

  private revertToLastValid(): void {
    if (this.lastValidPolygon && this.currentPolygonId !== null) {
      // Revert to last valid polygon state
      setTimeout(() => {
        if (
          this.eventHandlers.onRevertToLastValid &&
          this.currentPolygonId !== null
        ) {
          this.eventHandlers.onRevertToLastValid(this.currentPolygonId);
        }
        // Update the draw layer with the last valid polygon
        if (this.lastValidPolygon) {
          this.updatePolygon(
            this.currentPolygonId!,
            this.lastValidPolygon,
            true
          );
        }
      }, 100);
    }
  }

  enable(): void {
    this.isEnabled = true;
    // MapboxDraw handles its own visibility
  }

  disable(): void {
    this.isEnabled = false;
    // Switch to simple_select mode; keep features to avoid flicker
    this.draw.changeMode("simple_select");
  }

  updatePolygon(
    polygonId: number,
    polygon: PolygonFeature,
    isSelected = false
  ): void {
    // Save as last valid state when explicitly updating
    this.lastValidPolygon = JSON.parse(JSON.stringify(polygon));

    // Use the synchronization method to ensure proper feature ID management
    this.syncFromStoreToDraws(polygonId, polygon);

    // Switch to direct_select mode for editing if selected
    if (isSelected) {
      const featureId = this.polygonIdMap.get(polygonId);
      if (featureId) {
        // Use setTimeout to ensure the feature is added before changing mode
        setTimeout(() => {
          this.draw.changeMode("direct_select", {
            featureId: featureId,
          });
        }, 0);
      }
    }
  }

  updateVertices(
    polygonId: number,
    vertices: Array<{ position: Coord; isSelected: boolean }>
  ): void {
    // MapboxDraw handles vertex updates automatically
    // This method is kept for compatibility but doesn't need implementation
  }

  updateEdges(polygonId: number, vertices: Coord[]): void {
    // MapboxDraw handles edge updates automatically
    // This method is kept for compatibility but doesn't need implementation
  }

  clear(): void {
    this.draw.deleteAll();
    this.currentPolygonId = null;
  }

  createDraggableVertex(
    position: Coord,
    vertexId: number,
    onDrag: (position: Coord) => void,
    onDragEnd: (position: Coord) => void
  ): any {
    // MapboxDraw handles vertex creation automatically
    // This method is kept for compatibility but returns null
    return null;
  }

  updateMarkerPosition(marker: any, position: Coord): void {
    // MapboxDraw handles marker positioning automatically
    // This method is kept for compatibility but doesn't need implementation
  }

  removeMarker(marker: any): void {
    // MapboxDraw handles marker removal automatically
    // This method is kept for compatibility but doesn't need implementation
  }

  setEventHandlers(handlers: EditEventHandlers): void {
    this.eventHandlers = { ...this.eventHandlers, ...handlers };
  }

  // Feature ID management and synchronization methods
  private resolvePolygonId(featureId: string): number | null {
    // First check if we have a mapping for this feature ID
    const mappedId = this.featureIdMap.get(featureId);
    if (mappedId !== undefined) {
      return mappedId;
    }

    // Fallback to current polygon ID if no mapping exists
    return this.currentPolygonId;
  }

  private normalizePolygonRing(coordinates: Coord[]): Coord[] {
    try {
      if (coordinates && coordinates.length > 1) {
        const firstBefore = coordinates[0];
        const lastBefore = coordinates[coordinates.length - 1];
        const hadDuplicateClose =
          firstBefore &&
          lastBefore &&
          firstBefore[0] === lastBefore[0] &&
          firstBefore[1] === lastBefore[1];

        // Work with an open ring (no duplicate closing point)
        let openRing = hadDuplicateClose
          ? coordinates.slice(0, -1)
          : coordinates.slice();

        // Re-close using the (possibly snapped) first vertex
        if (openRing.length > 0) {
          const first = openRing[0];
          return [...openRing, first];
        }
      }
      return coordinates;
    } catch {
      return coordinates;
    }
  }

  private commitPendingChange(): void {
    if (!this.pendingCommit) return;

    const { polygonId, polygon } = this.pendingCommit;
    this.pendingCommit = null;

    // Update Draw's internal feature to match the committed state
    try {
      const featureId = this.polygonIdMap.get(polygonId);
      if (featureId) {
        const updatedFeature = {
          type: "Feature",
          id: featureId,
          properties: {
            ...polygon.properties,
            id: polygonId,
          },
          geometry: polygon.geometry,
        };
        this.draw.set(updatedFeature);
      }
    } catch (e) {
      // Non-fatal: continue with store update
    }

    // Commit to store
    if (this.eventHandlers.onPolygonUpdate) {
      this.eventHandlers.onPolygonUpdate(polygonId, polygon);
    }
  }

  // Bidirectional synchronization methods
  syncFromStoreToDraws(polygonId: number, polygon: PolygonFeature): void {
    try {
      // Get or create feature ID for this polygon
      let featureId = this.polygonIdMap.get(polygonId);
      if (!featureId) {
        featureId = `polygon-${polygonId}-${Date.now()}`;
        this.polygonIdMap.set(polygonId, featureId);
        this.featureIdMap.set(featureId, polygonId);
      }

      // Update MapboxDraw with the store data
      const feature = {
        type: "Feature" as const,
        id: featureId,
        properties: {
          ...polygon.properties,
          id: polygonId,
        },
        geometry: polygon.geometry,
      };

      // Clear and re-add to ensure clean state
      this.draw.delete(featureId);
      this.draw.add(feature);

      // Update current polygon ID
      this.currentPolygonId = polygonId;
    } catch (error) {
      console.error("Error syncing from store to MapboxDraw:", error);
    }
  }

  syncFromDrawToStore(featureId: string): PolygonFeature | null {
    try {
      const feature = this.draw.get(featureId);
      if (!feature || feature.geometry.type !== "Polygon") {
        return null;
      }

      const polygonId = this.resolvePolygonId(featureId);
      if (polygonId === null) return null;

      return {
        type: "Feature",
        geometry: feature.geometry,
        properties: {
          ...feature.properties,
          id: polygonId,
        },
      };
    } catch (error) {
      console.error("Error syncing from MapboxDraw to store:", error);
      return null;
    }
  }

  validateSynchronization(polygonId: number): {
    isValid: boolean;
    differences: string[];
  } {
    try {
      const featureId = this.polygonIdMap.get(polygonId);
      if (!featureId) {
        return { isValid: false, differences: ["No feature ID mapping found"] };
      }

      const drawFeature = this.draw.get(featureId);
      if (!drawFeature) {
        return {
          isValid: false,
          differences: ["Feature not found in MapboxDraw"],
        };
      }

      // Basic validation - could be enhanced with geometry comparison
      const differences: string[] = [];
      if (drawFeature.properties?.id !== polygonId) {
        differences.push("Property ID mismatch");
      }

      return { isValid: differences.length === 0, differences };
    } catch (error) {
      return { isValid: false, differences: [`Validation error: ${error}`] };
    }
  }

  destroy(): void {
    this.disable();

    // Clear feature ID mappings
    this.featureIdMap.clear();
    this.polygonIdMap.clear();
    this.pendingCommit = null;

    try {
      if (this.controlAdded && (this.map as any).hasControl?.(this.draw)) {
        (this.map as any).removeControl(this.draw);
      }
    } finally {
      this.controlAdded = false;
    }
  }

  // Additional methods for MapboxDraw compatibility
  getDrawInstance(): any {
    return this.draw;
  }

  getCurrentPolygonId(): number | null {
    return this.currentPolygonId;
  }

  setCurrentPolygonId(polygonId: number | null): void {
    this.currentPolygonId = polygonId;
  }
}
