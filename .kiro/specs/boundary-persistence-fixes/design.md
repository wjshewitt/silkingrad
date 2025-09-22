# Design Document

## Overview

This design addresses the boundary persistence and visual cleanup issues in the LandVision Planning Terminal. The core problem is that boundary edits are not being properly committed to persistent storage, and old boundary visualizations are not being cleaned up. The solution involves implementing a robust edit session management system, improving synchronization between MapboxDraw and the Zustand store, and ensuring proper cleanup of visual artifacts.

## Architecture

### Edit Session Lifecycle

The boundary editing system will follow a clear lifecycle pattern:

1. **Edit Start**: Create temporary edit state, enable visual editing
2. **Edit Active**: Handle real-time updates in temporary state
3. **Edit Commit**: Transfer temporary changes to persistent storage
4. **Edit Cancel**: Discard temporary changes, restore original state
5. **Cleanup**: Remove temporary visual elements and resources

### Component Interaction Flow

```
User Interaction → MapboxDraw → PolygonEditLayer → EditSessionManager → Zustand Store → Visual Update
```

## Components and Interfaces

### 1. Enhanced Edit Session Manager

**Purpose**: Manage the complete lifecycle of boundary editing sessions

```typescript
interface EditSessionManager {
  startSession(polygonId: number): EditSession;
  updateSession(sessionId: string, changes: PartialPolygonUpdate): void;
  commitSession(sessionId: string): Promise<boolean>;
  cancelSession(sessionId: string): void;
  getActiveSession(): EditSession | null;
  cleanupSession(sessionId: string): void;
}

interface EditSession {
  id: string;
  polygonId: number;
  originalPolygon: PolygonFeature;
  currentPolygon: PolygonFeature;
  temporaryChanges: VertexChange[];
  visualElements: VisualElement[];
  state: "active" | "committing" | "cancelling" | "completed";
  startTime: number;
  lastUpdateTime: number;
}

interface VertexChange {
  vertexIndex: number;
  originalPosition: Coord;
  currentPosition: Coord;
  timestamp: number;
}

interface VisualElement {
  id: string;
  type: "vertex-marker" | "edge-line" | "polygon-fill";
  mapElement: any; // MapLibre layer or marker reference
  cleanup: () => void;
}
```

### 2. Store Synchronization Layer

**Purpose**: Ensure consistent data flow between MapboxDraw and Zustand store

```typescript
interface StoreSynchronizer {
  syncFromDrawToStore(drawFeature: any, polygonId: number): Promise<void>;
  syncFromStoreToDraws(
    polygonId: number,
    polygon: PolygonFeature
  ): Promise<void>;
  validateSynchronization(polygonId: number): SyncValidationResult;
  handleSyncConflict(conflict: SyncConflict): void;
}

interface SyncValidationResult {
  isValid: boolean;
  drawState: PolygonFeature;
  storeState: PolygonFeature;
  differences: GeometryDifference[];
}

interface SyncConflict {
  polygonId: number;
  drawVersion: PolygonFeature;
  storeVersion: PolygonFeature;
  conflictType: "geometry" | "properties" | "timing";
  resolution: "prefer-draw" | "prefer-store" | "merge" | "user-choice";
}
```

### 3. Visual Cleanup Manager

**Purpose**: Handle proper cleanup of boundary visualizations

```typescript
interface VisualCleanupManager {
  registerVisualElement(element: VisualElement): void;
  cleanupPolygonVisuals(polygonId: number): void;
  cleanupEditSession(sessionId: string): void;
  cleanupAllTemporary(): void;
  scheduleCleanup(elementId: string, delay: number): void;
}

interface CleanupStrategy {
  immediate: (element: VisualElement) => void;
  animated: (element: VisualElement, duration: number) => Promise<void>;
  batch: (elements: VisualElement[]) => Promise<void>;
}
```

### 4. Enhanced Polygon Store Actions

**Purpose**: Extend the Zustand store with better edit session support

```typescript
interface EnhancedPolygonStoreActions {
  // Edit session management
  startBoundaryEdit(polygonId: number): string; // returns session ID
  updateBoundaryEdit(sessionId: string, changes: VertexChange[]): void;
  commitBoundaryEdit(sessionId: string): Promise<boolean>;
  cancelBoundaryEdit(sessionId: string): void;

  // Synchronization
  syncWithMapboxDraw(polygonId: number, drawFeature: any): void;
  validatePolygonConsistency(polygonId: number): ValidationResult;

  // Visual state management
  setPolygonVisualState(polygonId: number, state: VisualState): void;
  clearTemporaryVisuals(): void;
}

interface VisualState {
  isEditing: boolean;
  hasTemporaryChanges: boolean;
  visualElements: string[]; // IDs of visual elements
  lastCleanupTime: number;
}
```

## Data Models

### Enhanced Edit Session State

```typescript
interface BoundaryEditState {
  activeSessions: Map<string, EditSession>;
  visualElements: Map<string, VisualElement>;
  syncState: Map<number, SyncState>; // polygonId -> sync state
  cleanupQueue: CleanupTask[];
  performanceMetrics: EditPerformanceMetrics;
}

interface SyncState {
  polygonId: number;
  lastDrawUpdate: number;
  lastStoreUpdate: number;
  pendingSync: boolean;
  syncDirection: "draw-to-store" | "store-to-draw" | "bidirectional";
}

interface CleanupTask {
  id: string;
  elementId: string;
  scheduledTime: number;
  priority: "immediate" | "normal" | "low";
  cleanup: () => void;
}
```

### Persistence Layer Enhancement

```typescript
interface BoundaryPersistenceLayer {
  savePolygonChanges(
    polygonId: number,
    changes: PolygonChange[]
  ): Promise<boolean>;
  loadPolygonState(polygonId: number): Promise<PolygonFeature | null>;
  createBackup(polygonId: number, polygon: PolygonFeature): Promise<string>;
  restoreFromBackup(backupId: string): Promise<PolygonFeature>;
  validateStorageIntegrity(): Promise<ValidationResult>;
}

interface PolygonChange {
  type: "vertex-move" | "vertex-add" | "vertex-delete" | "geometry-replace";
  timestamp: number;
  data: any;
  metadata: {
    sessionId: string;
    userId?: string;
    source: "user-edit" | "system-correction" | "import";
  };
}
```

## Error Handling

### Edit Session Error Recovery

```typescript
interface EditErrorRecovery {
  handleCommitFailure(sessionId: string, error: Error): Promise<RecoveryResult>;
  handleSyncFailure(polygonId: number, error: Error): Promise<RecoveryResult>;
  handleVisualCleanupFailure(elementId: string, error: Error): void;
  createErrorReport(error: EditError): ErrorReport;
}

interface RecoveryResult {
  success: boolean;
  action: "retry" | "revert" | "manual-intervention";
  message: string;
  data?: any;
}

interface EditError {
  type:
    | "commit-failed"
    | "sync-failed"
    | "validation-failed"
    | "cleanup-failed";
  sessionId?: string;
  polygonId?: number;
  originalError: Error;
  context: any;
  timestamp: number;
}
```

### Validation and Consistency Checks

```typescript
interface ConsistencyValidator {
  validateEditSession(session: EditSession): ValidationResult;
  validatePolygonGeometry(polygon: PolygonFeature): GeometryValidationResult;
  validateStoreSyncState(polygonId: number): SyncValidationResult;
  validateVisualConsistency(polygonId: number): VisualValidationResult;
}

interface GeometryValidationResult {
  isValid: boolean;
  errors: GeometryError[];
  warnings: GeometryWarning[];
  suggestedFix?: PolygonFeature;
  canAutoFix: boolean;
}
```

## Testing Strategy

### Unit Tests

1. **Edit Session Management**

   - Test session creation, updates, commit, and cancel
   - Test concurrent session handling
   - Test session cleanup and resource disposal

2. **Store Synchronization**

   - Test bidirectional sync between MapboxDraw and Zustand
   - Test conflict resolution strategies
   - Test sync validation and error handling

3. **Visual Cleanup**
   - Test visual element registration and cleanup
   - Test cleanup scheduling and execution
   - Test memory leak prevention

### Integration Tests

1. **End-to-End Edit Workflows**

   - Test complete boundary edit sessions
   - Test edit cancellation and recovery
   - Test persistence across page reloads

2. **Error Scenarios**
   - Test network failures during commit
   - Test invalid geometry handling
   - Test concurrent edit conflicts

### Performance Tests

1. **Edit Responsiveness**

   - Test vertex drag performance
   - Test visual update latency
   - Test memory usage during extended editing

2. **Cleanup Efficiency**
   - Test cleanup execution time
   - Test resource disposal completeness
   - Test performance with many visual elements

## Implementation Approach

### Phase 1: Edit Session Management

1. Implement EditSessionManager with basic lifecycle
2. Add edit session state to Zustand store
3. Integrate with existing PolygonEditLayer
4. Add basic error handling and validation

### Phase 2: Store Synchronization

1. Implement StoreSynchronizer for bidirectional sync
2. Add sync validation and conflict detection
3. Enhance MapboxDraw event handling
4. Add sync state monitoring and debugging

### Phase 3: Visual Cleanup

1. Implement VisualCleanupManager
2. Add visual element tracking and registration
3. Implement cleanup strategies (immediate, animated, batch)
4. Add cleanup scheduling and queue management

### Phase 4: Error Handling and Recovery

1. Add comprehensive error handling for all components
2. Implement recovery strategies for common failures
3. Add error reporting and debugging tools
4. Add consistency validation and auto-repair

### Phase 5: Performance Optimization

1. Optimize edit session performance
2. Implement efficient cleanup algorithms
3. Add performance monitoring and metrics
4. Optimize memory usage and prevent leaks

## Technical Considerations

### MapboxDraw Integration

- Use MapboxDraw's event system for real-time updates
- Implement proper feature ID management for sync
- Handle MapboxDraw's internal state changes
- Ensure compatibility with MapboxDraw's validation

### Zustand Store Enhancement

- Add edit session state management
- Implement proper action sequencing for commits
- Add middleware for sync validation
- Ensure persistence layer compatibility

### MapLibre Layer Management

- Proper layer creation and disposal
- Efficient marker and visual element management
- Memory leak prevention for long-running sessions
- Performance optimization for complex polygons

### Browser Compatibility

- Handle different browser storage limitations
- Ensure consistent behavior across browsers
- Optimize for mobile and touch devices
- Handle browser tab/window focus changes

## Success Metrics

### Functional Metrics

- 100% of boundary edits persist after clicking elsewhere
- 0 visual artifacts from old boundary positions
- < 100ms response time for edit operations
- 99.9% successful edit session commits

### Performance Metrics

- < 50MB memory usage for extended editing sessions
- < 10ms cleanup time for visual elements
- 0 memory leaks after edit session completion
- < 1% CPU usage during idle editing state

### User Experience Metrics

- 0 user reports of lost boundary edits
- < 1 second recovery time from edit errors
- Clear error messages for all failure scenarios
- Consistent behavior across all interaction modes
