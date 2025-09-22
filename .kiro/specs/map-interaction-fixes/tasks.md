# Implementation Plan

- [ ] 1. Fix scroll zoom conflict in MapWidget

  - Add wheel event listener to map container with preventDefault() to capture scroll events
  - Implement proper event cleanup in useEffect return function
  - Test scroll behavior to ensure map zooms without page scrolling
  - Add pointer-events CSS property to ensure map container captures events
  - _Requirements: 1.1, 1.2, 1.3, 1.4_

- [ ] 2. Restore polygon vertex visibility in edit mode

  - Fix PolygonEditLayer initialization and integration with MapLibre map instance
  - Implement visible vertex markers using MapLibre markers or DOM elements
  - Add proper styling for vertex markers (size, color, hover effects)
  - Ensure vertices appear when polygon enters edit mode and reshapeActive is true
  - _Requirements: 2.1, 2.2, 2.6_

- [ ] 3. Implement interactive vertex dragging functionality

  - Add mouse event handlers for vertex marker drag operations (mousedown, mousemove, mouseup)
  - Implement real-time polygon shape updates during vertex dragging
  - Update polygon coordinates in the store when vertex drag completes
  - Add visual feedback during drag operations (cursor changes, highlighting)
  - _Requirements: 2.3, 2.4, 2.5_

- [ ] 4. Fix edit mode state management and cleanup

  - Ensure edit layer properly enables/disables based on mode and reshapeActive state
  - Add proper cleanup of vertex markers when exiting edit mode
  - Fix polygon boundary visibility issues in edit mode
  - Implement proper event handler isolation between different interaction modes
  - _Requirements: 2.7, 3.2, 3.3, 4.4_

- [ ] 5. Add comprehensive event handler cleanup and optimization

  - Implement proper cleanup of all event listeners in component unmount
  - Add event handler registry to track and manage multiple event listeners
  - Optimize event handling performance with throttling for high-frequency events
  - Ensure memory leak prevention through proper reference cleanup
  - _Requirements: 3.1, 3.4, 5.4_
