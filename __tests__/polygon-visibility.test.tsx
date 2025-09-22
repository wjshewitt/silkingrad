import { renderHook, act } from "@testing-library/react";
import { usePolygonStore } from "../lib/stores/polygon-store";

describe("Polygon Visibility Store", () => {
  beforeEach(() => {
    // Reset store state before each test
    act(() => {
      const store = usePolygonStore.getState();
      store.setPolygons([]);
      store.setShowExistingPolygons(false);
      store.setBoundaryPolygon(null);
      store.setMode("view");
    });
  });

  test("should initialize with existing polygons hidden", () => {
    const { result } = renderHook(() => usePolygonStore());

    expect(result.current.showExistingPolygons).toBe(false);
    expect(result.current.polygons).toEqual([]);
    expect(result.current.boundaryPolygon).toBeNull();
  });

  test("should toggle existing polygon visibility", () => {
    const { result } = renderHook(() => usePolygonStore());

    act(() => {
      result.current.setShowExistingPolygons(true);
    });

    expect(result.current.showExistingPolygons).toBe(true);

    act(() => {
      result.current.setShowExistingPolygons(false);
    });

    expect(result.current.showExistingPolygons).toBe(false);
  });

  test("should add polygon and set as boundary on completion", () => {
    const { result } = renderHook(() => usePolygonStore());

    // Set up drawing coordinates
    act(() => {
      result.current.setMode("draw");
      result.current.addDrawCoord([-0.1, 51.5]);
      result.current.addDrawCoord([-0.1, 51.51]);
      result.current.addDrawCoord([-0.09, 51.51]);
    });

    // Complete polygon
    act(() => {
      result.current.completePolygon();
    });

    expect(result.current.polygons).toHaveLength(1);
    expect(result.current.boundaryPolygon).not.toBeNull();
    expect(result.current.mode).toBe("view");
    expect(result.current.drawCoords).toEqual([]);
  });

  test("should hide existing polygons during edit session", () => {
    const { result } = renderHook(() => usePolygonStore());

    // Add a test polygon
    const testPolygon = {
      type: "Feature" as const,
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [-0.1, 51.5],
            [-0.1, 51.51],
            [-0.09, 51.51],
            [-0.1, 51.5],
          ],
        ],
      },
      properties: { createdAt: Date.now() },
    };

    act(() => {
      result.current.addPolygon(testPolygon);
      result.current.setShowExistingPolygons(true);
    });

    expect(result.current.showExistingPolygons).toBe(true);

    // Start edit session
    act(() => {
      result.current.startEditSession(0);
    });

    expect(result.current.showExistingPolygons).toBe(false);
    expect(result.current.mode).toBe("edit");
  });

  test("should validate geometry correctly", () => {
    const { result } = renderHook(() => usePolygonStore());

    const validPolygon = {
      type: "Feature" as const,
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [-0.1, 51.5],
            [-0.1, 51.51],
            [-0.09, 51.51],
            [-0.1, 51.5],
          ],
        ],
      },
      properties: {},
    };

    const invalidPolygon = {
      type: "Feature" as const,
      geometry: {
        type: "Polygon" as const,
        coordinates: [
          [
            [-0.1, 51.5],
            [-0.1, 51.51],
          ],
        ],
      },
      properties: {},
    };

    act(() => {
      const validResult = result.current.validateGeometry(validPolygon);
      expect(validResult.isValid).toBe(true);
      expect(validResult.errors).toHaveLength(0);

      const invalidResult = result.current.validateGeometry(invalidPolygon);
      expect(invalidResult.isValid).toBe(false);
      expect(invalidResult.errors).toContainEqual(
        expect.objectContaining({
          type: "min-vertices",
          severity: "error",
        })
      );
    });
  });
});
