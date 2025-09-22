/**
 * BoundaryEditController - Advanced polygon editing controller for MapLibre GL JS
 *
 * Provides smooth vertex dragging, midpoint insertion, validation, and robust geometry handling.
 * Integrates MapLibre GL JS with Mapbox GL Draw custom modes and Turf.js geometry operations.
 *
 * Features:
 * - Smooth vertex dragging with requestAnimationFrame
 * - Dynamic midpoint insertion
 * - Real-time geometry validation and sanitization
 * - Undo/redo functionality with configurable history limit
 * - Optional snapping (grid or features)
 * - Performance optimized for large polygons (1000+ vertices)
 * - Support for Polygon and MultiPolygon features
 */

import type { Map as MapLibreMap } from "maplibre-gl";
// Support both CommonJS and ESM builds of @mapbox/mapbox-gl-draw
const MapboxDrawModule = require("@mapbox/mapbox-gl-draw");
const MapboxDrawCtor = MapboxDrawModule?.default || MapboxDrawModule;
import type { Feature, Polygon, MultiPolygon } from "geojson";
import { DirectSelectBoundaryMode } from "./modes/direct_select_boundary";
import {
  sanitizePolygon,
  isValidPolygon,
  applyVertexMove,
  insertVertexAtSegmentMidpoint,
  removeVertex,
} from "./utils/geometry";
import { HistoryManager } from "./utils/history";

export type BoundaryFeature = Feature<Polygon | MultiPolygon>;
export type LngLat = [number, number];

// Type definitions for better TypeScript support
interface MapboxDraw {
  add: (feature: any) => string[];
  delete: (id: string | string[]) => void;
  changeMode: (mode: string, options?: any) => void;
  getAll: () => any;
  get: (id: string) => any;
}

interface MapInteractions {
  dragPan: boolean;
  boxZoom: boolean;
  dragRotate: boolean;
  scrollZoom: boolean;
  touchZoomRotate: boolean;
}

interface DrawEvent {
  features?: any[];
  mode?: string;
  action?: string;
}

export interface BoundaryEditOptions {
  /** Allow self-intersecting polygons (default: false) */
  allowSelfIntersections?: boolean;

  /** Enable snapping functionality */
  snap?:
    | boolean
    | {
        type: "grid" | "features";
        tolerance: number;
        sources?: string[];
      };

  /** Throttle move events (ms, default: 16) */
  throttleMs?: number;

  /** Maximum history entries for undo/redo (default: 50) */
  historyLimit?: number;

  /** Show midpoint handles for vertex insertion (default: true) */
  showMidpoints?: boolean;

  /** Show area calculation while editing (default: false) */
  showAreaWhileEditing?: boolean;
}

export interface BoundaryEditCallbacks {
  /** Called when feature geometry changes */
  onChange?: (feature: BoundaryFeature) => void;

  /** Called when validation fails */
  onInvalid?: (
    reason: string,
    original: BoundaryFeature,
    attempted: BoundaryFeature
  ) => void;

  /** Called when editing mode starts */
  onEditStart?: (feature: BoundaryFeature) => void;

  /** Called when editing mode ends */
  onEditEnd?: (feature: BoundaryFeature) => void;
}

export interface SnapStrategy {
  (lngLat: LngLat): LngLat;
}

/**
 * Main controller class for advanced polygon boundary editing
 */
export class BoundaryEditController {
  private map: MapLibreMap;
  // Runtime interop between CJS/ESM; initialize in initializeMapboxDraw
  private draw!: MapboxDraw;
  private options: Required<BoundaryEditOptions>;
  private callbacks: BoundaryEditCallbacks;
  private history: HistoryManager<BoundaryFeature>;
  private snapStrategy?: SnapStrategy;

  // State tracking
  private isEnabled = false;
  private currentFeature: BoundaryFeature | null = null;
  private currentFeatureId: string | null = null;
  private originalMapInteractions: MapInteractions = {
    dragPan: true,
    boxZoom: true,
    dragRotate: true,
    scrollZoom: true,
    touchZoomRotate: true,
  };

  // Performance optimization
  private rafId: number | null = null;
  private lastMoveTime = 0;
  private isDestroyed = false;

  constructor(
    map: MapLibreMap,
    options: BoundaryEditOptions = {},
    callbacks: BoundaryEditCallbacks = {}
  ) {
    try {
      if (!map) {
        throw new Error("Map instance is required for BoundaryEditController");
      }

      this.map = map;
      console.log(
        "[DEBUG] BoundaryEditController: Initializing new controller instance",
        { mapExists: !!map }
      );
      this.options = {
        allowSelfIntersections: false,
        snap: false,
        throttleMs: 16,
        historyLimit: 50,
        showMidpoints: true,
        showAreaWhileEditing: false,
        ...options,
      };
      this.callbacks = callbacks;

      // Initialize history manager
      this.history = new HistoryManager<BoundaryFeature>(
        this.options.historyLimit
      );

      // Initialize MapboxDraw with custom mode
      this.initializeMapboxDraw();

      // Setup snap strategy if enabled
      this.setupSnapStrategy();
    } catch (error) {
      console.error("Failed to initialize BoundaryEditController:", error);
      this.isDestroyed = true;
      throw error;
    }
  }

  /**
   * Initialize MapboxDraw with our custom boundary editing mode
   */
  private initializeMapboxDraw(): void {
    try {
      console.log(
        "[DEBUG] BoundaryEditController: Initializing MapboxDraw in controller"
      );
      if (!MapboxDrawCtor) {
        throw new Error(
          "MapboxDraw is not available. Make sure @mapbox/mapbox-gl-draw is installed."
        );
      }

      const modes: any = (MapboxDrawCtor as any).modes || {};
      (modes as any).direct_select_boundary = DirectSelectBoundaryMode;

      this.draw = new (MapboxDrawCtor as any)({
        displayControlsDefault: false,
        defaultMode: "simple_select",
        modes,
        styles: this.getDrawStyles(),
        userProperties: true,
      });

      if (!(this.map as any).addControl) {
        throw new Error("Map does not support addControl method");
      }

      (this.map as any).addControl(this.draw);
      this.setupDrawEventListeners();
    } catch (error) {
      console.error("Failed to initialize MapboxDraw:", error);
      throw new Error(`MapboxDraw initialization failed: ${error}`);
    }
  }

  /**
   * Setup event listeners for MapboxDraw
   */
  private setupDrawEventListeners(): void {
    this.map.on("draw.update", this.handleDrawUpdate.bind(this));
    this.map.on("draw.modechange", this.handleModeChange.bind(this));
    this.map.on("draw.actionable", this.handleDrawActionable.bind(this));

    // Custom events from our boundary mode
    this.map.on("boundary.vertex.drag", this.handleVertexDrag.bind(this));
    this.map.on("boundary.vertex.dragend", this.handleVertexDragEnd.bind(this));
    this.map.on("boundary.midpoint.click", this.handleMidpointClick.bind(this));
    this.map.on("boundary.vertex.delete", this.handleVertexDelete.bind(this));
  }

  /**
   * Setup snapping strategy based on options
   */
  private setupSnapStrategy(): void {
    if (!this.options.snap) return;

    if (typeof this.options.snap === "boolean") {
      // Default grid snapping
      this.snapStrategy = (lngLat: LngLat): LngLat => {
        const gridSize = 0.0001; // ~10m at equator
        return [
          Math.round(lngLat[0] / gridSize) * gridSize,
          Math.round(lngLat[1] / gridSize) * gridSize,
        ];
      };
    } else {
      // Custom snapping based on configuration
      const snapConfig = this.options.snap;
      if (snapConfig.type === "grid") {
        const gridSize = snapConfig.tolerance / 111320; // Convert meters to degrees
        this.snapStrategy = (lngLat: LngLat): LngLat => [
          Math.round(lngLat[0] / gridSize) * gridSize,
          Math.round(lngLat[1] / gridSize) * gridSize,
        ];
      }
      // Feature snapping would require additional implementation
    }
  }

  /**
   * Enable editing for a specific feature
   */
  public enable(
    feature: BoundaryFeature,
    options?: Partial<BoundaryEditOptions>
  ): void {
    try {
      if (this.isDestroyed) {
        throw new Error("BoundaryEditController has been destroyed");
      }

      if (!this.draw) {
        throw new Error("MapboxDraw is not initialized");
      }

      if (this.isEnabled) {
        this.disable();
      }

      // Update options if provided
      if (options) {
        this.options = { ...this.options, ...options };
        this.setupSnapStrategy();
      }

      // Validate input feature
      if (!this.validateFeature(feature)) {
        throw new Error(
          "Invalid feature provided to boundary editor. Feature must be a valid GeoJSON Polygon or MultiPolygon"
        );
      }

      // Store original map interaction settings
      this.storeMapInteractions();

      // Set current feature and add to draw
      this.currentFeature = { ...feature };
      this.history.pushState(this.currentFeature);

      // Add feature to draw and switch to boundary editing mode
      const drawFeature = this.draw.add(this.currentFeature);
      if (!drawFeature || drawFeature.length === 0) {
        // Restore interactions on failure
        this.restoreMapInteractions();
        throw new Error(
          "Failed to add feature to MapboxDraw. The feature may be invalid or Draw may not be ready"
        );
      }

      this.currentFeatureId = drawFeature[0];

      // Switch to our custom direct select mode
      this.draw.changeMode("direct_select_boundary", {
        featureId: this.currentFeatureId,
        snapStrategy: this.snapStrategy,
        showMidpoints: this.options.showMidpoints,
        allowSelfIntersections: this.options.allowSelfIntersections,
      });

      this.isEnabled = true;
      this.callbacks.onEditStart?.(this.currentFeature);
    } catch (error) {
      // Clean up on error
      this.isEnabled = false;
      this.currentFeature = null;
      this.currentFeatureId = null;
      console.error("Failed to enable boundary editing:", error);
      throw error;
    }
  }

  /**
   * Disable editing and clean up
   */
  public disable(): void {
    if (!this.isEnabled) return;

    // Cancel any pending animation frames
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    // Switch back to simple_select mode
    this.draw.changeMode("simple_select");

    // Clean up draw features
    if (this.currentFeatureId) {
      this.draw.delete(this.currentFeatureId);
    }

    // Restore map interactions
    this.restoreMapInteractions();

    // Fire callback and clean up state
    if (this.currentFeature) {
      this.callbacks.onEditEnd?.(this.currentFeature);
    }

    this.isEnabled = false;
    this.currentFeature = null;
    this.currentFeatureId = null;
  }

  /**
   * Destroy the controller and clean up all resources
   */
  public destroy(): void {
    this.disable();

    // Remove draw control
    try {
      const m: any = this.map as any;
      if (m && typeof m.removeControl === "function" && this.draw) {
        m.removeControl(this.draw);
      }
    } catch {}

    // Remove event listeners
    try {
      const m: any = this.map as any;
      if (m && typeof m.off === "function") {
        m.off("draw.update", this.handleDrawUpdate as any);
        m.off("draw.modechange", this.handleModeChange as any);
        m.off("draw.actionable", this.handleDrawActionable as any);
        m.off("boundary.vertex.drag", this.handleVertexDrag as any);
        m.off("boundary.vertex.dragend", this.handleVertexDragEnd as any);
        m.off("boundary.midpoint.click", this.handleMidpointClick as any);
        m.off("boundary.vertex.delete", this.handleVertexDelete as any);
      }
    } catch {}

    // Clear history
    this.history.clear();

    // Mark as destroyed to prevent reuse
    (this as any)._destroyed = true;
  }

  /**
   * Update controller options
   */
  public setOptions(options: Partial<BoundaryEditOptions>): void {
    this.options = { ...this.options, ...options };

    // Update snap strategy if snap options changed
    if ("snap" in options) {
      this.setupSnapStrategy();
    }

    // Update history limit if changed
    if (options.historyLimit) {
      this.history = new HistoryManager<BoundaryFeature>(options.historyLimit);
    }
  }

  /**
   * Undo last edit operation
   */
  public undo(): boolean {
    if (!this.isEnabled || !this.history.canUndo()) {
      return false;
    }

    const previousState = this.history.undo();
    if (previousState) {
      this.updateCurrentFeature(previousState, false); // Don't add to history
      return true;
    }
    return false;
  }

  /**
   * Redo last undone operation
   */
  public redo(): boolean {
    if (!this.isEnabled || !this.history.canRedo()) {
      return false;
    }

    const nextState = this.history.redo();
    if (nextState) {
      this.updateCurrentFeature(nextState, false); // Don't add to history
      return true;
    }
    return false;
  }

  /**
   * Get current editing state
   */
  public canUndo(): boolean {
    return this.history.canUndo();
  }

  public canRedo(): boolean {
    return this.history.canRedo();
  }

  public getCurrentFeature(): BoundaryFeature | null {
    return this.currentFeature;
  }

  public isEditingEnabled(): boolean {
    return this.isEnabled;
  }

  // Event handlers

  private handleDrawUpdate(event: any): void {
    if (!this.isEnabled || !event.features?.length) return;

    const updatedFeature = event.features[0] as BoundaryFeature;
    this.processFeatureUpdate(updatedFeature);
  }

  private handleModeChange(event: any): void {
    if (event.mode !== "direct_select_boundary" && this.isEnabled) {
      // Mode changed away from our boundary mode - disable editing
      this.disable();
    }
  }

  private handleDrawActionable(event: any): void {
    // This fires when an editing action is completed (mouse up, etc.)
    if (this.isEnabled && this.currentFeature) {
      // Commit current state to history
      this.commitCurrentState();
    }
  }

  private handleVertexDrag(event: any): void {
    if (!this.isEnabled) return;

    // Throttle vertex drag updates for performance
    const now = Date.now();
    if (now - this.lastMoveTime < this.options.throttleMs) {
      return;
    }
    this.lastMoveTime = now;

    // Use requestAnimationFrame for smooth updates
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
    }

    this.rafId = requestAnimationFrame(() => {
      this.processVertexDrag(event.detail);
      this.rafId = null;
    });
  }

  private handleVertexDragEnd(event: any): void {
    if (!this.isEnabled) return;

    // Re-enable map interactions
    this.restoreMapInteractions();

    // Validate and sanitize final geometry
    if (this.currentFeature) {
      const sanitized = sanitizePolygon(this.currentFeature);
      if (!isValidPolygon(sanitized) && !this.options.allowSelfIntersections) {
        // Revert to last valid state
        const lastValid = this.history.getCurrentState();
        if (lastValid) {
          this.callbacks.onInvalid?.(
            "Geometry validation failed - reverted to last valid state",
            lastValid,
            this.currentFeature
          );
          this.updateCurrentFeature(lastValid, false);
        }
      } else {
        // Commit valid geometry
        this.updateCurrentFeature(sanitized, true);
        this.commitCurrentState();
      }
    }
  }

  private handleMidpointClick(event: any): void {
    if (!this.isEnabled || !this.currentFeature) return;

    try {
      const { ringIndex, segmentIndex, position } = event.detail;

      if (!position || !Array.isArray(position) || position.length < 2) {
        throw new Error("Invalid position data for midpoint insertion");
      }

      const updatedFeature = insertVertexAtSegmentMidpoint(
        this.currentFeature,
        ringIndex,
        segmentIndex,
        position
      );

      this.updateCurrentFeature(updatedFeature, true);
      this.commitCurrentState();
    } catch (error) {
      console.error("Failed to insert vertex at midpoint:", error);
      this.callbacks.onInvalid?.(
        `Failed to add vertex: ${error}`,
        this.currentFeature,
        this.currentFeature
      );
    }
  }

  private handleVertexDelete(event: any): void {
    if (!this.isEnabled || !this.currentFeature) return;

    try {
      const { ringIndex, vertexIndex } = event.detail;

      if (typeof ringIndex !== "number" || typeof vertexIndex !== "number") {
        throw new Error("Invalid vertex indices for deletion");
      }

      const updatedFeature = removeVertex(
        this.currentFeature,
        ringIndex,
        vertexIndex
      );
      this.updateCurrentFeature(updatedFeature, true);
      this.commitCurrentState();
    } catch (error) {
      console.error("Failed to delete vertex:", error);
      this.callbacks.onInvalid?.(
        `Failed to delete vertex: ${error}`,
        this.currentFeature,
        this.currentFeature
      );
    }
  }

  // Helper methods

  private processFeatureUpdate(feature: BoundaryFeature): void {
    // Apply snapping if enabled
    if (this.snapStrategy && feature.geometry.type === "Polygon") {
      const coords = feature.geometry.coordinates[0];
      const snappedCoords = coords.map((coord) =>
        coord.length >= 2 ? this.snapStrategy!(coord as LngLat) : coord
      );
      feature.geometry.coordinates[0] = snappedCoords;
    }

    this.updateCurrentFeature(feature, false); // Don't commit to history during drag
  }

  private processVertexDrag(dragData: any): void {
    if (!this.currentFeature) return;

    const { vertexIndex, ringIndex, newPosition } = dragData;

    // Disable map interactions during drag
    this.disableMapInteractions();

    // Apply vertex move
    let updatedFeature = applyVertexMove(
      this.currentFeature,
      [ringIndex, vertexIndex],
      newPosition
    );

    // Apply snapping if enabled
    if (this.snapStrategy) {
      const snappedPosition = this.snapStrategy(newPosition);
      updatedFeature = applyVertexMove(
        this.currentFeature,
        [ringIndex, vertexIndex],
        snappedPosition
      );
    }

    this.updateCurrentFeature(updatedFeature, false);
  }

  private updateCurrentFeature(
    feature: BoundaryFeature,
    addToHistory: boolean = true
  ): void {
    try {
      if (!feature) {
        throw new Error("Feature is required for update");
      }

      if (!this.validateFeature(feature)) {
        throw new Error("Invalid feature provided for update");
      }

      // Deep clone to ensure data integrity
      this.currentFeature = JSON.parse(JSON.stringify(feature));

      if (addToHistory && this.history && this.currentFeature) {
        this.history.pushState(this.currentFeature);
      }

      // Update draw with new feature
      if (this.currentFeatureId && this.draw) {
        try {
          this.draw.add(this.currentFeature);
        } catch (drawError) {
          console.warn("Failed to update feature in MapboxDraw:", drawError);
          // Continue - the feature update in memory is more important
        }
      }

      // Fire onChange callback
      if (this.callbacks.onChange && this.currentFeature) {
        try {
          this.callbacks.onChange(this.currentFeature);
        } catch (callbackError) {
          console.error("Error in onChange callback:", callbackError);
          // Don't throw - callback errors shouldn't break the core functionality
        }
      }
    } catch (error) {
      console.error("Failed to update current feature:", error);
      throw error;
    }
  }

  private commitCurrentState(): void {
    try {
      if (this.currentFeature && this.history) {
        this.history.pushState(this.currentFeature);
      }
    } catch (error) {
      console.error("Failed to commit current state to history:", error);
      // Don't throw - history errors shouldn't break editing
    }
  }

  private validateFeature(feature: BoundaryFeature): boolean {
    try {
      if (!feature || typeof feature !== "object") return false;
      if (feature.type !== "Feature") return false;
      if (!feature.geometry || typeof feature.geometry !== "object")
        return false;

      const validTypes = ["Polygon", "MultiPolygon"];
      if (!validTypes.includes(feature.geometry.type)) return false;

      if (!Array.isArray(feature.geometry.coordinates)) return false;

      // Additional validation for coordinate structure
      if (feature.geometry.type === "Polygon") {
        const coords = feature.geometry.coordinates;
        if (coords.length === 0) return false;

        // Check outer ring has minimum valid vertices
        const outerRing = coords[0];
        if (!Array.isArray(outerRing) || outerRing.length < 4) return false;

        // Verify coordinate format [lng, lat]
        for (const coord of outerRing) {
          if (!Array.isArray(coord) || coord.length < 2) return false;
          if (typeof coord[0] !== "number" || typeof coord[1] !== "number")
            return false;
          if (!isFinite(coord[0]) || !isFinite(coord[1])) return false;
        }
      }

      return true;
    } catch (error) {
      console.error("Error validating feature:", error);
      return false;
    }
  }

  private storeMapInteractions(): void {
    this.originalMapInteractions = {
      dragPan: this.map.dragPan.isEnabled(),
      boxZoom: this.map.boxZoom.isEnabled(),
      dragRotate: this.map.dragRotate.isEnabled(),
      scrollZoom: this.map.scrollZoom.isEnabled(),
      touchZoomRotate: this.map.touchZoomRotate.isEnabled(),
    };
  }

  private disableMapInteractions(): void {
    this.map.dragPan.disable();
    this.map.boxZoom.disable();
    this.map.dragRotate.disable();
  }

  private restoreMapInteractions(): void {
    if (this.originalMapInteractions.dragPan) this.map.dragPan.enable();
    if (this.originalMapInteractions.boxZoom) this.map.boxZoom.enable();
    if (this.originalMapInteractions.dragRotate) this.map.dragRotate.enable();
    // Note: We typically keep scrollZoom and touchZoomRotate enabled
  }

  /**
   * Get custom styles for draw features
   */
  private getDrawStyles(): any[] {
    return [
      // Polygon fill - inactive
      {
        id: "gl-draw-polygon-fill-inactive",
        type: "fill",
        filter: ["all", ["==", "$type", "Polygon"], ["!=", "active", "true"]],
        paint: {
          "fill-color": "#00D4FF",
          "fill-opacity": 0.1,
        },
      },
      // Polygon fill - active (being edited)
      {
        id: "gl-draw-polygon-fill-active",
        type: "fill",
        filter: ["all", ["==", "$type", "Polygon"], ["==", "active", "true"]],
        paint: {
          "fill-color": "#00D4FF",
          "fill-opacity": 0.15,
        },
      },
      // Polygon stroke - inactive
      {
        id: "gl-draw-polygon-stroke-inactive",
        type: "line",
        filter: ["all", ["==", "$type", "Polygon"], ["!=", "active", "true"]],
        paint: {
          "line-color": "#00D4FF",
          "line-width": 2,
        },
      },
      // Polygon stroke - active
      {
        id: "gl-draw-polygon-stroke-active",
        type: "line",
        filter: ["all", ["==", "$type", "Polygon"], ["==", "active", "true"]],
        paint: {
          "line-color": "#00D4FF",
          "line-width": 3,
          "line-dasharray": [0.5, 1],
        },
      },
      // Vertex handles - large outer halo
      {
        id: "gl-draw-polygon-and-line-vertex-halo-active",
        type: "circle",
        filter: ["all", ["==", "meta", "vertex"], ["==", "active", "true"]],
        paint: {
          "circle-radius": 8,
          "circle-color": "#000000",
          "circle-opacity": 0.3,
        },
      },
      // Vertex handles - main circle
      {
        id: "gl-draw-polygon-and-line-vertex-active",
        type: "circle",
        filter: ["all", ["==", "meta", "vertex"], ["==", "active", "true"]],
        paint: {
          "circle-radius": 5,
          "circle-color": "#ffffff",
          "circle-stroke-color": "#00D4FF",
          "circle-stroke-width": 2,
        },
      },
      // Midpoint handles
      {
        id: "gl-draw-polygon-midpoint",
        type: "circle",
        filter: ["all", ["==", "meta", "midpoint"]],
        paint: {
          "circle-radius": 3,
          "circle-color": "#00D4FF",
          "circle-opacity": 0.8,
        },
      },
    ];
  }
}
