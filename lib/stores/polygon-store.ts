"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { polygon as turfPolygon, lineString, point } from "@turf/helpers";
import { area } from "@turf/area";
import { length } from "@turf/length";
import { distance } from "@turf/distance";
import {
  EditSessionManager,
  type EditSession as ESMEditSession,
  type VertexChange as ESMVertexChange,
  type ValidationResult as ESMValidationResult,
  type CommitResult,
} from "../edit-session-manager";

export type Coord = [number, number];
export type PolygonFeature = GeoJSON.Feature<GeoJSON.Polygon>;
type Mode = "view" | "draw" | "edit" | "delete";
type EditMode = "2d-basic" | "3d-precision" | "constrained" | "freeform";

type VertexConstraint = {
  type:
    | "snap-to-grid"
    | "snap-to-vertex"
    | "min-distance"
    | "max-distance"
    | "angle";
  value: number | Coord;
  priority: number;
};

interface VisualElement {
  id: string;
  type: "vertex-marker" | "edge-line" | "polygon-fill" | "temp-boundary";
  mapElement: any; // MapLibre layer or marker reference
  cleanup: () => void;
}

interface VisualState {
  isEditing: boolean;
  hasTemporaryChanges: boolean;
  visualElements: string[]; // IDs of visual elements
  lastCleanupTime: number;
}

interface VertexChange {
  vertexIndex: number;
  originalPosition: Coord;
  currentPosition: Coord;
  timestamp: number;
}

interface EditSession {
  id: string;
  polygonId: number;
  originalPolygon: PolygonFeature;
  currentPolygon: PolygonFeature; // Temporary working copy
  temporaryChanges: VertexChange[];
  visualElements: VisualElement[];
  vertices: Array<{
    position: Coord;
    constraints: VertexConstraint[];
    isSelected: boolean;
  }>;
  selectedVertices: number[];
  transform: {
    type: "move" | "rotate" | "scale" | "none";
    center?: Coord;
    angle?: number;
    scale?: number;
  };
  history: EditOperation[];
  future: EditOperation[];
  historySnapshots: PolygonFeature[];
  futureSnapshots: PolygonFeature[];
  lastSnapshotAt?: number;
  historyLimit?: number;
  state: "active" | "committing" | "cancelling" | "completed" | "cancelled";
  startTime: number;
  lastUpdateTime: number;
}

type EditOperation = {
  type: "vertex-move" | "vertex-add" | "vertex-delete" | "transform";
  vertexIndex?: number;
  newPosition?: Coord;
  vertices?: number[];
  timestamp: number;
};

type ValidationResult = {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  suggestedFix?: PolygonFeature;
};

type ValidationError = {
  type:
    | "min-area"
    | "max-area"
    | "min-vertices"
    | "max-vertices"
    | "self-intersection"
    | "invalid-geometry";
  message: string;
  severity: "error" | "warning";
};

type ValidationWarning = {
  type: "near-minimum" | "complex-geometry" | "performance";
  message: string;
};

interface PolygonState {
  // Map and drawing state
  mode: Mode;
  editMode: EditMode;
  drawCoords: Coord[];
  polygons: PolygonFeature[];
  selectedPolygonId: number | null;
  editingVertex: { polygonId: number; vertexIndex: number } | null;
  siteArea: number | null; // square meters
  drawDistance: number | null;
  sitePerimeter: number | null;
  showExistingPolygons: boolean;
  saveStatus: "idle" | "saving" | "saved" | "error";

  // Enhanced editing state
  editSession: EditSession | null;
  validationState: ValidationResult | null;
  isDraggingVertex: boolean;
  multiSelectMode: boolean;
  reshapeActive: boolean;
  gridSnappingEnabled: boolean;
  featureSnappingEnabled: boolean;
  snapTolerancePx: number;
  gridSize: number; // Grid size in meters
  snapshotThrottleMs?: number;

  // Edit session management state
  activeSessions: Map<string, EditSession>;
  visualElements: Map<string, VisualElement>;
  polygonVisualStates: Map<number, VisualState>;

  // Enhanced edit session manager
  editSessionManager: EditSessionManager;

  // Polygon distances
  polygonDistances: Array<{
    fromPolygonId: number;
    toPolygonId: number;
    distance: number;
  }>;

  // Individual polygon perimeters
  polygonPerimeters: Array<{
    polygonId: number;
    perimeter: number;
  }>;

  // Data isolation boundary
  boundaryPolygon: PolygonFeature | null;

  // Map state
  mapLoaded: boolean;
  isOffline: boolean;
  cursor: { lng: number; lat: number } | null;

  // Actions
  setMode: (mode: Mode) => void;
  setDrawCoords: (coords: Coord[]) => void;
  addDrawCoord: (coord: Coord) => void;
  clearDrawCoords: () => void;
  setDrawDistance: (distance: number | null) => void;

  setPolygons: (polygons: PolygonFeature[]) => void;
  addPolygon: (polygon: PolygonFeature) => void;
  updatePolygon: (index: number, polygon: PolygonFeature) => void;
  deletePolygon: (index: number) => void;
  clearAllPolygons: () => void;

  // Backend sync
  loadPolygonsFromBackend: (projectId?: string) => Promise<void>;

  setSelectedPolygonId: (id: number | null) => void;
  setEditingVertex: (
    vertex: { polygonId: number; vertexIndex: number } | null
  ) => void;
  updateVertexPosition: (
    polygonId: number,
    vertexIndex: number,
    newPosition: Coord
  ) => void;
  updateVertexPositionSilent: (
    polygonId: number,
    vertexIndex: number,
    newPosition: Coord
  ) => void;
  addVertex: (
    polygonId: number,
    insertIndex: number,
    newPosition: Coord
  ) => void;
  deleteVertex: (polygonId: number, vertexIndex: number) => void;

  setSiteArea: (area: number | null) => void;
  setSitePerimeter: (perimeter: number | null) => void;
  calculateAndSetArea: (polygonId: number) => void;
  calculateAndSetPerimeter: (polygonId: number) => void;

  // Data isolation actions
  setBoundaryPolygon: (polygon: PolygonFeature | null) => void;
  isPointInBoundary: (point: Coord) => boolean;
  filterDataByBoundary: <T extends { coordinates: Coord[] }>(data: T[]) => T[];

  setMapLoaded: (loaded: boolean) => void;
  setIsOffline: (offline: boolean) => void;
  setCursor: (cursor: { lng: number; lat: number } | null) => void;

  // Complex actions
  completePolygon: () => void;
  startDrawing: () => void;
  cancelDrawing: () => void;

  // Enhanced editing actions
  startEditSession: (polygonId: number) => void;
  endEditSession: (commit: boolean) => void;
  applyEditOperation: (operation: EditOperation) => void;
  undoEdit: () => void;
  redoEdit: () => void;
  validateGeometry: (polygon: PolygonFeature) => ValidationResult;
  validateOperation: (operation: EditOperation) => ValidationResult;
  setEditMode: (mode: EditMode) => void;
  setMultiSelectMode: (enabled: boolean) => void;
  setReshapeActive: (active: boolean) => void;
  selectVertex: (vertexIndex: number, addToSelection?: boolean) => void;
  deselectVertex: (vertexIndex: number) => void;
  clearVertexSelection: () => void;

  // Edit session management actions
  startBoundaryEdit: (polygonId: number) => string; // returns session ID
  updateBoundaryEdit: (sessionId: string, changes: VertexChange[]) => void;
  commitBoundaryEdit: (sessionId: string) => Promise<CommitResult>;
  cancelBoundaryEdit: (sessionId: string) => void;

  // Enhanced edit session actions
  getEditSessionStats: () => any;
  cleanupCompletedSessions: () => void;
  retryFailedCommit: (sessionId: string) => Promise<CommitResult>;

  // MapboxDraw synchronization actions
  syncWithMapboxDraw: (polygonId: number, drawFeature: any) => void;
  validatePolygonConsistency: (polygonId: number) => ValidationResult;

  // Visual state management actions
  setPolygonVisualState: (
    polygonId: number,
    state: Partial<VisualState>
  ) => void;
  getPolygonVisualState: (polygonId: number) => VisualState;
  registerVisualElement: (element: VisualElement) => void;
  unregisterVisualElement: (elementId: string) => void;
  clearTemporaryVisuals: () => void;

  // Validation actions
  setValidationState: (validation: ValidationResult | null) => void;
  clearValidation: () => void;

  // Grid snapping actions
  setGridSnappingEnabled: (enabled: boolean) => void;
  setGridSize: (size: number) => void;
  snapToGrid: (coord: Coord) => Coord;
  setFeatureSnappingEnabled: (enabled: boolean) => void;
  setSnapTolerancePx: (px: number) => void;

  // Polygon distance actions
  calculatePolygonDistances: () => void;
  clearPolygonDistances: () => void;

  // Polygon perimeter actions
  calculateAllPerimeters: () => void;
  clearPolygonPerimeters: () => void;

  // Camera control actions
  fitToPolygon: (polygonId: number) => void;

  // Visibility toggle actions
  setShowExistingPolygons: (show: boolean) => void;

  // Save status actions
  setSaveStatus: (status: "idle" | "saving" | "saved" | "error") => void;
}

export const usePolygonStore = create<PolygonState>()(
  persist(
    (set, get) => ({
      // Initial state
      mode: "view",
      editMode: "2d-basic",
      drawCoords: [],
      polygons: [],
      selectedPolygonId: null,
      editingVertex: null,
      siteArea: null,
      drawDistance: null,
      sitePerimeter: null,
      showExistingPolygons: false,
      saveStatus: "idle",
      polygonDistances: [],
      polygonPerimeters: [],
      boundaryPolygon: null,
      mapLoaded: false,
      isOffline: false,
      cursor: null,

      // Enhanced editing state
      editSession: null,
      validationState: null,
      isDraggingVertex: false,
      multiSelectMode: false,
      reshapeActive: false,
      gridSnappingEnabled: false,
      featureSnappingEnabled: true,
      snapTolerancePx: 10,
      gridSize: 10, // 10 meters default
      snapshotThrottleMs: 120,

      // Edit session management state
      activeSessions: new Map(),
      visualElements: new Map(),
      polygonVisualStates: new Map(),

      // Enhanced edit session manager
      editSessionManager: new EditSessionManager({
        maxRetries: 3,
        retryDelayMs: 1000,
        validationEnabled: true,
        autoCleanup: true,
        commitTimeoutMs: 5000,
      }),

      // Basic setters
      setMode: (mode) => set({ mode }),
      setEditMode: (editMode) => set({ editMode }),
      setMultiSelectMode: (multiSelectMode) => set({ multiSelectMode }),
      setReshapeActive: (reshapeActive) => set({ reshapeActive }),
      setValidationState: (validationState) => set({ validationState }),
      setDrawCoords: (drawCoords) => set({ drawCoords }),
      addDrawCoord: (coord) =>
        set((state) => ({
          drawCoords: [...state.drawCoords, coord],
        })),
      clearDrawCoords: () => set({ drawCoords: [] }),
      setDrawDistance: (drawDistance) => set({ drawDistance }),

      setPolygons: (polygons) => set({ polygons }),
      addPolygon: (polygon) =>
        set((state) => ({
          polygons: [...state.polygons, polygon],
        })),
      updatePolygon: (index, polygon) =>
        set((state) => {
          const updatedPolygons = state.polygons.map((p, i) =>
            i === index ? polygon : p
          );

          // If the updated polygon is the boundary polygon, update it too
          let newBoundaryPolygon = state.boundaryPolygon;
          if (state.boundaryPolygon && state.selectedPolygonId === index) {
            newBoundaryPolygon = polygon;
          }

          // Push throttled history snapshot when editing this polygon
          const now = Date.now();
          let editSession = state.editSession ? { ...state.editSession } : null;
          if (editSession && editSession.polygonId === index) {
            const throttle = state.snapshotThrottleMs ?? 120;
            const shouldPush =
              !editSession.lastSnapshotAt ||
              now - editSession.lastSnapshotAt >= throttle;
            if (shouldPush) {
              const limit = editSession.historyLimit ?? 100;
              const snap = JSON.parse(
                JSON.stringify(polygon)
              ) as PolygonFeature;
              const snaps = [...editSession.historySnapshots, snap];
              // Cap history size
              const capped =
                snaps.length > limit
                  ? snaps.slice(snaps.length - limit)
                  : snaps;
              editSession.historySnapshots = capped;
              editSession.futureSnapshots = [];
              editSession.lastSnapshotAt = now;
            }
          }

          // Persist to backend (fire-and-forget)
          try {
            const persisted = updatedPolygons[index];
            const dbId = (persisted as any)?.properties?.dbId as
              | string
              | undefined;
            const projectId =
              (persisted as any)?.properties?.projectId || "default";
            const body = {
              id: dbId,
              projectId,
              geometry: persisted.geometry,
              properties: persisted.properties,
            } as any;
            setTimeout(async () => {
              try {
                if (dbId) {
                  await fetch(`/api/polygons/${encodeURIComponent(dbId)}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                  });
                } else {
                  const res = await fetch(`/api/polygons`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ ...body, id: undefined }),
                  });
                  const json = await res.json();
                  const newId = json?.data?.id as string | undefined;
                  if (newId) {
                    set((s) => {
                      const polys = s.polygons.slice();
                      const poly = { ...polys[index] } as any;
                      poly.properties = {
                        ...(poly.properties || {}),
                        dbId: newId,
                        projectId,
                      };
                      polys[index] = poly;
                      return { polygons: polys } as Partial<PolygonState>;
                    });
                  }
                }
              } catch (e) {
                console.warn("Failed to persist polygon update:", e);
              }
            }, 0);
          } catch {}

          return {
            polygons: updatedPolygons,
            boundaryPolygon: newBoundaryPolygon,
            editSession: editSession ?? state.editSession,
          } as PolygonState;
        }),
      deletePolygon: (index) => {
        // Enhanced deletion with proper cleanup
        set((state) => {
          const newPolygons = state.polygons.filter((_, i) => i !== index);
          const newState: Partial<PolygonState> = {
            polygons: newPolygons,
            selectedPolygonId:
              state.selectedPolygonId === index
                ? null
                : state.selectedPolygonId !== null &&
                  state.selectedPolygonId > index
                ? state.selectedPolygonId - 1
                : state.selectedPolygonId,
            siteArea: state.selectedPolygonId === index ? null : state.siteArea,
            sitePerimeter:
              state.selectedPolygonId === index ? null : state.sitePerimeter,
          };

          // Clear boundary polygon if it was the deleted polygon
          if (state.boundaryPolygon && index === state.polygons.length - 1) {
            newState.boundaryPolygon = null;
          }

          // Recalculate distances if there are still multiple polygons
          if (newPolygons.length > 1) {
            setTimeout(() => get().calculatePolygonDistances(), 0);
          } else {
            newState.polygonDistances = [];
          }

          // Clear perimeters if no polygons left
          if (newPolygons.length === 0) {
            newState.polygonPerimeters = [];
          }

          // Force cleanup of MapLibre layers and MapboxDraw features
          setTimeout(() => {
            // This will be handled by the MapWidget component
            // which has access to the map instance and editLayerRef
            if (typeof window !== "undefined") {
              // Dispatch custom event to trigger cleanup in MapWidget
              window.dispatchEvent(
                new CustomEvent("polygonDeleted", {
                  detail: { deletedIndex: index },
                })
              );
            }
          }, 0);

          // Persist deletion to backend
          try {
            const toDelete = state.polygons[index] as any;
            const dbId = toDelete?.properties?.dbId as string | undefined;
            if (dbId) {
              setTimeout(async () => {
                try {
                  await fetch(`/api/polygons/${encodeURIComponent(dbId)}`, {
                    method: "DELETE",
                  });
                } catch (e) {
                  console.warn("Failed to delete polygon in backend:", e);
                }
              }, 0);
            }
          } catch {}

          return newState as PolygonState;
        });
      },
      clearAllPolygons: () =>
        set({
          polygons: [],
          selectedPolygonId: null,
          siteArea: null,
          polygonDistances: [],
        }),

      // Backend sync: load all polygons for a project
      loadPolygonsFromBackend: async (projectId = "default") => {
        try {
          const res = await fetch(
            `/api/polygons?projectId=${encodeURIComponent(projectId)}`
          );
          const json = await res.json();
          if (json?.success && Array.isArray(json.data)) {
            const polys: PolygonFeature[] = json.data.map((p: any) => {
              const props = { ...(p.properties || {}) } as any;
              // Assign stable clientId for mapping Draw <-> Store
              if (!props.clientId) {
                try {
                  const { v4: uuidv4 } = require("uuid");
                  props.clientId = uuidv4();
                } catch {
                  props.clientId = `cid-${Date.now()}-${Math.random()
                    .toString(36)
                    .slice(2, 9)}`;
                }
              }
              props.dbId = p.id;
              props.projectId = p.projectId;
              return {
                type: "Feature",
                geometry: p.geometry,
                properties: props,
              } as PolygonFeature;
            });
            set({ polygons: polys });
          }
        } catch (e) {
          console.warn("Failed to load polygons from backend:", e);
        }
      },

      setSelectedPolygonId: (selectedPolygonId) => set({ selectedPolygonId }),
      setEditingVertex: (editingVertex) => set({ editingVertex }),

      updateVertexPosition: (polygonId, vertexIndex, newPosition) =>
        set((state) => {
          const polygon = state.polygons[polygonId];
          if (!polygon) return state;

          const coords = [...polygon.geometry.coordinates[0]];
          coords[vertexIndex] = newPosition;
          // Ensure the polygon remains closed
          coords[coords.length - 1] = coords[0];

          const updatedPolygon = {
            ...polygon,
            geometry: {
              ...polygon.geometry,
              coordinates: [coords],
            },
          };

          const updatedPolygons = state.polygons.map((p, i) =>
            i === polygonId ? updatedPolygon : p
          );

          // Recalculate area and perimeter for the updated polygon
          setTimeout(() => {
            const {
              calculateAndSetArea,
              calculateAndSetPerimeter,
              calculatePolygonDistances,
            } = get();
            calculateAndSetArea(polygonId);
            calculateAndSetPerimeter(polygonId);

            // Recalculate distances if there are multiple polygons
            if (updatedPolygons.length > 1) {
              calculatePolygonDistances();
            }
          }, 0);

          return { polygons: updatedPolygons };
        }),

      updateVertexPositionSilent: (polygonId, vertexIndex, newPosition) =>
        set((state) => {
          const polygon = state.polygons[polygonId];
          if (!polygon) return state;

          const coords = [...polygon.geometry.coordinates[0]];
          coords[vertexIndex] = newPosition;
          // Ensure the polygon remains closed
          coords[coords.length - 1] = coords[0];

          const updatedPolygon = {
            ...polygon,
            geometry: {
              ...polygon.geometry,
              coordinates: [coords],
            },
          };

          const updatedPolygons = state.polygons.map((p, i) =>
            i === polygonId ? updatedPolygon : p
          );

          // No recalculations during drag - just update the polygon
          return { polygons: updatedPolygons };
        }),

      addVertex: (polygonId, insertIndex, newPosition) =>
        set((state) => {
          const polygon = state.polygons[polygonId];
          if (!polygon) return state;

          const coords = [...polygon.geometry.coordinates[0]];
          coords.splice(insertIndex, 0, newPosition);
          // Ensure the polygon remains closed
          coords[coords.length - 1] = coords[0];

          const updatedPolygon = {
            ...polygon,
            geometry: {
              ...polygon.geometry,
              coordinates: [coords],
            },
          };

          const updatedPolygons = state.polygons.map((p, i) =>
            i === polygonId ? updatedPolygon : p
          );

          // Recalculate metrics
          setTimeout(() => {
            const {
              calculateAndSetArea,
              calculateAndSetPerimeter,
              calculatePolygonDistances,
            } = get();
            calculateAndSetArea(polygonId);
            calculateAndSetPerimeter(polygonId);

            if (updatedPolygons.length > 1) {
              calculatePolygonDistances();
            }
          }, 0);

          return { polygons: updatedPolygons };
        }),

      deleteVertex: (polygonId, vertexIndex) =>
        set((state) => {
          const polygon = state.polygons[polygonId];
          if (!polygon) return state;

          const coords = [...polygon.geometry.coordinates[0]];

          // Don't allow deletion if polygon would have less than 3 vertices
          if (coords.length <= 4) return state; // 4 because of duplicate closing point

          coords.splice(vertexIndex, 1);
          // Ensure the polygon remains closed
          coords[coords.length - 1] = coords[0];

          const updatedPolygon = {
            ...polygon,
            geometry: {
              ...polygon.geometry,
              coordinates: [coords],
            },
          };

          const updatedPolygons = state.polygons.map((p, i) =>
            i === polygonId ? updatedPolygon : p
          );

          // Recalculate metrics
          setTimeout(() => {
            const {
              calculateAndSetArea,
              calculateAndSetPerimeter,
              calculatePolygonDistances,
            } = get();
            calculateAndSetArea(polygonId);
            calculateAndSetPerimeter(polygonId);

            if (updatedPolygons.length > 1) {
              calculatePolygonDistances();
            }
          }, 0);

          return { polygons: updatedPolygons };
        }),

      setSiteArea: (siteArea) => set({ siteArea }),
      setSitePerimeter: (sitePerimeter) => set({ sitePerimeter }),
      calculateAndSetArea: (polygonId) => {
        const { polygons } = get();
        const polygon = polygons[polygonId];
        if (polygon) {
          const coords = polygon.geometry.coordinates[0];
          const poly = turfPolygon([coords]);
          const areaMeters = area(poly);
          set({ siteArea: areaMeters });
        }
      },

      calculateAndSetPerimeter: (polygonId) => {
        const { polygons } = get();
        const polygon = polygons[polygonId];
        if (polygon) {
          try {
            const coords = polygon.geometry.coordinates[0];
            const line = lineString(coords.slice(0, -1)); // Remove duplicate closing point
            const perimeterKm = length(line, { units: "kilometers" });
            set({ sitePerimeter: perimeterKm * 1000 }); // Convert to meters
          } catch (error) {
            console.error("Error calculating perimeter:", error);
          }
        }
      },

      // Data isolation actions
      setBoundaryPolygon: (boundaryPolygon) => set({ boundaryPolygon }),

      isPointInBoundary: (point) => {
        const { boundaryPolygon } = get();
        if (!boundaryPolygon) return true; // If no boundary, include all data

        try {
          // Create a point feature from the input point
          const pointFeature = {
            type: "Feature" as const,
            geometry: {
              type: "Point" as const,
              coordinates: point,
            },
            properties: {},
          };

          // Import TurfJS dynamically to avoid SSR issues
          if (typeof window !== "undefined") {
            const {
              booleanPointInPolygon,
            } = require("@turf/boolean-point-in-polygon");
            return booleanPointInPolygon(pointFeature, boundaryPolygon);
          }
          return true;
        } catch (error) {
          console.error("Error checking if point is in boundary:", error);
          return true;
        }
      },

      filterDataByBoundary: <T extends { coordinates: Coord[] }>(data: T[]) => {
        const { isPointInBoundary } = get();
        return data.filter((item) =>
          item.coordinates.some((coord) => isPointInBoundary(coord))
        );
      },

      setMapLoaded: (mapLoaded) => set({ mapLoaded }),
      setIsOffline: (isOffline) => set({ isOffline }),
      setCursor: (cursor) => set({ cursor }),

      // Complex actions
      completePolygon: () => {
        const {
          drawCoords,
          polygons,
          setSelectedPolygonId,
          calculateAndSetArea,
          calculateAndSetPerimeter,
        } = get();
        if (drawCoords.length < 3) return;

        const newPolygon: PolygonFeature = {
          type: "Feature",
          geometry: {
            type: "Polygon",
            coordinates: [[...drawCoords, drawCoords[0]]],
          },
          properties: {
            createdAt: Date.now(),
          },
        };

        const newPolygons = [...polygons, newPolygon];
        const newSelectedId = newPolygons.length - 1;

        // Switch to view mode after polygon completion for boundary selection
        set({
          polygons: newPolygons,
          selectedPolygonId: newSelectedId,
          mode: "view",
          drawCoords: [],
          boundaryPolygon: newPolygon,
          drawDistance: null,
          saveStatus: "saving",
        });

        calculateAndSetArea(newSelectedId);
        calculateAndSetPerimeter(newSelectedId);

        // Persist to backend (POST)
        setTimeout(async () => {
          try {
            const res = await fetch(`/api/polygons`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                projectId: "default",
                geometry: newPolygon.geometry,
                properties: newPolygon.properties,
              }),
            });
            const json = await res.json();
            const newId = json?.data?.id as string | undefined;
            if (newId) {
              set((s) => {
                const polys = s.polygons.slice();
                const poly = { ...polys[newSelectedId] } as any;
                poly.properties = {
                  ...(poly.properties || {}),
                  dbId: newId,
                  projectId: "default",
                };
                polys[newSelectedId] = poly;
                return { polygons: polys } as Partial<PolygonState>;
              });
            }
            set({ saveStatus: "saved" });
            setTimeout(() => set({ saveStatus: "idle" }), 2000);
          } catch (e) {
            console.warn("Failed to persist new polygon:", e);
            set({ saveStatus: "error" });
            setTimeout(() => set({ saveStatus: "idle" }), 2000);
          }
        }, 0);

        // Calculate distances between polygons if there are multiple
        if (newPolygons.length > 1) {
          get().calculatePolygonDistances();
        }

        // Calculate perimeters for all polygons
        get().calculateAllPerimeters();
      },

      startDrawing: () =>
        set({
          mode: "draw",
          drawCoords: [],
          selectedPolygonId: null,
          siteArea: null,
          drawDistance: null,
          polygonDistances: [],
        }),

      cancelDrawing: () =>
        set({
          mode: "view",
          drawCoords: [],
          editingVertex: null,
          drawDistance: null,
          polygonDistances: [],
          // Don't clear boundaryPolygon here as it represents the last completed polygon
        }),

      // Polygon distance actions
      calculatePolygonDistances: () =>
        set((state) => {
          const { polygons } = state;
          const newPolygonDistances: Array<{
            fromPolygonId: number;
            toPolygonId: number;
            distance: number;
          }> = [];

          // Calculate distances between all pairs of polygons
          for (let i = 0; i < polygons.length; i++) {
            for (let j = i + 1; j < polygons.length; j++) {
              const polygon1 = polygons[i];
              const polygon2 = polygons[j];

              if (polygon1 && polygon2) {
                // Get the center points of both polygons
                const coords1 = polygon1.geometry.coordinates[0];
                const coords2 = polygon2.geometry.coordinates[0];

                // Calculate center points
                const center1 = coords1.reduce(
                  (acc, coord) => [acc[0] + coord[0], acc[1] + coord[1]],
                  [0, 0]
                );
                center1[0] /= coords1.length;
                center1[1] /= coords1.length;

                const center2 = coords2.reduce(
                  (acc, coord) => [acc[0] + coord[0], acc[1] + coord[1]],
                  [0, 0]
                );
                center2[0] /= coords2.length;
                center2[1] /= coords2.length;

                // Calculate distance between center points
                const point1 = point(center1);
                const point2 = point(center2);
                const dist = distance(point1, point2, { units: "meters" });

                newPolygonDistances.push({
                  fromPolygonId: i,
                  toPolygonId: j,
                  distance: dist,
                });
              }
            }
          }

          return { polygonDistances: newPolygonDistances };
        }),

      clearPolygonDistances: () => set({ polygonDistances: [] }),

      // Polygon perimeter actions
      calculateAllPerimeters: () =>
        set((state) => {
          const { polygons } = state;
          const newPolygonPerimeters: Array<{
            polygonId: number;
            perimeter: number;
          }> = [];

          polygons.forEach((polygon, index) => {
            try {
              const coords = polygon.geometry.coordinates[0];
              const line = lineString(coords.slice(0, -1)); // Remove duplicate closing point
              const perimeterKm = length(line, { units: "kilometers" });
              const perimeterMeters = perimeterKm * 1000;

              newPolygonPerimeters.push({
                polygonId: index,
                perimeter: perimeterMeters,
              });
            } catch (error) {
              console.error(
                `Error calculating perimeter for polygon ${index}:`,
                error
              );
            }
          });

          return { polygonPerimeters: newPolygonPerimeters };
        }),

      clearPolygonPerimeters: () => set({ polygonPerimeters: [] }),

      // Enhanced editing actions
      startEditSession: (polygonId) => {
        // Use the new startBoundaryEdit method for consistency
        const sessionId = get().startBoundaryEdit(polygonId);
        // Set as temporary boundary for focus during editing
        const { polygons, setBoundaryPolygon } = get();
        if (polygons[polygonId]) {
          setBoundaryPolygon(polygons[polygonId]);
        }
        // Hide existing during edit
        get().setShowExistingPolygons(false);
        return sessionId;
      },

      endEditSession: async (commit) => {
        const state = get();
        if (!state.editSession) return;

        if (commit) {
          await get().commitBoundaryEdit(state.editSession.id);
        } else {
          get().cancelBoundaryEdit(state.editSession.id);
        }
        // Restore visibility after edit ends
        get().setShowExistingPolygons(true);
        // Clear temporary boundary
        get().setBoundaryPolygon(null);
      },

      applyEditOperation: (operation) =>
        set((state) => {
          if (!state.editSession) return state;

          // Validate operation
          const validation = get().validateOperation(operation);
          if (!validation.isValid) {
            return { ...state, validationState: validation } as PolygonState;
          }

          // Apply operation and update session
          const session = { ...state.editSession };
          session.history.push(operation);
          session.future = []; // Clear redo stack

          return { ...state, editSession: session } as PolygonState;
        }),

      validateOperation: (operation) => {
        const state = get();
        if (!state.editSession)
          return {
            isValid: true,
            errors: [],
            warnings: [],
          } as ValidationResult;

        // Simulate validation - in real implementation would check geometry
        const errors: ValidationError[] = [];
        const warnings: ValidationWarning[] = [];

        if (operation.type === "vertex-delete") {
          const polygon = state.polygons[state.editSession.polygonId];
          const coords = polygon.geometry.coordinates[0];
          if (coords.length <= 4) {
            errors.push({
              type: "min-vertices",
              message: "Polygon must have at least 3 vertices",
              severity: "error",
            });
          }
        }

        return {
          isValid: errors.length === 0,
          errors,
          warnings,
        };
      },

      validateGeometry: (polygon) => {
        const { polygons, selectedPolygonId } = get();
        const errors: ValidationError[] = [];
        const warnings: ValidationWarning[] = [];

        try {
          const coords = polygon.geometry.coordinates[0];

          // Check minimum vertices
          if (coords.length < 4) {
            errors.push({
              type: "min-vertices",
              message: "Polygon must have at least 3 vertices",
              severity: "error",
            });
          }

          // Check maximum vertices
          if (coords.length > 101) {
            warnings.push({
              type: "complex-geometry",
              message: "Polygon has many vertices - may impact performance",
            });
          }

          // Check area
          const poly = turfPolygon([coords]);
          const areaMeters = area(poly);
          if (areaMeters < 100) {
            warnings.push({
              type: "near-minimum",
              message: "Polygon area is very small",
            });
          }

          // Check for overlaps with other polygons using point-in-polygon detection
          polygons.forEach((existingPolygon, index) => {
            // Don't check against itself
            if (index === selectedPolygonId) return;

            try {
              const existingCoords = existingPolygon.geometry.coordinates[0];
              let hasOverlap = false;

              // Check if any vertex of current polygon is inside existing polygon
              for (const coord of coords.slice(0, -1)) {
                // Skip duplicate closing point
                if (typeof window !== "undefined") {
                  const {
                    booleanPointInPolygon,
                  } = require("@turf/boolean-point-in-polygon");
                  const testPoint = point(coord);
                  if (booleanPointInPolygon(testPoint, existingPolygon)) {
                    hasOverlap = true;
                    break;
                  }
                }
              }

              // Check if any vertex of existing polygon is inside current polygon
              if (!hasOverlap) {
                for (const coord of existingCoords.slice(0, -1)) {
                  if (typeof window !== "undefined") {
                    const {
                      booleanPointInPolygon,
                    } = require("@turf/boolean-point-in-polygon");
                    const testPoint = point(coord);
                    if (booleanPointInPolygon(testPoint, polygon)) {
                      hasOverlap = true;
                      break;
                    }
                  }
                }
              }

              if (hasOverlap) {
                warnings.push({
                  type: "complex-geometry",
                  message: `Overlaps with existing boundary ${index + 1}`,
                });
              }
            } catch (overlapError) {
              // Non-fatal - continue validation
              console.warn("Could not check overlap:", overlapError);
            }
          });

          return {
            isValid: errors.length === 0,
            errors,
            warnings,
          } as ValidationResult;
        } catch (error) {
          return {
            isValid: false,
            errors: [
              {
                type: "invalid-geometry",
                message: "Invalid polygon geometry",
                severity: "error",
              },
            ],
            warnings: [],
          } as ValidationResult;
        }
      },

      undoEdit: () =>
        set((state) => {
          if (!state.editSession) return state;
          const { editSession, polygons } = state;
          const hist = [
            ...(editSession as any).historySnapshots,
          ] as PolygonFeature[];
          if (!hist || hist.length <= 1) return state;
          const future = [
            ...(editSession as any).futureSnapshots,
          ] as PolygonFeature[];
          const current = hist.pop()!;
          future.push(current);
          const prev = hist[hist.length - 1];
          const newPolys = [...polygons];
          newPolys[editSession.polygonId] = JSON.parse(JSON.stringify(prev));
          // Recalculate metrics for the active polygon
          try {
            const { calculateAndSetArea, calculateAndSetPerimeter } = get();
            setTimeout(() => {
              calculateAndSetArea(editSession.polygonId);
              calculateAndSetPerimeter(editSession.polygonId);
            }, 0);
          } catch {}
          return {
            ...state,
            polygons: newPolys,
            editSession: {
              ...editSession,
              historySnapshots: hist,
              futureSnapshots: future,
            } as any,
          } as PolygonState;
        }),

      redoEdit: () =>
        set((state) => {
          if (!state.editSession) return state;
          const { editSession, polygons } = state;
          const future = [
            ...(editSession as any).futureSnapshots,
          ] as PolygonFeature[];
          if (!future || future.length === 0) return state;
          const hist = [
            ...(editSession as any).historySnapshots,
          ] as PolygonFeature[];
          const next = future.pop()!;
          hist.push(next);
          const newPolys = [...polygons];
          newPolys[editSession.polygonId] = JSON.parse(JSON.stringify(next));
          // Recalculate metrics for the active polygon
          try {
            const { calculateAndSetArea, calculateAndSetPerimeter } = get();
            setTimeout(() => {
              calculateAndSetArea(editSession.polygonId);
              calculateAndSetPerimeter(editSession.polygonId);
            }, 0);
          } catch {}
          return {
            ...state,
            polygons: newPolys,
            editSession: {
              ...editSession,
              historySnapshots: hist,
              futureSnapshots: future,
            } as any,
          } as PolygonState;
        }),

      selectVertex: (vertexIndex, addToSelection = false) =>
        set((state) => {
          if (!state.editSession) return state;

          const session = { ...state.editSession };
          if (!addToSelection) {
            session.selectedVertices = [vertexIndex];
          } else if (!session.selectedVertices.includes(vertexIndex)) {
            session.selectedVertices.push(vertexIndex);
          }

          // Update vertex selection state
          session.vertices = session.vertices.map((vertex, index) => ({
            ...vertex,
            isSelected: session.selectedVertices.includes(index),
          }));

          return { ...state, editSession: session } as PolygonState;
        }),

      deselectVertex: (vertexIndex) =>
        set((state) => {
          if (!state.editSession) return state;

          const session = { ...state.editSession };
          session.selectedVertices = session.selectedVertices.filter(
            (i) => i !== vertexIndex
          );

          session.vertices = session.vertices.map((vertex, index) => ({
            ...vertex,
            isSelected: session.selectedVertices.includes(index),
          }));

          return { ...state, editSession: session } as PolygonState;
        }),

      clearVertexSelection: () =>
        set((state) => {
          if (!state.editSession) return state;
          const session = { ...state.editSession };
          session.selectedVertices = [];
          session.vertices = session.vertices.map((vertex) => ({
            ...vertex,
            isSelected: false,
          }));

          return { ...state, editSession: session } as PolygonState;
        }),

      clearValidation: () => set({ validationState: null }),

      // Edit session management actions
      startBoundaryEdit: (polygonId) => {
        const state = get();
        const polygon = state.polygons[polygonId];
        if (!polygon) {
          throw new Error(`Polygon with ID ${polygonId} not found`);
        }

        // Create session using the enhanced EditSessionManager
        const esmSession = state.editSessionManager.createSession(
          polygonId,
          polygon
        );
        const now = Date.now();

        // Create legacy session for backward compatibility
        const session: EditSession = {
          id: esmSession.id,
          polygonId,
          originalPolygon: esmSession.originalPolygon,
          currentPolygon: esmSession.currentPolygon,
          temporaryChanges: esmSession.temporaryChanges,
          visualElements: esmSession.visualElements,
          vertices: polygon.geometry.coordinates[0]
            .slice(0, -1)
            .map((coord) => ({
              position: coord as Coord,
              constraints: [],
              isSelected: false,
            })),
          selectedVertices: [],
          transform: { type: "none" },
          history: [],
          future: [],
          historySnapshots: [JSON.parse(JSON.stringify(polygon))],
          futureSnapshots: [],
          lastSnapshotAt: now,
          historyLimit: 100,
          state: esmSession.state,
          startTime: esmSession.startTime,
          lastUpdateTime: esmSession.lastUpdateTime,
        };

        set((state) => {
          const newActiveSessions = new Map(state.activeSessions);
          newActiveSessions.set(esmSession.id, session);

          const newVisualStates = new Map(state.polygonVisualStates);
          newVisualStates.set(polygonId, {
            isEditing: true,
            hasTemporaryChanges: false,
            visualElements: [],
            lastCleanupTime: now,
          });

          return {
            ...state,
            activeSessions: newActiveSessions,
            polygonVisualStates: newVisualStates,
            editSession: session,
            selectedPolygonId: polygonId,
            mode: "edit" as Mode,
          };
        });

        return esmSession.id;
      },

      updateBoundaryEdit: (sessionId, changes) => {
        set((state) => {
          const session = state.activeSessions.get(sessionId);
          if (!session || session.state !== "active") {
            console.warn(`Edit session ${sessionId} not found or not active`);
            return state;
          }

          // Update session using EditSessionManager
          const updateSuccess = state.editSessionManager.updateSession(
            sessionId,
            changes
          );
          if (!updateSuccess) {
            console.warn(
              `Failed to update session ${sessionId} in EditSessionManager`
            );
            return state;
          }

          // Get updated session from manager
          const esmSession = state.editSessionManager.getSession(sessionId);
          if (!esmSession) {
            console.warn(
              `Session ${sessionId} not found in EditSessionManager after update`
            );
            return state;
          }

          const now = Date.now();
          const updatedSession: EditSession = {
            ...session,
            temporaryChanges: esmSession.temporaryChanges,
            currentPolygon: esmSession.currentPolygon,
            lastUpdateTime: esmSession.lastUpdateTime,
            state: esmSession.state,
          };

          const newActiveSessions = new Map(state.activeSessions);
          newActiveSessions.set(sessionId, updatedSession);

          const newVisualStates = new Map(state.polygonVisualStates);
          const currentVisualState = newVisualStates.get(session.polygonId) || {
            isEditing: true,
            hasTemporaryChanges: false,
            visualElements: [],
            lastCleanupTime: now,
          };

          newVisualStates.set(session.polygonId, {
            ...currentVisualState,
            hasTemporaryChanges: changes.length > 0,
          });

          return {
            ...state,
            activeSessions: newActiveSessions,
            polygonVisualStates: newVisualStates,
            editSession: updatedSession,
          };
        });
      },

      commitBoundaryEdit: async (sessionId) => {
        const state = get();
        const session = state.activeSessions.get(sessionId);

        if (!session || session.state !== "active") {
          console.warn(`Edit session ${sessionId} not found or not active`);
          return {
            success: false,
            sessionId,
            error: new Error(
              `Edit session ${sessionId} not found or not active`
            ),
            retryCount: 0,
          };
        }

        // Create persist function for the EditSessionManager
        const persistFunction = async (
          polygonId: number,
          polygon: PolygonFeature
        ): Promise<void> => {
          return new Promise((resolve, reject) => {
            try {
              // Update the polygon in the store
              const { updatePolygon } = get();
              updatePolygon(polygonId, polygon);

              // Simulate async persistence (in real app this might be API call)
              setTimeout(() => {
                resolve();
              }, 100);
            } catch (error) {
              reject(error);
            }
          });
        };

        try {
          // Use EditSessionManager for enhanced commit with validation and retry logic
          const commitResult = await state.editSessionManager.commitSession(
            sessionId,
            persistFunction
          );

          if (commitResult.success) {
            // Update store state to reflect successful commit
            set((state) => {
              const newActiveSessions = new Map(state.activeSessions);
              newActiveSessions.delete(sessionId);

              const newVisualStates = new Map(state.polygonVisualStates);
              newVisualStates.set(session.polygonId, {
                isEditing: false,
                hasTemporaryChanges: false,
                visualElements: [],
                lastCleanupTime: Date.now(),
              });

              return {
                ...state,
                activeSessions: newActiveSessions,
                polygonVisualStates: newVisualStates,
                editSession: null,
                mode: "view" as Mode,
              };
            });

            console.log(
              `Successfully committed edit session ${sessionId} after ${commitResult.retryCount} attempts`
            );
          } else {
            console.error(
              `Failed to commit edit session ${sessionId}:`,
              commitResult.error
            );

            // Update session state with error information
            set((state) => {
              const esmSession = state.editSessionManager.getSession(sessionId);
              if (esmSession) {
                const newActiveSessions = new Map(state.activeSessions);
                const errorSession: EditSession = {
                  ...session,
                  state: esmSession.state,
                  lastUpdateTime: esmSession.lastUpdateTime,
                };
                newActiveSessions.set(sessionId, errorSession);

                return {
                  ...state,
                  activeSessions: newActiveSessions,
                  editSession: errorSession,
                };
              }
              return state;
            });
          }

          return commitResult;
        } catch (error) {
          console.error("Unexpected error during commit:", error);
          return {
            success: false,
            sessionId,
            error: error instanceof Error ? error : new Error(String(error)),
            retryCount: 0,
          };
        }
      },

      cancelBoundaryEdit: (sessionId) => {
        set((state) => {
          const session = state.activeSessions.get(sessionId);
          if (!session) {
            console.warn(`Edit session ${sessionId} not found`);
            return state;
          }

          // Cancel session using EditSessionManager
          const cancelSuccess =
            state.editSessionManager.cancelSession(sessionId);
          if (!cancelSuccess) {
            console.warn(
              `Failed to cancel session ${sessionId} in EditSessionManager`
            );
          }

          // Clean up visual elements from legacy session
          session.visualElements.forEach((element) => {
            try {
              element.cleanup();
            } catch (error) {
              console.warn("Error cleaning up visual element:", error);
            }
          });

          const newActiveSessions = new Map(state.activeSessions);
          newActiveSessions.delete(sessionId);

          const newVisualElements = new Map(state.visualElements);
          session.visualElements.forEach((element) => {
            newVisualElements.delete(element.id);
          });

          const newVisualStates = new Map(state.polygonVisualStates);
          newVisualStates.set(session.polygonId, {
            isEditing: false,
            hasTemporaryChanges: false,
            visualElements: [],
            lastCleanupTime: Date.now(),
          });

          return {
            ...state,
            activeSessions: newActiveSessions,
            visualElements: newVisualElements,
            polygonVisualStates: newVisualStates,
            editSession: null,
            mode: "view" as Mode,
          };
        });
      },

      // Visual state management actions
      setPolygonVisualState: (polygonId, partialState) => {
        set((state) => {
          const newVisualStates = new Map(state.polygonVisualStates);
          const currentState = newVisualStates.get(polygonId) || {
            isEditing: false,
            hasTemporaryChanges: false,
            visualElements: [],
            lastCleanupTime: Date.now(),
          };

          newVisualStates.set(polygonId, { ...currentState, ...partialState });

          return {
            ...state,
            polygonVisualStates: newVisualStates,
          };
        });
      },

      getPolygonVisualState: (polygonId) => {
        const state = get();
        return (
          state.polygonVisualStates.get(polygonId) || {
            isEditing: false,
            hasTemporaryChanges: false,
            visualElements: [],
            lastCleanupTime: Date.now(),
          }
        );
      },

      registerVisualElement: (element) => {
        set((state) => {
          const newVisualElements = new Map(state.visualElements);
          newVisualElements.set(element.id, element);

          return {
            ...state,
            visualElements: newVisualElements,
          };
        });
      },

      unregisterVisualElement: (elementId) => {
        set((state) => {
          const newVisualElements = new Map(state.visualElements);
          const element = newVisualElements.get(elementId);

          if (element) {
            try {
              element.cleanup();
            } catch (error) {
              console.warn("Error cleaning up visual element:", error);
            }
            newVisualElements.delete(elementId);
          }

          return {
            ...state,
            visualElements: newVisualElements,
          };
        });
      },

      clearTemporaryVisuals: () => {
        set((state) => {
          // Clean up all temporary visual elements
          state.visualElements.forEach((element) => {
            if (element.type === "temp-boundary") {
              try {
                element.cleanup();
              } catch (error) {
                console.warn("Error cleaning up temporary visual:", error);
              }
            }
          });

          const newVisualElements = new Map();
          state.visualElements.forEach((element, id) => {
            if (element.type !== "temp-boundary") {
              newVisualElements.set(id, element);
            }
          });

          return {
            ...state,
            visualElements: newVisualElements,
          };
        });
      },

      // Grid snapping actions
      setGridSnappingEnabled: (gridSnappingEnabled) =>
        set({ gridSnappingEnabled }),
      setGridSize: (gridSize) => set({ gridSize }),
      snapToGrid: (coord) => {
        const { gridSnappingEnabled, gridSize } = get();
        if (!gridSnappingEnabled) return coord;
        const { snapToBNGGrid } = require("../geo/snap");
        return snapToBNGGrid(coord, gridSize);
      },
      setFeatureSnappingEnabled: (featureSnappingEnabled) =>
        set({ featureSnappingEnabled }),
      setSnapTolerancePx: (snapTolerancePx) => set({ snapTolerancePx }),

      // Camera control actions
      fitToPolygon: (polygonId) => {
        const { polygons } = get();
        const polygon = polygons[polygonId];
        if (polygon && typeof window !== "undefined") {
          try {
            // Calculate bounds manually from polygon coordinates
            const coords = polygon.geometry.coordinates[0];
            let minLng = coords[0][0];
            let minLat = coords[0][1];
            let maxLng = coords[0][0];
            let maxLat = coords[0][1];

            coords.forEach(([lng, lat]) => {
              minLng = Math.min(minLng, lng);
              minLat = Math.min(minLat, lat);
              maxLng = Math.max(maxLng, lng);
              maxLat = Math.max(maxLat, lat);
            });

            // Dispatch custom event for MapWidget to handle camera fitting
            window.dispatchEvent(
              new CustomEvent("fitToBounds", {
                detail: {
                  bounds: [
                    [minLng, minLat],
                    [maxLng, maxLat],
                  ],
                  padding: 50,
                },
              })
            );
          } catch (error) {
            console.error("Error fitting to polygon bounds:", error);
          }
        }
      },

      // Visibility toggle actions
      setShowExistingPolygons: (show) => set({ showExistingPolygons: show }),

      // Save status actions
      setSaveStatus: (saveStatus) => set({ saveStatus }),

      // MapboxDraw synchronization actions
      syncWithMapboxDraw: (polygonId, drawFeature) => {
        set((state) => {
          if (!drawFeature || drawFeature.geometry.type !== "Polygon") {
            return state;
          }

          const updatedPolygon: PolygonFeature = {
            type: "Feature",
            geometry: drawFeature.geometry,
            properties: {
              ...drawFeature.properties,
              id: polygonId,
            },
          };

          const updatedPolygons = state.polygons.map((p, i) =>
            i === polygonId ? updatedPolygon : p
          );

          return { polygons: updatedPolygons };
        });
      },

      validatePolygonConsistency: (polygonId) => {
        const { polygons } = get();
        const polygon = polygons[polygonId];

        if (!polygon) {
          return {
            isValid: false,
            errors: [
              {
                type: "invalid-geometry" as const,
                message: "Polygon not found in store",
                severity: "error" as const,
              },
            ],
            warnings: [],
          };
        }

        // Use the existing validateGeometry method
        return get().validateGeometry(polygon);
      },

      // Enhanced edit session actions
      getEditSessionStats: () => {
        const state = get();
        return state.editSessionManager.getSessionStats();
      },

      cleanupCompletedSessions: () => {
        const state = get();
        const stats = state.editSessionManager.getSessionStats();

        // Clean up completed and cancelled sessions from the store
        set((currentState) => {
          const newActiveSessions = new Map(currentState.activeSessions);

          // Remove completed and cancelled sessions
          newActiveSessions.forEach((session, sessionId) => {
            if (
              session.state === "completed" ||
              session.state === "cancelled"
            ) {
              newActiveSessions.delete(sessionId);
            }
          });

          return {
            ...currentState,
            activeSessions: newActiveSessions,
          };
        });

        console.log(`Cleaned up sessions. Stats:`, stats);
      },

      retryFailedCommit: async (sessionId) => {
        const state = get();
        const session = state.activeSessions.get(sessionId);

        if (!session) {
          return {
            success: false,
            sessionId,
            error: new Error(`Session ${sessionId} not found`),
            retryCount: 0,
          };
        }

        // Retry the commit using the same logic as commitBoundaryEdit
        return get().commitBoundaryEdit(sessionId);
      },
    }),
    {
      name: "landvision-polygons",
      // Reduce persisted payload to avoid localStorage quota errors
      // We rely on backend loading to restore polygons; avoid persisting heavy geometry
      partialize: (_state) => ({
        // Intentionally empty to prevent quota exceeded
      }),
      onRehydrateStorage: () => (state) => {
        // Clean up any persisted edit sessions on rehydration
        if (state) {
          state.editSession = null;
          state.activeSessions = new Map();
          state.visualElements = new Map();
          state.polygonVisualStates = new Map();
          // Reinitialize EditSessionManager
          state.editSessionManager = new EditSessionManager({
            maxRetries: 3,
            retryDelayMs: 1000,
            validationEnabled: true,
            autoCleanup: true,
            commitTimeoutMs: 5000,
          });
        }
      },
    }
  )
);

// Add cleanup function for when the store is no longer needed
export const cleanupPolygonStore = () => {
  const state = usePolygonStore.getState();
  if (state.editSessionManager) {
    state.editSessionManager.cleanupAllSessions();
  }
};

// Add window beforeunload handler to cleanup sessions
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    cleanupPolygonStore();
  });
}
