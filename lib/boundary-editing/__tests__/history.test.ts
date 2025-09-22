/**
 * Unit tests for history management
 * 
 * Tests the HistoryManager class for undo/redo functionality,
 * memory management, and edge case handling.
 */

import { HistoryManager, GeometryHistoryManager } from '../utils/history';

describe('HistoryManager', () => {
  let history: HistoryManager<any>;

  beforeEach(() => {
    history = new HistoryManager<any>(5); // Small limit for testing
  });

  describe('basic functionality', () => {
    test('starts with empty history', () => {
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
      expect(history.getCurrentState()).toBe(null);
    });

    test('pushes state correctly', () => {
      const state1 = { id: 1, value: 'test1' };
      
      history.pushState(state1);
      
      expect(history.getCurrentState()).toEqual(state1);
      expect(history.canUndo()).toBe(false); // No previous state
      expect(history.canRedo()).toBe(false);
    });

    test('allows undo after multiple states', () => {
      const state1 = { id: 1, value: 'test1' };
      const state2 = { id: 2, value: 'test2' };
      
      history.pushState(state1);
      history.pushState(state2);
      
      expect(history.canUndo()).toBe(true);
      expect(history.getCurrentState()).toEqual(state2);
      
      const undone = history.undo();
      expect(undone).toEqual(state1);
      expect(history.getCurrentState()).toEqual(state1);
    });

    test('allows redo after undo', () => {
      const state1 = { id: 1, value: 'test1' };
      const state2 = { id: 2, value: 'test2' };
      
      history.pushState(state1);
      history.pushState(state2);
      history.undo();
      
      expect(history.canRedo()).toBe(true);
      
      const redone = history.redo();
      expect(redone).toEqual(state2);
      expect(history.getCurrentState()).toEqual(state2);
    });

    test('clears redo stack when new state pushed after undo', () => {
      const state1 = { id: 1, value: 'test1' };
      const state2 = { id: 2, value: 'test2' };
      const state3 = { id: 3, value: 'test3' };
      
      history.pushState(state1);
      history.pushState(state2);
      history.undo(); // Back to state1
      
      expect(history.canRedo()).toBe(true);
      
      history.pushState(state3); // Should clear redo stack
      
      expect(history.canRedo()).toBe(false);
      expect(history.getCurrentState()).toEqual(state3);
    });
  });

  describe('edge cases', () => {
    test('handles undo when no previous state', () => {
      const state1 = { id: 1, value: 'test1' };
      history.pushState(state1);
      
      const result = history.undo();
      expect(result).toBe(null);
      expect(history.getCurrentState()).toEqual(state1);
    });

    test('handles redo when no next state', () => {
      const state1 = { id: 1, value: 'test1' };
      history.pushState(state1);
      
      const result = history.redo();
      expect(result).toBe(null);
    });

    test('handles multiple undos', () => {
      const state1 = { id: 1, value: 'test1' };
      const state2 = { id: 2, value: 'test2' };
      const state3 = { id: 3, value: 'test3' };
      
      history.pushState(state1);
      history.pushState(state2);
      history.pushState(state3);
      
      history.undo(); // To state2
      expect(history.getCurrentState()).toEqual(state2);
      
      history.undo(); // To state1
      expect(history.getCurrentState()).toEqual(state1);
      
      expect(history.canUndo()).toBe(false);
      expect(history.undo()).toBe(null);
    });

    test('ignores duplicate states', () => {
      const state1 = { id: 1, value: 'test1' };
      
      history.pushState(state1);
      history.pushState(state1); // Duplicate should be ignored
      
      const stats = history.getStats();
      expect(stats.totalStates).toBe(1);
    });
  });

  describe('memory management', () => {
    test('respects maximum history size', () => {
      const maxSize = 3;
      const limitedHistory = new HistoryManager<any>(maxSize);
      
      // Push more states than the limit
      for (let i = 1; i <= 5; i++) {
        limitedHistory.pushState({ id: i, value: `test${i}` });
      }
      
      const stats = limitedHistory.getStats();
      expect(stats.totalStates).toBe(maxSize);
      expect(limitedHistory.getCurrentState()).toEqual({ id: 5, value: 'test5' });
      
      // Should only be able to undo to state 3 (oldest retained)
      limitedHistory.undo(); // To state 4
      limitedHistory.undo(); // To state 3
      expect(limitedHistory.canUndo()).toBe(false);
    });

    test('updates max size dynamically', () => {
      // Start with larger history
      for (let i = 1; i <= 5; i++) {
        history.pushState({ id: i, value: `test${i}` });
      }
      
      expect(history.getStats().totalStates).toBe(5);
      
      // Reduce max size
      history.setMaxSize(3);
      
      const stats = history.getStats();
      expect(stats.totalStates).toBe(3);
      expect(history.getCurrentState()).toEqual({ id: 5, value: 'test5' });
    });

    test('calculates memory usage', () => {
      const smallState = { id: 1 };
      const largeState = { 
        id: 2, 
        data: 'x'.repeat(1000) // Large string
      };
      
      history.pushState(smallState);
      const smallStats = history.getStats();
      
      history.pushState(largeState);
      const largeStats = history.getStats();
      
      expect(largeStats.memoryUsage).toBeGreaterThan(smallStats.memoryUsage);
      expect(largeStats.memoryUsage).toBeGreaterThan(1000);
    });
  });

  describe('history navigation', () => {
    test('jumps to specific state by index', () => {
      const states = [
        { id: 1, value: 'test1' },
        { id: 2, value: 'test2' },
        { id: 3, value: 'test3' }
      ];
      
      states.forEach(state => history.pushState(state));
      
      const jumped = history.jumpToState(1);
      expect(jumped).toEqual(states[1]);
      expect(history.getCurrentState()).toEqual(states[1]);
      
      // Can undo and redo from jumped position
      expect(history.canUndo()).toBe(true);
      expect(history.canRedo()).toBe(true);
    });

    test('returns null for invalid jump index', () => {
      history.pushState({ id: 1, value: 'test1' });
      
      expect(history.jumpToState(-1)).toBe(null);
      expect(history.jumpToState(10)).toBe(null);
    });

    test('gets context states around current position', () => {
      const states = [
        { id: 1, value: 'test1' },
        { id: 2, value: 'test2' },
        { id: 3, value: 'test3' },
        { id: 4, value: 'test4' },
        { id: 5, value: 'test5' }
      ];
      
      states.forEach(state => history.pushState(state));
      history.jumpToState(2); // Position at state 3
      
      const context = history.getContextStates(2);
      
      expect(context.before).toHaveLength(2);
      expect(context.before[0].state).toEqual(states[0]);
      expect(context.before[1].state).toEqual(states[1]);
      expect(context.current?.state).toEqual(states[2]);
      expect(context.after).toHaveLength(2);
      expect(context.after[0].state).toEqual(states[3]);
      expect(context.after[1].state).toEqual(states[4]);
    });
  });

  describe('history metadata', () => {
    test('stores and retrieves descriptions', () => {
      const state = { id: 1, value: 'test1' };
      const description = 'Initial state';
      
      history.pushState(state, description);
      
      const entry = history.getCurrentEntry();
      expect(entry?.description).toBe(description);
      expect(entry?.timestamp).toBeInstanceOf(Number);
    });

    test('generates history summary', () => {
      history.pushState({ id: 1 }, 'First');
      history.pushState({ id: 2 }, 'Second');
      history.pushState({ id: 3 }, 'Third');
      history.undo(); // Back to Second
      
      const summary = history.getHistorySummary();
      
      expect(summary).toHaveLength(3);
      expect(summary[0].description).toBe('First');
      expect(summary[1].description).toBe('Second');
      expect(summary[1].isCurrent).toBe(true); // Currently at Second
      expect(summary[2].description).toBe('Third');
      expect(summary[2].isCurrent).toBe(false);
    });
  });

  describe('cleanup', () => {
    test('clears all history', () => {
      history.pushState({ id: 1 });
      history.pushState({ id: 2 });
      
      expect(history.getStats().totalStates).toBe(2);
      
      history.clear();
      
      expect(history.getStats().totalStates).toBe(0);
      expect(history.getCurrentState()).toBe(null);
      expect(history.canUndo()).toBe(false);
      expect(history.canRedo()).toBe(false);
    });
  });
});

describe('GeometryHistoryManager', () => {
  let geoHistory: GeometryHistoryManager;

  beforeEach(() => {
    geoHistory = new GeometryHistoryManager(10);
  });

  describe('geometry-specific functionality', () => {
    test('pushes geometry with auto-generated description', () => {
      const polygon = {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]
        },
        properties: {}
      };

      geoHistory.pushGeometry(polygon);
      
      const entry = geoHistory.getCurrentEntry();
      expect(entry?.description).toBe('Polygon (5 vertices)');
    });

    test('uses custom operation description', () => {
      const polygon = {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]
        },
        properties: {}
      };

      geoHistory.pushGeometry(polygon, 'Vertex moved');
      
      const entry = geoHistory.getCurrentEntry();
      expect(entry?.description).toBe('Vertex moved');
    });

    test('handles MultiPolygon coordinate counting', () => {
      const multiPolygon = {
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

      geoHistory.pushGeometry(multiPolygon);
      
      const entry = geoHistory.getCurrentEntry();
      expect(entry?.description).toBe('MultiPolygon (10 vertices)');
    });

    test('validates geometry features', () => {
      const validPolygon = {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [[[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]]]
        },
        properties: {}
      };

      const invalidFeature = {
        type: 'Point', // Wrong type
        coordinates: [0, 0]
      };

      expect(geoHistory.validateGeometry(validPolygon)).toBe(true);
      expect(geoHistory.validateGeometry(invalidFeature)).toBe(false);
      expect(geoHistory.validateGeometry(null)).toBe(false);
    });
  });

  describe('error handling', () => {
    test('handles malformed geometry gracefully', () => {
      const malformedGeometry = {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: null // Invalid coordinates
        },
        properties: {}
      };

      geoHistory.pushGeometry(malformedGeometry);
      
      const entry = geoHistory.getCurrentEntry();
      expect(entry?.description).toBe('Polygon (0 vertices)');
    });
  });
});
