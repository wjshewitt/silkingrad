/**
 * BoundaryEditor - React Component Wrapper for Boundary Editing
 * 
 * Provides a React-friendly interface to the BoundaryEditController.
 * Handles component lifecycle, prop updates, and provides a clean API
 * for integrating advanced boundary editing into React applications.
 */

import React, { useEffect, useRef, useImperativeHandle, forwardRef } from 'react';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { 
  BoundaryEditController, 
  type BoundaryEditOptions, 
  type BoundaryEditCallbacks,
  type BoundaryFeature 
} from './BoundaryEditController';

export interface BoundaryEditorProps extends BoundaryEditOptions, BoundaryEditCallbacks {
  /** MapLibre GL JS map instance */
  map: MapLibreMap | null;
  
  /** Feature to edit (when provided, editing starts automatically) */
  feature?: BoundaryFeature | null;
  
  /** Whether editing is enabled */
  enabled?: boolean;
  
  /** Additional CSS class for styling */
  className?: string;
  
  /** Children to render (typically UI controls) */
  children?: React.ReactNode;
}

export interface BoundaryEditorRef {
  /** Enable editing for a specific feature */
  enable: (feature: BoundaryFeature, options?: Partial<BoundaryEditOptions>) => void;
  
  /** Disable editing */
  disable: () => void;
  
  /** Undo last operation */
  undo: () => boolean;
  
  /** Redo last undone operation */
  redo: () => boolean;
  
  /** Check if undo is possible */
  canUndo: () => boolean;
  
  /** Check if redo is possible */
  canRedo: () => boolean;
  
  /** Get current feature being edited */
  getCurrentFeature: () => BoundaryFeature | null;
  
  /** Check if editing is currently enabled */
  isEnabled: () => boolean;
  
  /** Update options */
  setOptions: (options: Partial<BoundaryEditOptions>) => void;
  
  /** Get the underlying controller instance */
  getController: () => BoundaryEditController | null;
}

/**
 * React component wrapper for the boundary editing system
 */
export const BoundaryEditor = forwardRef<BoundaryEditorRef, BoundaryEditorProps>(({
  map,
  feature,
  enabled = false,
  className = '',
  children,
  // Options
  allowSelfIntersections,
  snap,
  throttleMs,
  historyLimit,
  showMidpoints,
  showAreaWhileEditing,
  // Callbacks
  onChange,
  onInvalid,
  onEditStart,
  onEditEnd,
  ...rest
}, ref) => {
  const controllerRef = useRef<BoundaryEditController | null>(null);
  const previousFeatureRef = useRef<BoundaryFeature | null>(null);
  const previousEnabledRef = useRef<boolean>(enabled);
  
  // Initialize controller when map is available
  useEffect(() => {
    if (!map) {
      // Clean up controller if map becomes unavailable
      if (controllerRef.current) {
        controllerRef.current.destroy();
        controllerRef.current = null;
      }
      return;
    }
    
    if (controllerRef.current) {
      return; // Controller already initialized
    }
    
    // Extract options and callbacks
    const options: BoundaryEditOptions = {
      allowSelfIntersections,
      snap,
      throttleMs,
      historyLimit,
      showMidpoints,
      showAreaWhileEditing
    };
    
    const callbacks: BoundaryEditCallbacks = {
      onChange,
      onInvalid,
      onEditStart,
      onEditEnd
    };
    
    try {
      controllerRef.current = new BoundaryEditController(map, options, callbacks);
    } catch (error) {
      console.error('Failed to initialize BoundaryEditController:', error);
    }
    
    return () => {
      if (controllerRef.current) {
        controllerRef.current.destroy();
        controllerRef.current = null;
      }
    };
  }, [map]);
  
  // Handle feature and enabled prop changes
  useEffect(() => {
    if (!controllerRef.current) return;
    
    const controller = controllerRef.current;
    const featureChanged = feature !== previousFeatureRef.current;
    const enabledChanged = enabled !== previousEnabledRef.current;
    
    // Update refs
    previousFeatureRef.current = feature ?? null;
    previousEnabledRef.current = enabled;
    
    if (enabled && feature) {
      // Enable editing
      if (featureChanged || (enabledChanged && !controller.isEditingEnabled())) {
        try {
          controller.enable(feature);
        } catch (error) {
          console.error('Failed to enable boundary editing:', error);
        }
      }
    } else if (!enabled && controller.isEditingEnabled()) {
      // Disable editing
      controller.disable();
    }
  }, [feature, enabled]);
  
  // Handle option updates
  useEffect(() => {
    if (!controllerRef.current) return;
    
    const options: Partial<BoundaryEditOptions> = {
      allowSelfIntersections,
      snap,
      throttleMs,
      historyLimit,
      showMidpoints,
      showAreaWhileEditing
    };
    
    // Filter out undefined values
    const definedOptions = Object.entries(options).reduce((acc, [key, value]) => {
      if (value !== undefined) {
        (acc as any)[key] = value;
      }
      return acc;
    }, {} as Partial<BoundaryEditOptions>);
    
    if (Object.keys(definedOptions).length > 0) {
      controllerRef.current.setOptions(definedOptions);
    }
  }, [allowSelfIntersections, snap, throttleMs, historyLimit, showMidpoints, showAreaWhileEditing]);
  
  // Handle callback updates
  useEffect(() => {
    if (!controllerRef.current) return;
    
    // Note: Callback updates would require extending the controller
    // to support runtime callback updates. For now, callbacks are set at initialization.
    // This could be enhanced in future versions.
  }, [onChange, onInvalid, onEditStart, onEditEnd]);
  
  // Expose imperative API via ref
  useImperativeHandle(ref, () => ({
    enable: (feature: BoundaryFeature, options?: Partial<BoundaryEditOptions>) => {
      if (controllerRef.current) {
        controllerRef.current.enable(feature, options);
      }
    },
    
    disable: () => {
      if (controllerRef.current) {
        controllerRef.current.disable();
      }
    },
    
    undo: () => {
      return controllerRef.current ? controllerRef.current.undo() : false;
    },
    
    redo: () => {
      return controllerRef.current ? controllerRef.current.redo() : false;
    },
    
    canUndo: () => {
      return controllerRef.current ? controllerRef.current.canUndo() : false;
    },
    
    canRedo: () => {
      return controllerRef.current ? controllerRef.current.canRedo() : false;
    },
    
    getCurrentFeature: () => {
      return controllerRef.current ? controllerRef.current.getCurrentFeature() : null;
    },
    
    isEnabled: () => {
      return controllerRef.current ? controllerRef.current.isEditingEnabled() : false;
    },
    
    setOptions: (options: Partial<BoundaryEditOptions>) => {
      if (controllerRef.current) {
        controllerRef.current.setOptions(options);
      }
    },
    
    getController: () => {
      return controllerRef.current;
    }
  }), []);
  
  // Render children (typically UI controls)
  return (
    <div className={`boundary-editor ${className}`} {...rest}>
      {children}
    </div>
  );
});

BoundaryEditor.displayName = 'BoundaryEditor';

/**
 * Hook for using boundary editing in functional components
 */
export function useBoundaryEditor(
  map: MapLibreMap | null,
  options?: BoundaryEditOptions,
  callbacks?: BoundaryEditCallbacks
) {
  const controllerRef = useRef<BoundaryEditController | null>(null);
  
  useEffect(() => {
    if (!map) {
      if (controllerRef.current) {
        controllerRef.current.destroy();
        controllerRef.current = null;
      }
      return;
    }
    
    if (controllerRef.current) return;
    
    try {
      controllerRef.current = new BoundaryEditController(map, options, callbacks);
    } catch (error) {
      console.error('Failed to initialize BoundaryEditController:', error);
    }
    
    return () => {
      if (controllerRef.current) {
        controllerRef.current.destroy();
        controllerRef.current = null;
      }
    };
  }, [map]);
  
  return {
    controller: controllerRef.current,
    enable: (feature: BoundaryFeature, opts?: Partial<BoundaryEditOptions>) => {
      controllerRef.current?.enable(feature, opts);
    },
    disable: () => {
      controllerRef.current?.disable();
    },
    undo: () => controllerRef.current?.undo() || false,
    redo: () => controllerRef.current?.redo() || false,
    canUndo: () => controllerRef.current?.canUndo() || false,
    canRedo: () => controllerRef.current?.canRedo() || false,
    getCurrentFeature: () => controllerRef.current?.getCurrentFeature() || null,
    isEnabled: () => controllerRef.current?.isEditingEnabled() || false,
    setOptions: (opts: Partial<BoundaryEditOptions>) => {
      controllerRef.current?.setOptions(opts);
    }
  };
}

/**
 * Simple boundary editing controls component
 */
export interface BoundaryEditControlsProps {
  editor: BoundaryEditorRef | null;
  className?: string;
}

export function BoundaryEditControls({ editor, className = '' }: BoundaryEditControlsProps) {
  if (!editor) return null;
  
  return (
    <div className={`boundary-edit-controls ${className}`}>
      <button
        onClick={() => editor.undo()}
        disabled={!editor.canUndo()}
        className="boundary-btn boundary-btn-undo"
        title="Undo (Ctrl+Z)"
      >
        ↶ Undo
      </button>
      
      <button
        onClick={() => editor.redo()}
        disabled={!editor.canRedo()}
        className="boundary-btn boundary-btn-redo"
        title="Redo (Ctrl+Shift+Z)"
      >
        ↷ Redo
      </button>
      
      <button
        onClick={() => editor.disable()}
        disabled={!editor.isEnabled()}
        className="boundary-btn boundary-btn-finish"
        title="Finish Editing (Escape)"
      >
        ✓ Finish
      </button>
    </div>
  );
}
