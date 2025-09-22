/**
 * DirectSelectBoundaryMode - Custom MapboxDraw mode for advanced polygon editing
 *
 * Extends the default direct_select mode with enhanced vertex dragging, midpoint insertion,
 * and real-time geometry validation. Optimized for smooth performance with large polygons.
 *
 * Features:
 * - Smooth vertex dragging with pointer events and graceful fallback
 * - Dynamic midpoint generation between vertices
 * - Keyboard shortcuts (Delete/Backspace for vertex deletion)
 * - Real-time snapping support
 * - Performance optimizations using requestAnimationFrame
 */

const MapboxDrawModule = require("@mapbox/mapbox-gl-draw");
const MapboxDrawCtor = MapboxDrawModule?.default || MapboxDrawModule;
import type { Feature, Polygon, Position } from "geojson";
import type { SnapStrategy } from "../BoundaryEditController";

export interface DirectSelectBoundaryModeOptions {
  featureId: string;
  snapStrategy?: SnapStrategy;
  showMidpoints?: boolean;
  allowSelfIntersections?: boolean;
}

/**
 * Custom direct select mode for boundary editing
 */
export const DirectSelectBoundaryMode = {
  ...(MapboxDrawCtor as any).modes.direct_select,

  // Mode initialization
  onSetup(opts: DirectSelectBoundaryModeOptions) {
    const state = (MapboxDrawCtor as any).modes.direct_select.onSetup.call(
      this,
      opts
    );

    // Store boundary-specific options
    state.snapStrategy = opts.snapStrategy;
    state.showMidpoints = opts.showMidpoints !== false;
    state.allowSelfIntersections = opts.allowSelfIntersections || false;
    // Ensure featureId is captured for lookups
    (state as any).featureId = opts.featureId || (state as any).featureId;
    try {
      console.debug("[BoundaryMode] onSetup", {
        passedFeatureId: opts?.featureId,
        stateFeatureId: (state as any).featureId,
      });
    } catch {}

    // Drag state tracking
    state.isDragging = false;
    state.dragStartCoord = null;
    state.activeVertex = null;
    state.rafId = null;

    // Performance tracking
    state.lastUpdateTime = 0;
    state.updateThrottle = 16; // ~60fps

    // Generate midpoints if enabled
    if (state.showMidpoints) {
      this.generateMidpoints(state);
    }

    return state;
  },

  // Feature display with custom vertex and midpoint rendering
  toDisplayFeatures(state: any, geojson: any, display: any) {
    const featureId = (geojson as any).id;
    const isActivePolygon = featureId === state.featureId;
    try {
      if (geojson.geometry?.type === "Polygon") {
        console.debug("[BoundaryMode] toDisplayFeatures", {
          polygonId: featureId,
          stateFeatureId: state?.featureId,
          isActivePolygon,
        });
      }
    } catch {}

    if (isActivePolygon && geojson.geometry.type === "Polygon") {
      // Display the main polygon
      display(geojson);

      // Generate and display vertices
      this.displayVertices(state, geojson, display);

      // Generate and display midpoints if enabled
      if (state.showMidpoints) {
        this.displayMidpoints(state, geojson, display);
      }
    } else {
      // For non-active features, use default display
      display(geojson);
    }
  },

  // Mouse/pointer event handlers
  onMouseDown(state: any, e: any) {
    const isVertex = this.isVertex(e);
    const isMidpoint = this.isMidpoint(e);

    if (isVertex) {
      return this.startVertexDrag(state, e);
    } else if (isMidpoint && state.showMidpoints) {
      return this.handleMidpointClick(state, e);
    }

    return (MapboxDrawCtor as any).modes.direct_select.onMouseDown.call(
      this,
      state,
      e
    );
  },

  onMouseMove(state: any, e: any) {
    if (state.isDragging) {
      return this.handleVertexDrag(state, e);
    }

    return (MapboxDrawCtor as any).modes.direct_select.onMouseMove.call(
      this,
      state,
      e
    );
  },

  onMouseUp(state: any, e: any) {
    if (state.isDragging) {
      return this.endVertexDrag(state, e);
    }

    return (MapboxDrawCtor as any).modes.direct_select.onMouseUp.call(
      this,
      state,
      e
    );
  },

  // Touch event handlers for mobile support
  onTouchStart(state: any, e: any) {
    return this.onMouseDown(state, e);
  },

  onTouchMove(state: any, e: any) {
    return this.onMouseMove(state, e);
  },

  onTouchEnd(state: any, e: any) {
    return this.onMouseUp(state, e);
  },

  // Keyboard event handlers
  onKeyUp(state: any, e: any) {
    if (e.keyCode === 46 || e.keyCode === 8) {
      // Delete or Backspace
      return this.handleVertexDelete(state, e);
    }

    return (MapboxDrawCtor as any).modes.direct_select.onKeyUp.call(
      this,
      state,
      e
    );
  },

  // Vertex dragging implementation
  startVertexDrag(state: any, e: any) {
    // Prevent default map interactions
    try {
      if (typeof e.preventDefault === "function") e.preventDefault();
      else if (
        e?.originalEvent &&
        typeof e.originalEvent.preventDefault === "function"
      )
        e.originalEvent.preventDefault();
    } catch {}
    try {
      if (typeof e.stopPropagation === "function") e.stopPropagation();
      else if (
        e?.originalEvent &&
        typeof e.originalEvent.stopPropagation === "function"
      )
        e.originalEvent.stopPropagation();
    } catch {}

    // Store drag start state
    state.isDragging = true;
    state.dragStartCoord = [e.lngLat.lng, e.lngLat.lat];
    state.activeVertex = this.getVertexInfo(e);

    // Disable map pan/zoom during drag
    this.map.dragPan.disable();
    this.map.boxZoom.disable();
    this.map.dragRotate.disable();

    // Fire custom event
    this.map.fire("boundary.vertex.drag.start", {
      detail: {
        vertexIndex: state.activeVertex.index,
        ringIndex: state.activeVertex.ringIndex,
        position: state.dragStartCoord,
      },
    });

    // Change cursor
    this.map.getCanvas().style.cursor = "grabbing";

    return;
  },

  handleVertexDrag(state: any, e: any) {
    if (!state.isDragging || !state.activeVertex) return;

    // Throttle updates for performance
    const now = Date.now();
    if (now - state.lastUpdateTime < state.updateThrottle) {
      return;
    }
    state.lastUpdateTime = now;

    // Cancel previous animation frame
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
    }

    // Use requestAnimationFrame for smooth updates
    state.rafId = requestAnimationFrame(() => {
      if (!e || !e.lngLat) return;
      const newPosition: Position = [e.lngLat.lng, e.lngLat.lat];

      // Apply snapping if enabled
      const finalPosition = state.snapStrategy
        ? state.snapStrategy(newPosition)
        : newPosition;

      // Update vertex position in real-time
      this.updateVertexPosition(state, state.activeVertex, finalPosition);

      // Fire custom drag event (throttled)
      this.map.fire("boundary.vertex.drag", {
        detail: {
          vertexIndex: state.activeVertex.index,
          ringIndex: state.activeVertex.ringIndex,
          position: finalPosition,
          originalPosition: state.dragStartCoord,
        },
      });

      state.rafId = null;
    });
  },

  endVertexDrag(state: any, e: any) {
    if (!state.isDragging) return;

    // Cancel any pending animation frame
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }

    if (!e || !e.lngLat) {
      state.isDragging = false;
      state.dragStartCoord = null;
      state.activeVertex = null;
      this.map.getCanvas().style.cursor = "";
      return;
    }
    const finalPosition: Position = [e.lngLat.lng, e.lngLat.lat];

    // Apply final snapping
    const snappedPosition = state.snapStrategy
      ? state.snapStrategy(finalPosition)
      : finalPosition;

    // Update final vertex position
    if (state.activeVertex) {
      this.updateVertexPosition(state, state.activeVertex, snappedPosition);
    }

    // Fire drag end event
    this.map.fire("boundary.vertex.dragend", {
      detail: {
        vertexIndex: state.activeVertex?.index,
        ringIndex: state.activeVertex?.ringIndex,
        position: snappedPosition,
        originalPosition: state.dragStartCoord,
      },
    });

    // Clean up drag state
    state.isDragging = false;
    state.dragStartCoord = null;
    state.activeVertex = null;

    // Restore cursor
    this.map.getCanvas().style.cursor = "";

    // Note: Map interactions will be re-enabled by the controller
    // after geometry validation is complete
  },

  // Midpoint handling
  handleMidpointClick(state: any, e: any) {
    const midpointInfo = this.getMidpointInfo(e);
    if (!midpointInfo) return;

    const newPosition: Position = [e.lngLat.lng, e.lngLat.lat];
    const snappedPosition = state.snapStrategy
      ? state.snapStrategy(newPosition)
      : newPosition;

    // Fire midpoint click event - controller will handle vertex insertion
    this.map.fire("boundary.midpoint.click", {
      detail: {
        ringIndex: midpointInfo.ringIndex,
        segmentIndex: midpointInfo.segmentIndex,
        position: snappedPosition,
      },
    });

    // Regenerate midpoints after insertion
    setTimeout(() => {
      if (state.showMidpoints) {
        this.generateMidpoints(state);
      }
    }, 0);
  },

  // Vertex deletion
  handleVertexDelete(state: any, e: any) {
    const selectedVertex = this.getSelectedVertex(state);
    if (!selectedVertex) return;

    // Fire vertex delete event
    this.map.fire("boundary.vertex.delete", {
      detail: {
        ringIndex: selectedVertex.ringIndex,
        vertexIndex: selectedVertex.index,
      },
    });

    // Prevent default behavior
    try {
      if (typeof e.preventDefault === "function") e.preventDefault();
      else if (
        e?.originalEvent &&
        typeof e.originalEvent.preventDefault === "function"
      )
        e.originalEvent.preventDefault();
    } catch {}
    try {
      if (typeof e.stopPropagation === "function") e.stopPropagation();
      else if (
        e?.originalEvent &&
        typeof e.originalEvent.stopPropagation === "function"
      )
        e.originalEvent.stopPropagation();
    } catch {}
  },

  // Vertex display and management
  displayVertices(state: any, geojson: any, display: any) {
    const coordinates = geojson.geometry.coordinates[0]; // Assuming single ring for now

    const parentId = (geojson as any).id ?? geojson.properties?.id;

    coordinates.slice(0, -1).forEach((coord: Position, index: number) => {
      const vertex = {
        type: "Feature",
        properties: {
          meta: "vertex",
          parent: state.featureId,
          coord_path: `coordinates.0.${index}`,
          active: "true",
        },
        geometry: {
          type: "Point",
          coordinates: coord,
        },
      };

      display(vertex);
    });
  },

  displayMidpoints(state: any, geojson: any, display: any) {
    const coordinates = geojson.geometry.coordinates[0];

    for (let i = 0; i < coordinates.length - 1; i++) {
      const current = coordinates[i];
      const next = coordinates[i + 1] || coordinates[0]; // Handle ring closure

      // Calculate midpoint
      const midpoint: Position = [
        (current[0] + next[0]) / 2,
        (current[1] + next[1]) / 2,
      ];

      const midpointFeature = {
        type: "Feature",
        properties: {
          meta: "midpoint",
          parent: state.featureId,
          ring_index: 0,
          segment_index: i,
          active: "false",
        },
        geometry: {
          type: "Point",
          coordinates: midpoint,
        },
      };

      display(midpointFeature);
    }
  },

  generateMidpoints(state: any) {
    // Midpoints are generated during display
    // This method is kept for consistency and future enhancements
    state.midpointsGenerated = true;
  },

  // Utility methods
  updateVertexPosition(state: any, vertexInfo: any, newPosition: Position) {
    try {
      const candidateId = vertexInfo?.parentId ?? state?.featureId;
      try {
        console.debug("[BoundaryMode] updateVertexPosition start", {
          candidateId,
          stateFeatureId: state?.featureId,
          vertexParentId: vertexInfo?.parentId,
          path: vertexInfo?.ringIndex + "." + vertexInfo?.index,
        });
      } catch {}

      let feature = candidateId ? this.getFeature(candidateId) : null;
      if (!feature || !feature.geometry) {
        // Fallback: try currently selected features
        try {
          const selectedArr = (this as any).getSelected
            ? (this as any).getSelected()
            : [];
          const selected = Array.isArray(selectedArr)
            ? selectedArr[0]
            : undefined;
          if (selected && selected.id) {
            feature = selected;
            if (!state.featureId) state.featureId = selected.id;
            console.debug("[BoundaryMode] fallback selected feature", {
              selectedId: selected.id,
            });
          }
        } catch (e) {
          console.debug("[BoundaryMode] getSelected fallback failed", e);
        }
      }

      if (!feature || !feature.geometry) {
        console.error("Invalid feature for vertex update", {
          candidateId,
          got: feature,
        });
        return;
      }
      if (feature.geometry.type !== "Polygon") {
        console.error("Invalid feature geometry type for vertex update", {
          type: feature.geometry.type,
          candidateId,
        });
        return;
      }

      // Validate vertex info
      if (
        !vertexInfo ||
        typeof vertexInfo.ringIndex !== "number" ||
        typeof vertexInfo.index !== "number"
      ) {
        console.error("Invalid vertex info provided");
        return;
      }

      // Validate new position
      if (
        !newPosition ||
        !Array.isArray(newPosition) ||
        newPosition.length < 2
      ) {
        console.error("Invalid position data for vertex update");
        return;
      }

      if (!isFinite(newPosition[0]) || !isFinite(newPosition[1])) {
        console.error("Position coordinates must be finite numbers");
        return;
      }

      // Update the coordinate in place
      const ringIndex = vertexInfo.ringIndex;
      const vertIndex = vertexInfo.index;
      let coordinatesLength: number | null = null;
      if (
        feature &&
        feature.geometry &&
        Array.isArray(feature.geometry.coordinates?.[ringIndex])
      ) {
        coordinatesLength = feature.geometry.coordinates[ringIndex].length;
      }

      // Use MapboxDraw mode API to update coordinates so Draw re-renders immediately
      const path = `coordinates.${ringIndex}.${vertIndex}`;
      try {
        (this as any).updateCoordinate(path, newPosition);
      } catch (error) {
        console.error("Failed to update coordinate via Draw API:", {
          path,
          error,
        });
        return;
      }

      // Ensure ring closure (first point equals last point) when we know the ring length
      if (typeof coordinatesLength === "number" && coordinatesLength > 1) {
        if (vertIndex === 0) {
          const closePath = `coordinates.${ringIndex}.${coordinatesLength - 1}`;
          try {
            (this as any).updateCoordinate(closePath, newPosition);
          } catch (error) {
            console.warn("Failed to update closing vertex:", {
              closePath,
              error,
            });
          }
        } else if (vertIndex === coordinatesLength - 1) {
          const firstPath = `coordinates.${ringIndex}.0`;
          try {
            (this as any).updateCoordinate(firstPath, newPosition);
          } catch (error) {
            console.warn("Failed to update opening vertex:", {
              firstPath,
              error,
            });
          }
        }
      }
    } catch (error) {
      console.error("Critical error in updateVertexPosition:", error);
    }
  },

  isVertex(e: any): boolean {
    return e.featureTarget?.properties?.meta === "vertex";
  },

  isMidpoint(e: any): boolean {
    return e.featureTarget?.properties?.meta === "midpoint";
  },

  getVertexInfo(e: any) {
    if (!this.isVertex(e)) return null;

    const coordPath = e.featureTarget.properties.coord_path;
    const pathParts = coordPath.split(".");
    const parentId = e.featureTarget.properties.parent;

    return {
      ringIndex: parseInt(pathParts[1], 10),
      index: parseInt(pathParts[2], 10),
      parentId,
    };
  },

  getMidpointInfo(e: any) {
    if (!this.isMidpoint(e)) return null;

    return {
      ringIndex: e.featureTarget.properties.ring_index,
      segmentIndex: e.featureTarget.properties.segment_index,
    };
  },

  getSelectedVertex(state: any) {
    // For now, we'll work with the actively selected vertex during drag
    // This could be enhanced to support multi-vertex selection
    return state.activeVertex;
  },

  // Cleanup
  onStop(state: any) {
    // Cancel any pending animation frames
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
    }

    // Restore cursor
    this.map.getCanvas().style.cursor = "";

    // Call parent cleanup
    return (MapboxDrawCtor as any).modes.direct_select.onStop.call(this, state);
  },

  onTrash(state: any) {
    // Handle feature deletion
    this.map.fire("boundary.feature.delete", {
      detail: { featureId: state.featureId },
    });

    return (MapboxDrawCtor as any).modes.direct_select.onTrash.call(
      this,
      state
    );
  },
};
