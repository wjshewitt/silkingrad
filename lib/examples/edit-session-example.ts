/**
 * Example demonstrating the enhanced edit session commit mechanism
 * This shows how to use the EditSessionManager with the polygon store
 * for robust boundary editing with validation and error handling.
 */

import { usePolygonStore } from "../stores/polygon-store";
import type { PolygonFeature, VertexChange } from "../edit-session-manager";

// Example polygon for demonstration
const examplePolygon: PolygonFeature = {
  type: "Feature",
  geometry: {
    type: "Polygon",
    coordinates: [
      [
        [-0.1, 51.5], // London area coordinates
        [-0.09, 51.5],
        [-0.09, 51.51],
        [-0.1, 51.51],
        [-0.1, 51.5], // Closed
      ],
    ],
  },
  properties: {
    id: 1,
    name: "Example Site Boundary",
    createdAt: Date.now(),
  },
};

/**
 * Example: Complete boundary editing workflow
 */
export async function demonstrateEditWorkflow() {
  console.log("🏗️ Starting boundary edit workflow demonstration...\n");

  // Get store instance
  const store = usePolygonStore.getState();

  try {
    // Step 1: Add a polygon to edit
    console.log("1️⃣ Adding polygon to store");
    store.addPolygon(examplePolygon);
    const polygonId = store.polygons.length - 1;
    console.log(`   Added polygon with ID: ${polygonId}`);

    // Step 2: Start boundary edit session
    console.log("\n2️⃣ Starting boundary edit session");
    const sessionId = store.startBoundaryEdit(polygonId);
    console.log(`   Started edit session: ${sessionId}`);
    console.log(`   Edit mode: ${store.mode}`);
    console.log(`   Selected polygon: ${store.selectedPolygonId}`);

    // Step 3: Make some vertex changes
    console.log("\n3️⃣ Making vertex changes");
    const changes: VertexChange[] = [
      {
        vertexIndex: 0,
        originalPosition: [-0.1, 51.5],
        currentPosition: [-0.105, 51.505], // Move vertex slightly
        timestamp: Date.now(),
      },
      {
        vertexIndex: 2,
        originalPosition: [-0.09, 51.51],
        currentPosition: [-0.085, 51.515], // Move another vertex
        timestamp: Date.now() + 1,
      },
    ];

    store.updateBoundaryEdit(sessionId, changes);
    console.log(`   Applied ${changes.length} vertex changes`);

    const session = store.activeSessions.get(sessionId);
    console.log(
      `   Session has temporary changes: ${
        session?.temporaryChanges.length || 0
      }`
    );

    // Step 4: Get edit session statistics
    console.log("\n4️⃣ Edit session statistics");
    const stats = store.getEditSessionStats();
    console.log(`   Total sessions: ${stats.total}`);
    console.log(`   Active sessions: ${stats.active}`);
    console.log(`   Committing sessions: ${stats.committing}`);

    // Step 5: Commit the changes (with validation and retry logic)
    console.log("\n5️⃣ Committing boundary changes");
    const commitResult = await store.commitBoundaryEdit(sessionId);

    if (commitResult.success) {
      console.log(
        `   ✅ Commit successful after ${commitResult.retryCount} attempts`
      );
      console.log(`   Mode after commit: ${store.mode}`);
      console.log(
        `   Edit session cleaned up: ${!store.activeSessions.has(sessionId)}`
      );

      // Verify the polygon was updated
      const updatedPolygon = store.polygons[polygonId];
      const newFirstVertex = updatedPolygon.geometry.coordinates[0][0];
      console.log(
        `   Updated first vertex: [${newFirstVertex[0]}, ${newFirstVertex[1]}]`
      );
    } else {
      console.log(`   ❌ Commit failed: ${commitResult.error?.message}`);
      console.log(`   Retry count: ${commitResult.retryCount}`);
    }

    console.log("\n🎉 Boundary edit workflow completed successfully!");
  } catch (error) {
    console.error("\n❌ Workflow failed:", error);

    // Cleanup on error
    const activeSessions = Array.from(store.activeSessions.keys());
    activeSessions.forEach((sessionId) => {
      store.cancelBoundaryEdit(sessionId);
    });
  }
}

/**
 * Example: Error handling and recovery
 */
export async function demonstrateErrorHandling() {
  console.log("🚨 Starting error handling demonstration...\n");

  const store = usePolygonStore.getState();

  try {
    // Add polygon
    store.addPolygon(examplePolygon);
    const polygonId = store.polygons.length - 1;

    // Start edit session
    const sessionId = store.startBoundaryEdit(polygonId);
    console.log(`Started edit session: ${sessionId}`);

    // Create invalid geometry (too few vertices)
    console.log("\n1️⃣ Testing invalid geometry handling");
    const invalidChanges: VertexChange[] = [
      {
        vertexIndex: 1,
        originalPosition: [-0.09, 51.5],
        currentPosition: [-0.1, 51.5], // Make vertex coincident with first vertex
        timestamp: Date.now(),
      },
      {
        vertexIndex: 2,
        originalPosition: [-0.09, 51.51],
        currentPosition: [-0.1, 51.5], // Make another vertex coincident
        timestamp: Date.now() + 1,
      },
    ];

    store.updateBoundaryEdit(sessionId, invalidChanges);

    // Try to commit invalid geometry
    const commitResult = await store.commitBoundaryEdit(sessionId);

    if (!commitResult.success) {
      console.log(
        `   ✅ Invalid geometry correctly rejected: ${commitResult.error?.message}`
      );
    } else {
      console.log(`   ⚠️ Invalid geometry was unexpectedly accepted`);
    }

    // Cancel the session
    console.log("\n2️⃣ Cancelling invalid session");
    store.cancelBoundaryEdit(sessionId);
    console.log(
      `   Session cancelled: ${!store.activeSessions.has(sessionId)}`
    );
    console.log(`   Mode reset: ${store.mode}`);

    console.log("\n🎉 Error handling demonstration completed!");
  } catch (error) {
    console.error("\n❌ Error handling demonstration failed:", error);
  }
}

/**
 * Example: Session cleanup and memory management
 */
export function demonstrateSessionCleanup() {
  console.log("🧹 Starting session cleanup demonstration...\n");

  const store = usePolygonStore.getState();

  // Create multiple sessions
  console.log("1️⃣ Creating multiple edit sessions");
  store.addPolygon(examplePolygon);
  store.addPolygon({ ...examplePolygon, properties: { id: 2 } });
  store.addPolygon({ ...examplePolygon, properties: { id: 3 } });

  const session1 = store.startBoundaryEdit(0);
  const session2 = store.startBoundaryEdit(1);
  const session3 = store.startBoundaryEdit(2);

  console.log(`   Created sessions: ${session1}, ${session2}, ${session3}`);

  let stats = store.getEditSessionStats();
  console.log(`   Active sessions: ${stats.active}`);

  // Cancel some sessions
  console.log("\n2️⃣ Cancelling sessions");
  store.cancelBoundaryEdit(session2);
  store.cancelBoundaryEdit(session3);

  stats = store.getEditSessionStats();
  console.log(`   Active sessions after cancellation: ${stats.active}`);
  console.log(`   Cancelled sessions: ${stats.cancelled}`);

  // Clean up completed sessions
  console.log("\n3️⃣ Cleaning up completed sessions");
  store.cleanupCompletedSessions();

  stats = store.getEditSessionStats();
  console.log(`   Total sessions after cleanup: ${stats.total}`);

  // Final cleanup
  store.cancelBoundaryEdit(session1);
  store.cleanupCompletedSessions();

  console.log("\n🎉 Session cleanup demonstration completed!");
}

/**
 * Run all demonstrations
 */
export async function runAllDemonstrations() {
  console.log("🚀 Running all EditSessionManager demonstrations...\n");

  await demonstrateEditWorkflow();
  console.log("\n" + "=".repeat(60) + "\n");

  await demonstrateErrorHandling();
  console.log("\n" + "=".repeat(60) + "\n");

  demonstrateSessionCleanup();

  console.log("\n✨ All demonstrations completed successfully!");
}
