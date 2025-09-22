# Edit Session Commit Mechanism

This document describes the enhanced edit session commit mechanism implemented for the LandVision Planning Terminal boundary editing system.

## Overview

The edit session commit mechanism provides robust, validated, and error-resilient boundary editing with automatic retry logic and comprehensive error handling. It ensures that boundary modifications are properly validated before being committed to persistent storage.

## Architecture

### Core Components

1. **EditSessionManager** - Manages the complete lifecycle of edit sessions
2. **Enhanced Polygon Store** - Integrates with EditSessionManager for state management
3. **Validation System** - Ensures geometry integrity before commits
4. **Retry Logic** - Handles transient failures with exponential backoff

### Key Features

- ✅ **Session Validation** - Geometry validation before commit
- ✅ **Automatic Retry** - Configurable retry logic with exponential backoff
- ✅ **Error Recovery** - Comprehensive error handling and recovery mechanisms
- ✅ **Memory Management** - Automatic cleanup of completed sessions
- ✅ **Concurrent Safety** - Prevents concurrent commits on the same session
- ✅ **Performance Monitoring** - Session statistics and performance metrics

## Usage

### Basic Edit Session Workflow

```typescript
import { usePolygonStore } from "../stores/polygon-store";

// 1. Start an edit session
const store = usePolygonStore.getState();
const sessionId = store.startBoundaryEdit(polygonId);

// 2. Make vertex changes
const changes = [
  {
    vertexIndex: 0,
    originalPosition: [lng1, lat1],
    currentPosition: [lng2, lat2],
    timestamp: Date.now(),
  },
];
store.updateBoundaryEdit(sessionId, changes);

// 3. Commit changes (with validation and retry)
const result = await store.commitBoundaryEdit(sessionId);

if (result.success) {
  console.log("Changes committed successfully");
} else {
  console.error("Commit failed:", result.error);
}
```

### Error Handling

```typescript
const result = await store.commitBoundaryEdit(sessionId);

if (!result.success) {
  switch (result.error?.message) {
    case "Geometry validation failed":
      // Handle invalid geometry
      break;
    case "Commit timeout":
      // Handle timeout
      break;
    default:
      // Handle other errors
      break;
  }

  // Optionally retry manually
  if (result.retryCount < maxRetries) {
    const retryResult = await store.retryFailedCommit(sessionId);
  }
}
```

### Session Management

```typescript
// Get session statistics
const stats = store.getEditSessionStats();
console.log(`Active sessions: ${stats.active}`);
console.log(
  `Failed sessions: ${stats.total - stats.completed - stats.cancelled}`
);

// Clean up completed sessions
store.cleanupCompletedSessions();

// Cancel active session
store.cancelBoundaryEdit(sessionId);
```

## Configuration

The EditSessionManager can be configured with the following options:

```typescript
const config = {
  maxRetries: 3, // Maximum retry attempts
  retryDelayMs: 1000, // Base retry delay in milliseconds
  validationEnabled: true, // Enable geometry validation
  autoCleanup: true, // Automatically cleanup completed sessions
  commitTimeoutMs: 5000, // Commit timeout in milliseconds
};
```

## Validation Rules

The system validates polygon geometry before committing changes:

### Error Conditions (Prevent Commit)

- **min-vertices**: Polygon must have at least 3 vertices
- **invalid-geometry**: Polygon must be properly closed
- **self-intersection**: Polygon edges cannot intersect
- **min-area**: Polygon area must be at least 1 m²

### Warning Conditions (Allow Commit)

- **near-minimum**: Polygon area is very small (< 100 m²)
- **complex-geometry**: Polygon has many vertices (> 1000)
- **performance**: Polygon may impact performance

### Auto-Fix Capabilities

- **Unclosed polygons**: Automatically close by duplicating first vertex
- **Duplicate vertices**: Remove consecutive duplicate vertices
- **Invalid coordinates**: Sanitize coordinate values

## Error Recovery

### Retry Logic

- Exponential backoff: delay = baseDelay × 2^(attempt-1)
- Maximum retry attempts configurable
- Automatic retry for transient failures
- Manual retry capability for persistent failures

### Failure Scenarios

1. **Network failures**: Automatic retry with backoff
2. **Validation failures**: Immediate failure with detailed error
3. **Timeout failures**: Retry with increased timeout
4. **Concurrent access**: Queue commits and retry

### Recovery Strategies

- **Revert to original**: Cancel session and restore original geometry
- **Auto-fix and retry**: Apply geometry fixes and retry commit
- **Manual intervention**: Provide detailed error for user action

## Performance Considerations

### Memory Management

- Automatic cleanup of completed sessions
- Visual element disposal on session end
- Event listener cleanup to prevent leaks
- Configurable session history limits

### Optimization Features

- Throttled geometry snapshots during editing
- Efficient coordinate validation
- Minimal memory footprint for session data
- Lazy loading of validation algorithms

## Integration Points

### MapboxDraw Integration

```typescript
// Sync changes from MapboxDraw to store
store.syncWithMapboxDraw(polygonId, drawFeature);

// Validate consistency between components
const validation = store.validatePolygonConsistency(polygonId);
```

### Visual Cleanup Integration

```typescript
// Register visual elements for cleanup
store.registerVisualElement({
  id: "vertex-marker-1",
  type: "vertex-marker",
  mapElement: marker,
  cleanup: () => marker.remove(),
});

// Clear temporary visuals
store.clearTemporaryVisuals();
```

## Testing

### Unit Tests

- Session creation and lifecycle management
- Geometry validation with various polygon types
- Commit success and failure scenarios
- Retry logic with simulated failures
- Memory cleanup verification

### Integration Tests

- End-to-end edit workflows
- MapboxDraw synchronization
- Visual element cleanup
- Error recovery scenarios
- Performance under load

## Monitoring and Debugging

### Session Statistics

```typescript
const stats = store.getEditSessionStats();
// Returns: { total, active, committing, completed, cancelled, pendingRetries }
```

### Debug Information

- Session state transitions logged
- Validation errors with detailed messages
- Retry attempts with timing information
- Performance metrics for commit operations

### Error Reporting

- Structured error objects with context
- Stack traces for debugging
- Session metadata for troubleshooting
- Performance impact analysis

## Best Practices

### Session Management

1. Always check commit results before proceeding
2. Handle validation errors gracefully
3. Clean up sessions when components unmount
4. Monitor session statistics for performance issues

### Error Handling

1. Provide user feedback for validation failures
2. Implement fallback strategies for critical failures
3. Log errors with sufficient context for debugging
4. Test error scenarios thoroughly

### Performance

1. Limit concurrent edit sessions
2. Clean up completed sessions regularly
3. Monitor memory usage during extended editing
4. Use throttled updates for real-time editing

## Migration Guide

### From Legacy System

1. Replace direct polygon updates with edit sessions
2. Add validation before commits
3. Implement error handling for commit failures
4. Update UI to show commit status and errors

### Breaking Changes

- `commitBoundaryEdit` now returns `CommitResult` instead of `boolean`
- Validation errors prevent commits (previously warnings)
- Session cleanup is now automatic (previously manual)
- Retry logic is built-in (previously external)

## Future Enhancements

### Planned Features

- Collaborative editing with conflict resolution
- Undo/redo for committed changes
- Batch commit operations
- Real-time validation feedback
- Advanced geometry repair algorithms

### Performance Improvements

- WebWorker-based validation for large polygons
- Incremental validation for partial changes
- Optimized memory usage for long editing sessions
- Background cleanup scheduling
