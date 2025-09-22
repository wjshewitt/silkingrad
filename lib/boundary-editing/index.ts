/**
 * Boundary Editing System - Main Export File
 * 
 * This file provides a clean API for importing all boundary editing functionality.
 * Use this as the main entry point when integrating the boundary editing system.
 */

// Core controller and types
export { BoundaryEditController } from './BoundaryEditController';
export type { 
  BoundaryEditOptions, 
  BoundaryEditCallbacks, 
  BoundaryFeature, 
  LngLat,
  SnapStrategy 
} from './BoundaryEditController';

// React components and hooks
export { BoundaryEditor, BoundaryEditControls, useBoundaryEditor } from './BoundaryEditor';
export type { 
  BoundaryEditorProps, 
  BoundaryEditorRef, 
  BoundaryEditControlsProps 
} from './BoundaryEditor';

// Custom MapboxDraw mode
export { DirectSelectBoundaryMode } from './modes/direct_select_boundary';

// Geometry utilities
export {
  sanitizePolygon,
  isValidPolygon,
  applyVertexMove,
  insertVertexAtSegmentMidpoint,
  removeVertex,
  enforceRingOrientation,
  detectSelfIntersections,
  calculatePolygonArea,
  calculatePolygonPerimeter,
  snapToGrid,
  createGridSnapStrategy
} from './utils/geometry';
export type { Coord, VertexPath } from './utils/geometry';

// History management
export { HistoryManager, GeometryHistoryManager } from './utils/history';
export type { HistoryState } from './utils/history';

// Re-export common types for convenience
export type { Feature, Polygon, MultiPolygon, Position } from 'geojson';
export type { Map as MapLibreMap } from 'maplibre-gl';
