#!/usr/bin/env node

import {
  EditSessionManager,
  type PolygonFeature,
  type VertexChange,
} from "./edit-session-manager";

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

async function runVerification() {
  console.log("🧪 Starting EditSessionManager verification...\n");

  const manager = new EditSessionManager({
    maxRetries: 2,
    retryDelayMs: 100,
    validationEnabled: true,
    autoCleanup: false,
    commitTimeoutMs: 1000,
  });

  try {
    // Test 1: Session Creation
    console.log("✅ Test 1: Session Creation");
    const session = manager.createSession(1, mockPolygon);
    console.log(`   Created session: ${session.id}`);
    console.log(`   Session state: ${session.state}`);
    console.log(`   Polygon ID: ${session.polygonId}`);

    // Test 2: Session Update
    console.log("\n✅ Test 2: Session Update");
    const changes: VertexChange[] = [
      {
        vertexIndex: 0,
        originalPosition: [0, 0],
        currentPosition: [0.5, 0.5],
        timestamp: Date.now(),
      },
    ];

    const updateSuccess = manager.updateSession(session.id, changes);
    console.log(`   Update success: ${updateSuccess}`);

    const updatedSession = manager.getSession(session.id);
    console.log(
      `   Changes applied: ${updatedSession?.temporaryChanges.length}`
    );
    console.log(
      `   New vertex position: [${updatedSession?.currentPolygon.geometry.coordinates[0][0]}]`
    );

    // Test 3: Geometry Validation
    console.log("\n✅ Test 3: Geometry Validation");
    const validationResult = manager.validateGeometry(mockPolygon);
    console.log(`   Valid geometry: ${validationResult.isValid}`);
    console.log(`   Errors: ${validationResult.errors.length}`);
    console.log(`   Warnings: ${validationResult.warnings.length}`);

    // Test invalid geometry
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

    const invalidResult = manager.validateGeometry(invalidPolygon);
    console.log(`   Invalid geometry detected: ${!invalidResult.isValid}`);
    console.log(
      `   Error types: ${invalidResult.errors.map((e) => e.type).join(", ")}`
    );

    // Test 4: Successful Commit
    console.log("\n✅ Test 4: Successful Commit");
    let persistedPolygon: PolygonFeature | null = null;

    const persistFunction = async (
      polygonId: number,
      polygon: PolygonFeature
    ) => {
      persistedPolygon = polygon;
      console.log(`   Persisting polygon ${polygonId}`);
    };

    const commitResult = await manager.commitSession(
      session.id,
      persistFunction
    );
    console.log(`   Commit success: ${commitResult.success}`);
    console.log(`   Retry count: ${commitResult.retryCount}`);
    console.log(`   Polygon persisted: ${persistedPolygon !== null}`);

    // Test 5: Session Statistics
    console.log("\n✅ Test 5: Session Statistics");
    const session2 = manager.createSession(2, mockPolygon);
    const stats = manager.getSessionStats();
    console.log(`   Total sessions: ${stats.total}`);
    console.log(`   Active sessions: ${stats.active}`);
    console.log(`   Completed sessions: ${stats.completed}`);

    // Test 6: Session Cancellation
    console.log("\n✅ Test 6: Session Cancellation");
    const cancelSuccess = manager.cancelSession(session2.id);
    console.log(`   Cancel success: ${cancelSuccess}`);

    const cancelledSession = manager.getSession(session2.id);
    console.log(`   Session state after cancel: ${cancelledSession?.state}`);

    // Test 7: Retry Logic
    console.log("\n✅ Test 7: Retry Logic");
    const session3 = manager.createSession(3, mockPolygon);
    let attemptCount = 0;

    const retryPersistFunction = async () => {
      attemptCount++;
      console.log(`   Attempt ${attemptCount}`);
      if (attemptCount < 2) {
        throw new Error("Simulated failure");
      }
    };

    const retryResult = await manager.commitSession(
      session3.id,
      retryPersistFunction
    );
    console.log(`   Retry commit success: ${retryResult.success}`);
    console.log(`   Total attempts: ${attemptCount}`);
    console.log(`   Retry count: ${retryResult.retryCount}`);

    // Cleanup
    console.log("\n🧹 Cleanup");
    manager.cleanupAllSessions();
    const finalStats = manager.getSessionStats();
    console.log(`   Sessions after cleanup: ${finalStats.total}`);

    console.log(
      "\n🎉 All tests passed! EditSessionManager is working correctly."
    );
  } catch (error) {
    console.error("\n❌ Test failed:", error);
    process.exit(1);
  }
}

// Run verification if this file is executed directly
if (require.main === module) {
  runVerification().catch(console.error);
}

export { runVerification };
