/**
 * Geometry utilities for boundary editing
 * 
 * Provides functions for sanitizing, validating, and manipulating polygon geometries.
 * Built with Turf.js for robust geospatial operations and RFC 7946 compliance.
 * 
 * Key functions:
 * - sanitizePolygon: Clean and fix polygon geometry issues
 * - isValidPolygon: Validate polygon according to GeoJSON spec
 * - applyVertexMove: Update vertex coordinates safely
 * - insertVertexAtSegmentMidpoint: Add new vertex between existing ones
 * - removeVertex: Delete vertex with minimum vertex safeguards
 * - enforceRingOrientation: Ensure correct winding order per RFC 7946
 */

import { polygon as turfPolygon, lineString } from '@turf/helpers';
import kinks from '@turf/kinks';
import rewind from '@turf/rewind';
import area from '@turf/area';
import length from '@turf/length';
import type { Feature, Polygon, MultiPolygon, Position } from 'geojson';

export type BoundaryFeature = Feature<Polygon | MultiPolygon>;
export type Coord = Position;
export type VertexPath = [number, number]; // [ringIndex, coordIndex]

/**
 * Sanitize a polygon feature by fixing common geometry issues
 */
export function sanitizePolygon(feature: BoundaryFeature): BoundaryFeature {
  if (!feature || feature.geometry.type !== 'Polygon') {
    throw new Error('Input must be a Polygon feature');
  }
  
  const coords = feature.geometry.coordinates[0];
  if (!coords || coords.length < 4) {
    throw new Error('Polygon must have at least 4 coordinates');
  }
  
  // Step 1: Remove duplicate adjacent points
  const deduplicated = removeDuplicateAdjacentPoints(coords);
  
  // Step 2: Ensure ring closure (first point equals last point)
  const closed = ensureRingClosure(deduplicated);
  
  // Step 3: Remove zero-length segments
  const cleanSegments = removeZeroLengthSegments(closed);
  
  // Step 4: Validate minimum vertex count after cleaning
  if (cleanSegments.length < 4) {
    throw new Error('Polygon does not have enough valid vertices after sanitization');
  }
  
  const sanitizedFeature: BoundaryFeature = {
    ...feature,
    geometry: {
      type: 'Polygon',
      coordinates: [cleanSegments]
    }
  };
  
  // Step 5: Enforce proper ring orientation (outer ring CCW, holes CW)
  return enforceRingOrientation(sanitizedFeature);
}

/**
 * Check if a polygon feature is valid according to GeoJSON specification
 */
export function isValidPolygon(feature: BoundaryFeature): boolean {
  try {
    if (!feature || !feature.geometry) {
      return false;
    }
    
    if (feature.geometry.type === 'Polygon') {
      return isValidSinglePolygon(feature as Feature<Polygon>);
    } else if (feature.geometry.type === 'MultiPolygon') {
      return isValidMultiPolygon(feature as Feature<MultiPolygon>);
    }
    
    return false;
  } catch (error) {
    console.warn('Polygon validation error:', error);
    return false;
  }
}

/**
 * Validate a single polygon
 */
function isValidSinglePolygon(feature: Feature<Polygon>): boolean {
  const coordinates = feature.geometry.coordinates;
  
  if (!coordinates || coordinates.length === 0) {
    return false;
  }
  
  // Check each ring
  for (const ring of coordinates) {
    if (!isValidRing(ring)) {
      return false;
    }
  }
  
  // Check for self-intersections using Turf.js
  try {
    const poly = turfPolygon(coordinates);
    const intersections = kinks(poly);
    return intersections.features.length === 0;
  } catch (error) {
    return false;
  }
}

/**
 * Validate a MultiPolygon
 */
function isValidMultiPolygon(feature: Feature<MultiPolygon>): boolean {
  const coordinates = feature.geometry.coordinates;
  
  if (!coordinates || coordinates.length === 0) {
    return false;
  }
  
  // Check each polygon in the MultiPolygon
  for (const polygonCoords of coordinates) {
    const polygonFeature: Feature<Polygon> = {
      type: 'Feature',
      geometry: { type: 'Polygon', coordinates: polygonCoords },
      properties: {}
    };
    
    if (!isValidSinglePolygon(polygonFeature)) {
      return false;
    }
  }
  
  return true;
}

/**
 * Check if a linear ring is valid
 */
function isValidRing(ring: Position[]): boolean {
  // Must have at least 4 points
  if (!ring || ring.length < 4) {
    return false;
  }
  
  // Must be closed (first point equals last point)
  const first = ring[0];
  const last = ring[ring.length - 1];
  
  if (!first || !last || first[0] !== last[0] || first[1] !== last[1]) {
    return false;
  }
  
  // Check for valid coordinates
  for (const coord of ring) {
    if (!coord || coord.length < 2 || 
        !isFinite(coord[0]) || !isFinite(coord[1])) {
      return false;
    }
  }
  
  return true;
}

/**
 * Apply a vertex move operation to a polygon
 */
export function applyVertexMove(
  feature: BoundaryFeature, 
  path: VertexPath, 
  newLngLat: Coord
): BoundaryFeature {
  const [ringIndex, coordIndex] = path;
  
  if (feature.geometry.type !== 'Polygon') {
    throw new Error('Currently only supports Polygon features');
  }
  
  const newFeature = JSON.parse(JSON.stringify(feature)) as BoundaryFeature;
  const coords = (newFeature.geometry as Polygon).coordinates[ringIndex];
  
  if (!coords || coordIndex >= coords.length) {
    throw new Error('Invalid vertex path');
  }
  
  // Update the vertex
  coords[coordIndex] = newLngLat;
  
  // Ensure ring closure - if we moved the first or last vertex, update the corresponding one
  if (coordIndex === 0) {
    coords[coords.length - 1] = newLngLat;
  } else if (coordIndex === coords.length - 1) {
    coords[0] = newLngLat;
  }
  
  return newFeature;
}

/**
 * Insert a new vertex at the midpoint of a segment
 */
export function insertVertexAtSegmentMidpoint(
  feature: BoundaryFeature,
  ringIndex: number,
  segmentIndex: number,
  position?: Coord
): BoundaryFeature {
  if (feature.geometry.type !== 'Polygon') {
    throw new Error('Currently only supports Polygon features');
  }
  
  const newFeature = JSON.parse(JSON.stringify(feature)) as BoundaryFeature;
  const coords = (newFeature.geometry as Polygon).coordinates[ringIndex];
  
  if (!coords || segmentIndex >= coords.length - 1) {
    throw new Error('Invalid segment index');
  }
  
  // Calculate midpoint if position not provided
  const insertPosition = position || calculateMidpoint(
    coords[segmentIndex],
    coords[segmentIndex + 1] || coords[0]
  );
  
  // Insert the new vertex
  coords.splice(segmentIndex + 1, 0, insertPosition);
  
  return newFeature;
}

/**
 * Remove a vertex from a polygon ring
 */
export function removeVertex(
  feature: BoundaryFeature,
  ringIndex: number,
  coordIndex: number
): BoundaryFeature {
  if (feature.geometry.type !== 'Polygon') {
    throw new Error('Currently only supports Polygon features');
  }
  
  const newFeature = JSON.parse(JSON.stringify(feature)) as BoundaryFeature;
  const coords = (newFeature.geometry as Polygon).coordinates[ringIndex];
  
  if (!coords || coordIndex >= coords.length) {
    throw new Error('Invalid vertex index');
  }
  
  // Check minimum vertex count (need at least 4 including closing point)
  if (coords.length <= 4) {
    throw new Error('Cannot remove vertex: polygon would have too few vertices');
  }
  
  // Handle removal of first/last vertex (they are the same in a closed ring)
  if (coordIndex === 0) {
    // Remove first vertex and update last vertex to maintain closure
    coords.splice(0, 1);
    coords[coords.length - 1] = coords[0];
  } else if (coordIndex === coords.length - 1) {
    // Remove last vertex and update first vertex to maintain closure  
    coords.splice(coords.length - 1, 1);
    coords[coords.length - 1] = coords[0];
  } else {
    // Remove middle vertex
    coords.splice(coordIndex, 1);
  }
  
  return newFeature;
}

/**
 * Enforce proper ring orientation according to RFC 7946
 * Outer rings: counter-clockwise, holes: clockwise
 */
export function enforceRingOrientation(feature: BoundaryFeature): BoundaryFeature {
  try {
    // Use Turf.js rewind to fix orientation
    const rewound = rewind(feature, { reverse: false });
    return rewound as BoundaryFeature;
  } catch (error) {
    console.warn('Failed to enforce ring orientation:', error);
    return feature;
  }
}

/**
 * Detect self-intersections in a polygon
 */
export function detectSelfIntersections(feature: BoundaryFeature): Position[] | false {
  try {
    if (feature.geometry.type !== 'Polygon') {
      return false;
    }
    
    const poly = turfPolygon(feature.geometry.coordinates);
    const intersections = kinks(poly);
    
    if (intersections.features.length === 0) {
      return false;
    }
    
    return intersections.features.map(f => f.geometry.coordinates as Position);
  } catch (error) {
    console.warn('Error detecting self-intersections:', error);
    return false;
  }
}

/**
 * Calculate the area of a polygon in square meters
 */
export function calculatePolygonArea(feature: BoundaryFeature): number {
  try {
    return area(feature);
  } catch (error) {
    console.warn('Error calculating polygon area:', error);
    return 0;
  }
}

/**
 * Calculate the perimeter of a polygon in meters
 */
export function calculatePolygonPerimeter(feature: BoundaryFeature): number {
  try {
    if (feature.geometry.type !== 'Polygon') {
      return 0;
    }
    
    // Calculate perimeter of outer ring
    const outerRing = feature.geometry.coordinates[0];
    const line = lineString(outerRing);
    return length(line, { units: 'meters' });
  } catch (error) {
    console.warn('Error calculating polygon perimeter:', error);
    return 0;
  }
}

// Helper functions

/**
 * Remove duplicate adjacent points from a ring
 */
function removeDuplicateAdjacentPoints(coords: Position[]): Position[] {
  const result: Position[] = [];
  
  for (let i = 0; i < coords.length; i++) {
    const current = coords[i];
    const next = coords[i + 1];
    
    // Always add the first point
    if (i === 0) {
      result.push(current);
      continue;
    }
    
    // Skip if current point is the same as previous
    if (!arePointsEqual(current, result[result.length - 1])) {
      result.push(current);
    }
  }
  
  return result;
}

/**
 * Ensure ring closure by making first point equal to last point
 */
function ensureRingClosure(coords: Position[]): Position[] {
  if (coords.length < 3) {
    throw new Error('Ring must have at least 3 distinct coordinates');
  }
  
  const first = coords[0];
  const last = coords[coords.length - 1];
  
  if (arePointsEqual(first, last)) {
    return coords;
  }
  
  return [...coords, first];
}

/**
 * Remove segments with zero length
 */
function removeZeroLengthSegments(coords: Position[]): Position[] {
  const result: Position[] = [coords[0]]; // Always include first point
  
  for (let i = 1; i < coords.length; i++) {
    const prev = result[result.length - 1];
    const current = coords[i];
    
    // Only add if it creates a non-zero length segment
    if (!arePointsEqual(prev, current)) {
      result.push(current);
    }
  }
  
  // Ensure closure
  if (result.length >= 3 && !arePointsEqual(result[0], result[result.length - 1])) {
    result.push(result[0]);
  }
  
  return result;
}

/**
 * Calculate midpoint between two coordinates
 */
function calculateMidpoint(coord1: Position, coord2: Position): Position {
  return [
    (coord1[0] + coord2[0]) / 2,
    (coord1[1] + coord2[1]) / 2
  ];
}

/**
 * Check if two points are equal within a small tolerance
 */
function arePointsEqual(point1: Position, point2: Position, tolerance = 1e-10): boolean {
  return (
    Math.abs(point1[0] - point2[0]) < tolerance &&
    Math.abs(point1[1] - point2[1]) < tolerance
  );
}

/**
 * Optional snapping utilities
 */

/**
 * Snap coordinate to a grid
 */
export function snapToGrid(lngLat: Coord, gridSize: number): Coord {
  return [
    Math.round(lngLat[0] / gridSize) * gridSize,
    Math.round(lngLat[1] / gridSize) * gridSize
  ];
}

/**
 * Simple snap function that can be used as a SnapStrategy
 */
export function createGridSnapStrategy(gridSizeMeters: number): (lngLat: Coord) => Coord {
  // Convert meters to degrees (approximate at equator)
  const gridSizeDegrees = gridSizeMeters / 111320;
  
  return (lngLat: Coord) => snapToGrid(lngLat, gridSizeDegrees);
}
