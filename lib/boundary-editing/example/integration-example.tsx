/**
 * Integration Example - Complete boundary editing setup
 * 
 * This file demonstrates how to integrate the boundary editing system
 * into a MapLibre GL JS application with full functionality.
 */

import React, { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { BoundaryEditor, BoundaryEditControls, type BoundaryEditorRef } from '../BoundaryEditor';
import type { BoundaryFeature } from '../BoundaryEditController';

// Example polygon for testing
const EXAMPLE_POLYGON: BoundaryFeature = {
  type: 'Feature',
  geometry: {
    type: 'Polygon',
    coordinates: [[
      [-0.118092, 51.509865], // London center
      [-0.115092, 51.509865],
      [-0.115092, 51.506865],
      [-0.118092, 51.506865],
      [-0.118092, 51.509865]
    ]]
  },
  properties: {
    id: 'example-polygon',
    name: 'Example Boundary'
  }
};

export function BoundaryEditingExample() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const editorRef = useRef<BoundaryEditorRef>(null);
  
  const [mapLoaded, setMapLoaded] = useState(false);
  const [editingEnabled, setEditingEnabled] = useState(false);
  const [currentFeature, setCurrentFeature] = useState<BoundaryFeature | null>(null);
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [showMidpoints, setShowMidpoints] = useState(true);
  const [allowIntersections, setAllowIntersections] = useState(false);
  
  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;
    
    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          'satellite': {
            type: 'raster',
            tiles: [
              'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'
            ],
            tileSize: 256
          }
        },
        layers: [
          {
            id: 'satellite',
            type: 'raster',
            source: 'satellite'
          }
        ]
      },
      center: [-0.118092, 51.509865], // London
      zoom: 15
    });
    
    map.current.on('load', () => {
      setMapLoaded(true);
      console.log('Map loaded successfully');
    });
    
    map.current.on('error', (e) => {
      console.error('Map error:', e);
    });
    
    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, []);
  
  // Handle editing start
  const handleStartEditing = () => {
    if (!editorRef.current) return;
    
    const feature = currentFeature || EXAMPLE_POLYGON;
    setCurrentFeature(feature);
    setEditingEnabled(true);
  };
  
  // Handle editing stop
  const handleStopEditing = () => {
    if (!editorRef.current) return;
    
    editorRef.current.disable();
    setEditingEnabled(false);
  };
  
  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!editingEnabled || !editorRef.current) return;
      
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        editorRef.current.undo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
        e.preventDefault();
        editorRef.current.redo();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleStopEditing();
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [editingEnabled]);
  
  return (
    <div className="boundary-editing-example" style={{ position: 'relative', height: '100vh' }}>
      {/* Map Container */}
      <div 
        ref={mapContainer} 
        style={{ width: '100%', height: '100%' }}
      />
      
      {/* Boundary Editor Component */}
      {mapLoaded && (
        <BoundaryEditor
          ref={editorRef}
          map={map.current}
          feature={currentFeature}
          enabled={editingEnabled}
          allowSelfIntersections={allowIntersections}
          snap={snapEnabled ? { type: 'grid', tolerance: 10 } : false}
          showMidpoints={showMidpoints}
          showAreaWhileEditing={true}
          throttleMs={16}
          historyLimit={50}
          onChange={(feature) => {
            console.log('Feature changed:', feature);
            setCurrentFeature(feature);
          }}
          onInvalid={(reason, original, attempted) => {
            console.warn('Invalid geometry:', reason);
            alert(`Invalid geometry: ${reason}`);
          }}
          onEditStart={(feature) => {
            console.log('Edit started:', feature);
          }}
          onEditEnd={(feature) => {
            console.log('Edit ended:', feature);
            setEditingEnabled(false);
          }}
        />
      )}
      
      {/* Control Panel */}
      <div 
        className="control-panel"
        style={{
          position: 'absolute',
          top: '20px',
          right: '20px',
          background: 'rgba(0, 0, 0, 0.8)',
          padding: '20px',
          borderRadius: '8px',
          color: 'white',
          minWidth: '250px'
        }}
      >
        <h3 style={{ margin: '0 0 15px 0', fontSize: '16px' }}>
          Boundary Editor Controls
        </h3>
        
        {/* Main Controls */}
        <div style={{ marginBottom: '15px' }}>
          {!editingEnabled ? (
            <button 
              onClick={handleStartEditing}
              disabled={!mapLoaded}
              style={buttonStyle}
            >
              Start Editing
            </button>
          ) : (
            <button 
              onClick={handleStopEditing}
              style={buttonStyle}
            >
              Stop Editing
            </button>
          )}
        </div>
        
        {/* Undo/Redo Controls */}
        {editingEnabled && editorRef.current && (
          <BoundaryEditControls 
            editor={editorRef.current}
            className="edit-controls"
          />
        )}
        
        {/* Options */}
        <div style={{ borderTop: '1px solid #333', paddingTop: '15px', marginTop: '15px' }}>
          <h4 style={{ margin: '0 0 10px 0', fontSize: '14px' }}>Options</h4>
          
          <label style={labelStyle}>
            <input
              type="checkbox"
              checked={snapEnabled}
              onChange={(e) => setSnapEnabled(e.target.checked)}
              style={{ marginRight: '8px' }}
            />
            Enable Grid Snapping
          </label>
          
          <label style={labelStyle}>
            <input
              type="checkbox"
              checked={showMidpoints}
              onChange={(e) => setShowMidpoints(e.target.checked)}
              style={{ marginRight: '8px' }}
            />
            Show Midpoints
          </label>
          
          <label style={labelStyle}>
            <input
              type="checkbox"
              checked={allowIntersections}
              onChange={(e) => setAllowIntersections(e.target.checked)}
              style={{ marginRight: '8px' }}
            />
            Allow Self-Intersections
          </label>
        </div>
        
        {/* Instructions */}
        <div style={{ borderTop: '1px solid #333', paddingTop: '15px', marginTop: '15px' }}>
          <h4 style={{ margin: '0 0 10px 0', fontSize: '14px' }}>Instructions</h4>
          <ul style={{ fontSize: '12px', margin: 0, paddingLeft: '16px' }}>
            <li>Drag blue vertices to reshape</li>
            <li>Click cyan dots to add vertices</li>
            <li>Press Delete/Backspace to remove vertices</li>
            <li>Ctrl+Z/Ctrl+Y for undo/redo</li>
            <li>Hold Alt to disable snapping temporarily</li>
            <li>Escape to finish editing</li>
          </ul>
        </div>
      </div>
      
      {/* Status Display */}
      {currentFeature && (
        <div
          className="status-display"
          style={{
            position: 'absolute',
            bottom: '20px',
            left: '20px',
            background: 'rgba(0, 0, 0, 0.8)',
            padding: '15px',
            borderRadius: '8px',
            color: 'white',
            fontSize: '12px'
          }}
        >
          <div><strong>Feature ID:</strong> {currentFeature.properties?.id}</div>
          <div><strong>Geometry:</strong> {currentFeature.geometry.type}</div>
          <div><strong>Vertices:</strong> {getVertexCount(currentFeature)}</div>
          <div><strong>Editing:</strong> {editingEnabled ? 'Active' : 'Inactive'}</div>
        </div>
      )}
    </div>
  );
}

// Helper function to count vertices
function getVertexCount(feature: BoundaryFeature): number {
  if (feature.geometry.type === 'Polygon') {
    return feature.geometry.coordinates[0]?.length - 1 || 0; // -1 for closing point
  } else if (feature.geometry.type === 'MultiPolygon') {
    return feature.geometry.coordinates.reduce((total, polygon) => {
      return total + (polygon[0]?.length - 1 || 0);
    }, 0);
  }
  return 0;
}

// Styles
const buttonStyle: React.CSSProperties = {
  background: '#00D4FF',
  border: 'none',
  color: 'white',
  padding: '8px 16px',
  borderRadius: '4px',
  cursor: 'pointer',
  fontSize: '14px',
  marginRight: '8px',
  marginBottom: '8px'
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: '12px',
  marginBottom: '8px',
  cursor: 'pointer'
};

export default BoundaryEditingExample;
