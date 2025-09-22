# Scroll and Pan Functionality Fix - Test Guide

## Overview

This guide provides comprehensive testing steps to validate the scroll and pan functionality fixes implemented in the LandVision /vision module.

## Issues Fixed

### 1. Z-Index Conflicts

- **Problem**: Map container had `z-index: 0` while overlay panels had `z-index: 30-40`, blocking map interactions
- **Fix**: Updated map container to `z-index: 10` and ensured proper layering

### 2. Wheel Event Handling

- **Problem**: Custom wheel event handler used `preventDefault()` and `passive: false`, interfering with MapLibre GL JS zoom
- **Fix**:
  - Changed to `passive: true` for better performance
  - Only prevent default for Ctrl/Cmd + scroll (page zoom prevention)
  - Allow natural MapLibre GL JS wheel zoom handling

### 3. Panel Drag Interference

- **Problem**: Panel drag events were being captured by the map, causing conflicts
- **Fix**:
  - Added `e.stopPropagation()` to drag start events
  - Removed conflicting cursor styles
  - Added proper `pointer-events` configuration

### 4. CSS Pointer Events

- **Problem**: No explicit pointer-events configuration for overlay elements
- **Fix**: Added comprehensive pointer-events CSS classes for:
  - Map container: `pointer-events: auto`
  - Panel overlays: `pointer-events: none`
  - Panel content: `pointer-events: auto`
  - Drag handles: `pointer-events: auto` with proper cursor styles

### 5. MapLibre GL JS Configuration

- **Problem**: Missing explicit configuration for scroll wheel zoom and touch interactions
- **Fix**: Added explicit configuration for:
  - `scrollZoom: true`
  - `touchZoomRotate: true`
  - `dragPan: true`
  - `dragRotate: true`
  - Dynamic double-click zoom management based on mode

## Test Scenarios

### Test 1: Basic Scroll Wheel Zoom

1. Navigate to `/vision`
2. Hover over the map area
3. Use mouse scroll wheel to zoom in/out
4. **Expected**: Smooth zoom in/out without page scrolling
5. **Verify**: No console errors related to wheel events

### Test 2: Map Pan Functionality

1. Click and drag on the map background (not on panels)
2. **Expected**: Map pans smoothly in all directions
3. **Verify**: No interference from overlay panels

### Test 3: Panel Drag Functionality

1. Locate the drag handle at the bottom of any panel (small horizontal bar)
2. Click and drag the panel to a new position
3. **Expected**: Panel moves smoothly without affecting map
4. **Verify**: Map doesn't pan while dragging panel

### Test 4: Drawing Mode Interactions

1. Click "Draw Polygon" button
2. Try to zoom with scroll wheel
3. Try to pan by dragging
4. **Expected**: Map should still respond to zoom/pan while in drawing mode
5. **Verify**: Double-click completes polygon without zooming

### Test 5: Edit Mode Interactions

1. Create a polygon and select "Edit Boundary"
2. Try to zoom with scroll wheel
3. Try to pan by dragging on non-polygon areas
4. **Expected**: Map should respond normally to zoom/pan
5. **Verify**: Vertex dragging works without map interference

### Test 6: Cross-Browser Compatibility

Test the following browsers:

- Chrome (latest)
- Firefox (latest)
- Safari (latest)
- Edge (latest)

For each browser, verify:

- Scroll wheel zoom works smoothly
- Map pan works with mouse drag
- Panel drag doesn't interfere with map
- No console errors

### Test 7: Touch Device Compatibility (if available)

1. Test on tablet or mobile device
2. Verify pinch-to-zoom works
3. Verify touch pan works
4. **Expected**: All touch interactions work naturally

### Test 8: Keyboard Shortcuts

1. Test keyboard shortcuts for map style switching (1-9 keys)
2. **Expected**: Map styles change without affecting scroll/pan functionality

## Console Error Monitoring

Open browser developer console and check for:

- [ ] No wheel event errors
- [ ] No pointer event conflicts
- [ ] No z-index related warnings
- [ ] No passive event listener warnings

## Performance Validation

1. Open Performance tab in browser dev tools
2. Record interactions while:
   - Scrolling to zoom
   - Panning the map
   - Dragging panels
3. **Expected**: Smooth 60fps performance, no jank or stuttering

## Regression Testing

Ensure these existing features still work:

- [ ] Polygon drawing and editing
- [ ] Map style switching
- [ ] Panel minimization/maximization
- [ ] Zoom controls (top-right buttons)
- [ ] Distance measurement tool

## Known Limitations

- Panel drag is limited to `.drag-handle` elements only
- Scroll wheel zoom may be affected by browser zoom settings
- Touch interactions depend on device capabilities

## Troubleshooting

If issues persist:

1. Check browser console for specific error messages
2. Verify CSS classes are properly applied
3. Test in incognito/private mode to rule out extensions
4. Clear browser cache and reload
5. Check for conflicting global event listeners

## Files Modified

- [`app/vision/page.tsx`](app/vision/page.tsx) - Z-index fix
- [`components/mapwidget.tsx`](components/mapwidget.tsx) - Wheel event handling, MapLibre config
- [`components/ResizablePanel.tsx`](components/ResizablePanel.tsx) - Drag event handling
- [`components/panels/LiquidGlassPanel.tsx`](components/panels/LiquidGlassPanel.tsx) - Pointer events
- [`app/globals.css`](app/globals.css) - CSS pointer-events configuration
