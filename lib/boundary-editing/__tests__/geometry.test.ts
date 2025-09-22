/**
 * Unit tests for geometry utilities
 * 
 * Tests the core geometry functions for polygon sanitization, validation,
 * and manipulation. Ensures robust handling of edge cases and invalid inputs.
 */

import {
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
} from '../utils/geometry';
import type { BoundaryFeature } from '../BoundaryEditController';

describe('Geometry Utilities', () => {
  
  // Helper function to create test polygon
  const createTestPolygon = (coordinates: number[][][]): BoundaryFeature => ({
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates
    },
    properties: {}
  });

  describe('sanitizePolygon', () => {
    test('removes duplicate adjacent points', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [0, 0], // duplicate
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      const sanitized = sanitizePolygon(polygon);
      const coords = sanitized.geometry.coordinates[0];
      
      expect(coords).toHaveLength(5);
      expect(coords).toEqual([
        [0, 0],
        [1, 0], 
        [1, 1],
        [0, 1],
        [0, 0]
      ]);
    });

    test('ensures ring closure', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
        // Missing closing point
      ]]);

      const sanitized = sanitizePolygon(polygon);
      const coords = sanitized.geometry.coordinates[0];
      
      expect(coords).toHaveLength(5);
      expect(coords[0]).toEqual(coords[coords.length - 1]);
    });

    test('removes zero-length segments', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 0], // Creates zero-length segment
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      const sanitized = sanitizePolygon(polygon);
      const coords = sanitized.geometry.coordinates[0];
      
      expect(coords).toHaveLength(5);
      expect(coords).not.toContainEqual([1, 0]); // Should appear only once
    });

    test('throws error for invalid input', () => {
      expect(() => {
        sanitizePolygon(null as any);
      }).toThrow('Input must be a Polygon feature');

      const invalidPolygon = createTestPolygon([[
        [0, 0],
        [1, 0]
        // Too few points
      ]]);

      expect(() => {
        sanitizePolygon(invalidPolygon);
      }).toThrow('Polygon must have at least 4 coordinates');
    });
  });

  describe('isValidPolygon', () => {
    test('validates correct polygon', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      expect(isValidPolygon(polygon)).toBe(true);
    });

    test('rejects polygon with too few vertices', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [0, 1]
        // Missing closing point, only 3 points
      ]]);

      expect(isValidPolygon(polygon)).toBe(false);
    });

    test('rejects non-closed polygon', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1]
        // Missing closing point
      ]]);

      expect(isValidPolygon(polygon)).toBe(false);
    });

    test('rejects self-intersecting polygon', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 1],
        [0, 0] // Creates intersection
      ]]);

      expect(isValidPolygon(polygon)).toBe(false);
    });

    test('validates MultiPolygon', () => {
      const multiPolygon: BoundaryFeature = {
        type: 'Feature',
        geometry: {
          type: 'MultiPolygon',
          coordinates: [
            [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]],
            [[[2, 0], [3, 0], [3, 1], [2, 1], [2, 0]]]
          ]
        },
        properties: {}
      };

      expect(isValidPolygon(multiPolygon)).toBe(true);
    });
  });

  describe('applyVertexMove', () => {
    test('moves vertex correctly', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      const moved = applyVertexMove(polygon, [0, 1], [2, 0]);
      const coords = moved.geometry.coordinates[0];

      expect(coords[1]).toEqual([2, 0]);
    });

    test('maintains ring closure when moving first vertex', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      const moved = applyVertexMove(polygon, [0, 0], [0.5, 0.5]);
      const coords = moved.geometry.coordinates[0];

      expect(coords[0]).toEqual([0.5, 0.5]);
      expect(coords[coords.length - 1]).toEqual([0.5, 0.5]);
    });

    test('maintains ring closure when moving last vertex', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      const moved = applyVertexMove(polygon, [0, 4], [0.5, 0.5]);
      const coords = moved.geometry.coordinates[0];

      expect(coords[0]).toEqual([0.5, 0.5]);
      expect(coords[coords.length - 1]).toEqual([0.5, 0.5]);
    });

    test('throws error for invalid vertex path', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      expect(() => {
        applyVertexMove(polygon, [0, 10], [2, 2]); // Invalid index
      }).toThrow('Invalid vertex path');
    });
  });

  describe('insertVertexAtSegmentMidpoint', () => {
    test('inserts vertex at midpoint', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [2, 0],
        [2, 2],
        [0, 2],
        [0, 0]
      ]]);

      const inserted = insertVertexAtSegmentMidpoint(polygon, 0, 0);
      const coords = inserted.geometry.coordinates[0];

      expect(coords).toHaveLength(6);
      expect(coords[1]).toEqual([1, 0]); // Midpoint of [0,0] and [2,0]
    });

    test('inserts vertex at custom position', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [2, 0],
        [2, 2],
        [0, 2],
        [0, 0]
      ]]);

      const customPosition: [number, number] = [0.5, 0.5];
      const inserted = insertVertexAtSegmentMidpoint(polygon, 0, 0, customPosition);
      const coords = inserted.geometry.coordinates[0];

      expect(coords).toHaveLength(6);
      expect(coords[1]).toEqual(customPosition);
    });

    test('throws error for invalid segment index', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      expect(() => {
        insertVertexAtSegmentMidpoint(polygon, 0, 10); // Invalid segment
      }).toThrow('Invalid segment index');
    });
  });

  describe('removeVertex', () => {
    test('removes middle vertex', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [2, 0],
        [2, 1],
        [0, 1],
        [0, 0]
      ]]);

      const removed = removeVertex(polygon, 0, 2);
      const coords = removed.geometry.coordinates[0];

      expect(coords).toHaveLength(5);
      expect(coords).not.toContainEqual([2, 0]);
    });

    test('removes first vertex and maintains closure', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      const removed = removeVertex(polygon, 0, 0);
      const coords = removed.geometry.coordinates[0];

      expect(coords[0]).toEqual(coords[coords.length - 1]);
      expect(coords[0]).toEqual([1, 0]); // New first vertex
    });

    test('prevents removal when too few vertices', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0] // Only 4 vertices (minimum)
      ]]);

      expect(() => {
        removeVertex(polygon, 0, 1);
      }).toThrow('Cannot remove vertex: polygon would have too few vertices');
    });

    test('throws error for invalid vertex index', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      expect(() => {
        removeVertex(polygon, 0, 10); // Invalid index
      }).toThrow('Invalid vertex index');
    });
  });

  describe('detectSelfIntersections', () => {
    test('returns false for non-intersecting polygon', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0]
      ]]);

      expect(detectSelfIntersections(polygon)).toBe(false);
    });

    test('detects self-intersecting polygon', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 1],
        [0, 0]
      ]]);

      const intersections = detectSelfIntersections(polygon);
      expect(intersections).not.toBe(false);
      expect(Array.isArray(intersections)).toBe(true);
      if (Array.isArray(intersections)) {
        expect(intersections.length).toBeGreaterThan(0);
      }
    });
  });

  describe('calculatePolygonArea', () => {
    test('calculates area of square polygon', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [0, 0.001], // ~111 meters
        [0.001, 0.001],
        [0.001, 0],
        [0, 0]
      ]]);

      const area = calculatePolygonArea(polygon);
      expect(area).toBeGreaterThan(10000); // Should be roughly 12321 m²
      expect(area).toBeLessThan(15000);
    });

    test('returns 0 for invalid polygon', () => {
      const area = calculatePolygonArea(null as any);
      expect(area).toBe(0);
    });
  });

  describe('calculatePolygonPerimeter', () => {
    test('calculates perimeter of square polygon', () => {
      const polygon = createTestPolygon([[
        [0, 0],
        [0, 0.001], // ~111 meters each side
        [0.001, 0.001],
        [0.001, 0],
        [0, 0]
      ]]);

      const perimeter = calculatePolygonPerimeter(polygon);
      expect(perimeter).toBeGreaterThan(400); // Should be roughly 444 meters
      expect(perimeter).toBeLessThan(500);
    });

    test('returns 0 for MultiPolygon', () => {
      const multiPolygon: BoundaryFeature = {
        type: 'Feature',
        geometry: {
          type: 'MultiPolygon',
          coordinates: [
            [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]
          ]
        },
        properties: {}
      };

      const perimeter = calculatePolygonPerimeter(multiPolygon);
      expect(perimeter).toBe(0);
    });
  });

  describe('snapToGrid', () => {
    test('snaps coordinates to grid', () => {
      const coord: [number, number] = [1.2345, 2.6789];
      const gridSize = 0.1;
      
      const snapped = snapToGrid(coord, gridSize);
      
      expect(snapped[0]).toBe(1.2);
      expect(snapped[1]).toBe(2.7);
    });

    test('handles exact grid coordinates', () => {
      const coord: [number, number] = [1.0, 2.0];
      const gridSize = 0.1;
      
      const snapped = snapToGrid(coord, gridSize);
      
      expect(snapped[0]).toBe(1.0);
      expect(snapped[1]).toBe(2.0);
    });
  });

  describe('createGridSnapStrategy', () => {
    test('creates working snap strategy', () => {
      const snapStrategy = createGridSnapStrategy(10); // 10 meter grid
      
      const coord: [number, number] = [1.000123, 2.000456];
      const snapped = snapStrategy(coord);
      
      // Should be snapped to nearest grid point
      expect(typeof snapped[0]).toBe('number');
      expect(typeof snapped[1]).toBe('number');
      expect(snapped[0]).not.toBe(coord[0]); // Should be different due to snapping
      expect(snapped[1]).not.toBe(coord[1]);
    });
  });
});
