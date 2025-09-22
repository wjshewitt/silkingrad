import {
  EditSessionManager,
  type PolygonFeature,
  type VertexChange,
} from "../edit-session-manager";

// Mock polygon for testing
const mockPolygon: PolygonFeature = {
  type: "Feature",
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
        [0, 0], // Closed polygon
      ],
    ],
  },
  properties: {
    id: 1,
  },
};

describe("EditSessionManager", () => {
  let manager: EditSessionManager;

  beforeEach(() => {
    manager = new EditSessionManager({
      maxRetries: 2,
      retryDelayMs: 100,
      validationEnabled: true,
      autoCleanup: false, // Disable for testing
      commitTimeoutMs: 1000,
    });
  });

  afterEach(() => {
    manager.cleanupAllSessions();
  });

  describe("Session Creation", () => {
    test("should create a new edit session", () => {
      const session = manager.createSession(1, mockPolygon);

      expect(session.id).toBeDefined();
      expect(session.polygonId).toBe(1);
      expect(session.state).toBe("active");
      expect(session.originalPolygon).toEqual(mockPolygon);
      expect(session.currentPolygon).toEqual(mockPolygon);
      expect(session.temporaryChanges).toEqual([]);
    });

    test("should generate unique session IDs", () => {
      const session1 = manager.createSession(1, mockPolygon);
      const session2 = manager.createSession(2, mockPolygon);

      expect(session1.id).not.toBe(session2.id);
    });
  });

  describe("Session Updates", () => {
    test("should update session with vertex changes", () => {
      const session = manager.createSession(1, mockPolygon);
      const changes: VertexChange[] = [
        {
          vertexIndex: 0,
          originalPosition: [0, 0],
          currentPosition: [0.5, 0.5],
          timestamp: Date.now(),
        },
      ];

      const success = manager.updateSession(session.id, changes);
      expect(success).toBe(true);

      const updatedSession = manager.getSession(session.id);
      expect(updatedSession?.temporaryChanges).toEqual(changes);
      expect(updatedSession?.currentPolygon.geometry.coordinates[0][0]).toEqual(
        [0.5, 0.5]
      );
    });

    test("should fail to update non-existent session", () => {
      const changes: VertexChange[] = [
        {
          vertexIndex: 0,
          originalPosition: [0, 0],
          currentPosition: [0.5, 0.5],
          timestamp: Date.now(),
        },
      ];

      const success = manager.updateSession("non-existent", changes);
      expect(success).toBe(false);
    });
  });

  describe("Geometry Validation", () => {
    test("should validate valid polygon", () => {
      const result = manager.validateGeometry(mockPolygon);
      expect(result.isValid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    test("should detect invalid polygon with too few vertices", () => {
      const invalidPolygon: PolygonFeature = {
        ...mockPolygon,
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [0, 0], // Only 2 unique vertices
            ],
          ],
        },
      };

      const result = manager.validateGeometry(invalidPolygon);
      expect(result.isValid).toBe(false);
      expect(result.errors.some((e) => e.type === "min-vertices")).toBe(true);
    });

    test("should detect unclosed polygon and suggest fix", () => {
      const unclosedPolygon: PolygonFeature = {
        ...mockPolygon,
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
              [0.1, 0.1], // Not properly closed
            ],
          ],
        },
      };

      const result = manager.validateGeometry(unclosedPolygon);
      expect(result.isValid).toBe(false);
      expect(result.canAutoFix).toBe(true);
      expect(result.suggestedFix).toBeDefined();
    });
  });

  describe("Session Commit", () => {
    test("should successfully commit valid session", async () => {
      const session = manager.createSession(1, mockPolygon);
      let persistedPolygon: PolygonFeature | null = null;

      const persistFunction = async (
        polygonId: number,
        polygon: PolygonFeature
      ) => {
        persistedPolygon = polygon;
      };

      const result = await manager.commitSession(session.id, persistFunction);

      expect(result.success).toBe(true);
      expect(result.sessionId).toBe(session.id);
      expect(persistedPolygon).toEqual(mockPolygon);
    });

    test("should fail to commit invalid session", async () => {
      const result = await manager.commitSession(
        "non-existent",
        async () => {}
      );

      expect(result.success).toBe(false);
      expect(result.error?.message).toContain("not found");
    });

    test("should retry failed commits", async () => {
      const session = manager.createSession(1, mockPolygon);
      let attemptCount = 0;

      const persistFunction = async () => {
        attemptCount++;
        if (attemptCount < 2) {
          throw new Error("Simulated failure");
        }
      };

      const result = await manager.commitSession(session.id, persistFunction);

      expect(result.success).toBe(true);
      expect(result.retryCount).toBe(2);
      expect(attemptCount).toBe(2);
    });

    test("should fail after max retries", async () => {
      const session = manager.createSession(1, mockPolygon);

      const persistFunction = async () => {
        throw new Error("Persistent failure");
      };

      const result = await manager.commitSession(session.id, persistFunction);

      expect(result.success).toBe(false);
      expect(result.retryCount).toBe(2); // maxRetries
      expect(result.error?.message).toContain("Persistent failure");
    });
  });

  describe("Session Cancellation", () => {
    test("should cancel active session", () => {
      const session = manager.createSession(1, mockPolygon);
      const success = manager.cancelSession(session.id);

      expect(success).toBe(true);

      const cancelledSession = manager.getSession(session.id);
      expect(cancelledSession?.state).toBe("cancelled");
    });

    test("should handle cancellation of non-existent session", () => {
      const success = manager.cancelSession("non-existent");
      expect(success).toBe(false);
    });
  });

  describe("Session Management", () => {
    test("should get active sessions", () => {
      const session1 = manager.createSession(1, mockPolygon);
      const session2 = manager.createSession(2, mockPolygon);

      const activeSessions = manager.getActiveSessions();
      expect(activeSessions).toHaveLength(2);
      expect(activeSessions.map((s) => s.id)).toContain(session1.id);
      expect(activeSessions.map((s) => s.id)).toContain(session2.id);
    });

    test("should get session statistics", () => {
      manager.createSession(1, mockPolygon);
      manager.createSession(2, mockPolygon);

      const stats = manager.getSessionStats();
      expect(stats.total).toBe(2);
      expect(stats.active).toBe(2);
      expect(stats.committing).toBe(0);
      expect(stats.completed).toBe(0);
      expect(stats.cancelled).toBe(0);
    });

    test("should cleanup all sessions", () => {
      manager.createSession(1, mockPolygon);
      manager.createSession(2, mockPolygon);

      expect(manager.getSessionStats().total).toBe(2);

      manager.cleanupAllSessions();

      expect(manager.getSessionStats().total).toBe(0);
    });
  });
});
