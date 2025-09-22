# Design Document

## Overview

This design addresses two critical map interaction issues in the LandVision Planning Terminal: scroll zoom conflicts and broken polygon reshape functionality. The solution involves implementing proper event handling for scroll events, fixing the PolygonEditLayer integration, and ensuring robust state management for different interaction modes.

## Architecture

### Event Handling Architecture

The map interaction system will use a layered event handling approach:

1. **Map Container Level**: Captures scroll events and prevents page scroll bubbling
2. **MapLibre Integration**: Handles native map interactions (pan, zoom, click)
3. **Edit Layer**: Manages polygon vertex editing with custom event handlers
4. **Mode Management**: Coordinates between different interaction states

### Component Interaction Flow

```
User Interaction → Event Capture → Mode Router → Specific Handler → State Update → Visual Feedback
```

## Components and Interfaces

### 1. Scroll Event Manager

**Purpose**: Prevent scroll conflicts between map and page

**Implementation**:

- Add `wheel` event listener to map container with `preventDefault()`
- Use `pointer-events: auto` on map container to ensure event capture
- Implement proper event cleanup on component unmount

```typescript
interface ScrollEventManager {
  attachScrollHandlers(mapContainer: HTMLElement): void;
  detachScrollHandlers(mapContainer: HTMLElement): void;
  handleWheelEvent(event: WheelEvent): void;
}
```

### 2. Enhanced PolygonEditLayer

**Purpose**: Provide visible, interactive vertex editing

**Key Features**:

- Vertex markers as draggable DOM elements or MapLibre markers
- Real-time polygon shape updates during drag operations
- Visual feedback for hover and drag states
- Integration with polygon store for state persistence

```typescript
interface EnhancedPolygonEditLayer {
  enable(): void;
  disable(): void;
  updatePolygon(
    id: number,
    polygon: GeoJSON.Feature,
    showVertices: boolean
  ): void;
  updateVertices(id: number, vertices: VertexData[]): void;
  setVertexDragHandler(
    handler: (vertexIndex: number, newPosition: Coord) => void
  ): void;
  clearVertices(): void;
}

interface VertexData {
  position: Coord;
  isSelected: boolean;
  isDraggable: boolean;
}
```

### 3. Mode State Manager

**Purpose**: Coordinate interaction modes and prevent conflicts

**States**:

- `view`: Default state, polygon selection only
- `draw`: Polygon creation mode
- `edit`: Polygon modification mode with vertex editing
- `measure`: Distance measurement mode

```typescript
interface ModeStateManager {
  currentMode: InteractionMode;
  setMode(mode: InteractionMode): void;
  canTransitionTo(mode: InteractionMode): boolean;
  cleanupCurrentMode(): void;
  initializeMode(mode: InteractionMode): void;
}

type InteractionMode = "view" | "draw" | "edit" | "measure";
```

## Data Models

### Vertex Interaction Model

```typescript
interface VertexMarker {
  id: string;
  polygonId: number;
  vertexIndex: number;
  position: Coord;
  element: HTMLElement | maplibregl.Marker;
  isDragging: boolean;
  isHovered: boolean;
}

interface EditSession {
  polygonId: number;
  originalPolygon: GeoJSON.Feature<GeoJSON.Polygon>;
  currentPolygon: GeoJSON.Feature<GeoJSON.Polygon>;
  vertices: VertexMarker[];
  isDirty: boolean;
}
```

### Event Handler Registry

```typescript
interface EventHandlerRegistry {
  scrollHandlers: Map<HTMLElement, (event: WheelEvent) => void>;
  clickHandlers: Map<string, (event: maplibregl.MapMouseEvent) => void>;
  dragHandlers: Map<string, DragHandler>;
  cleanup(): void;
}

interface DragHandler {
  onDragStart: (event: MouseEvent) => void;
  onDragMove: (event: MouseEvent) => void;
  onDragEnd: (event: MouseEvent) => void;
}
```

## Error Handling

### Scroll Event Errors

- **Passive Event Listener Issues**: Use `{ passive: false }` for wheel events to allow `preventDefault()`
- **Browser Compatibility**: Fallback to older event handling methods for unsupported browsers
- **Touch Device Handling**: Separate handling for touch scroll vs mouse wheel

### Edit Layer Errors

- **Invalid Polygon Data**: Validate polygon geometry before enabling edit mode
- **Vertex Drag Boundaries**: Prevent vertices from being dragged to invalid positions
- **Concurrent Edit Sessions**: Ensure only one polygon can be edited at a time

### Memory Management

- **Event Listener Cleanup**: Proper removal of all event listeners on component unmount
- **Marker Cleanup**: Remove MapLibre markers and DOM elements when exiting edit mode
- **Reference Cleanup**: Clear object references to prevent memory leaks

## Testing Strategy

### Unit Tests

1. **Scroll Event Handling**

   - Test wheel event prevention
   - Test event cleanup
   - Test browser compatibility

2. **Vertex Editing**

   - Test vertex marker creation
   - Test drag operations
   - Test polygon updates

3. **Mode Transitions**
   - Test mode switching
   - Test event handler isolation
   - Test state cleanup

### Integration Tests

1. **Map Interaction Flow**

   - Test complete user workflows
   - Test mode transitions with real map interactions
   - Test error recovery scenarios

2. **Cross-browser Testing**
   - Test scroll behavior across browsers
   - Test touch device interactions
   - Test performance with large polygons

### Performance Tests

1. **Event Handler Performance**
   - Test scroll event handling under high frequency
   - Test vertex drag performance with complex polygons
   - Test memory usage during extended editing sessions

## Implementation Approach

### Phase 1: Scroll Event Fix

1. Add wheel event listener to map container
2. Implement proper event prevention
3. Test across different browsers and devices
4. Add error handling and fallbacks

### Phase 2: Edit Layer Restoration

1. Fix PolygonEditLayer initialization
2. Implement visible vertex markers
3. Add drag handling for vertices
4. Integrate with polygon store updates

### Phase 3: Mode Management

1. Implement proper mode state management
2. Add event handler isolation
3. Ensure clean transitions between modes
4. Add comprehensive error handling

### Phase 4: Testing and Optimization

1. Add comprehensive test coverage
2. Performance optimization
3. Cross-browser compatibility testing
4. User experience refinements

## Technical Considerations

### MapLibre Integration

- Use MapLibre's native event system where possible
- Avoid conflicts with MapLibre's internal event handling
- Leverage MapLibre's marker system for vertex display

### React Integration

- Use proper useEffect cleanup for event listeners
- Implement useCallback for event handlers to prevent unnecessary re-renders
- Use refs for DOM element access and MapLibre instance management

### Performance Optimization

- Throttle high-frequency events (mousemove, wheel)
- Use requestAnimationFrame for smooth visual updates
- Implement efficient vertex marker management

### Browser Compatibility

- Support modern browsers with MapLibre compatibility
- Graceful degradation for older browsers
- Touch device optimization for mobile/tablet use
