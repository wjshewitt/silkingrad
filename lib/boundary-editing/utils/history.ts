/**
 * History Manager for Boundary Editing
 * 
 * Provides undo/redo functionality with configurable stack size limits.
 * Manages state history efficiently to prevent memory bloat while supporting
 * complex editing workflows.
 * 
 * Features:
 * - Configurable maximum history size
 * - Efficient state management with shallow comparison
 * - Branch handling when new edits are made after undos
 * - Memory-conscious with automatic cleanup
 */

export interface HistoryState<T> {
  state: T;
  timestamp: number;
  description?: string;
}

/**
 * Generic history manager for any serializable state
 */
export class HistoryManager<T> {
  private history: HistoryState<T>[] = [];
  private currentIndex = -1;
  private maxSize: number;
  
  constructor(maxSize = 50) {
    this.maxSize = Math.max(1, maxSize);
  }
  
  /**
   * Push a new state to the history stack
   * Clears any redo states if we're not at the end of the stack
   */
  public pushState(state: T, description?: string): void {
    // Remove any states after current position (when making new changes after undo)
    if (this.currentIndex < this.history.length - 1) {
      this.history.splice(this.currentIndex + 1);
    }
    
    // Don't add if state is the same as current state
    if (this.currentIndex >= 0 && this.isStateEqual(state, this.getCurrentState()!)) {
      return;
    }
    
    // Create new history entry
    const historyEntry: HistoryState<T> = {
      state: this.deepClone(state),
      timestamp: Date.now(),
      description
    };
    
    this.history.push(historyEntry);
    this.currentIndex = this.history.length - 1;
    
    // Trim history if it exceeds max size
    if (this.history.length > this.maxSize) {
      const excess = this.history.length - this.maxSize;
      this.history.splice(0, excess);
      this.currentIndex -= excess;
    }
  }
  
  /**
   * Undo to the previous state
   * Returns the previous state or null if at the beginning
   */
  public undo(): T | null {
    if (!this.canUndo()) {
      return null;
    }
    
    this.currentIndex--;
    return this.deepClone(this.history[this.currentIndex].state);
  }
  
  /**
   * Redo to the next state
   * Returns the next state or null if at the end
   */
  public redo(): T | null {
    if (!this.canRedo()) {
      return null;
    }
    
    this.currentIndex++;
    return this.deepClone(this.history[this.currentIndex].state);
  }
  
  /**
   * Check if undo is possible
   */
  public canUndo(): boolean {
    return this.currentIndex > 0;
  }
  
  /**
   * Check if redo is possible
   */
  public canRedo(): boolean {
    return this.currentIndex < this.history.length - 1;
  }
  
  /**
   * Get the current state without changing the history position
   */
  public getCurrentState(): T | null {
    if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
      return this.deepClone(this.history[this.currentIndex].state);
    }
    return null;
  }
  
  /**
   * Get the current history entry with metadata
   */
  public getCurrentEntry(): HistoryState<T> | null {
    if (this.currentIndex >= 0 && this.currentIndex < this.history.length) {
      return {
        ...this.history[this.currentIndex],
        state: this.deepClone(this.history[this.currentIndex].state)
      };
    }
    return null;
  }
  
  /**
   * Get history statistics
   */
  public getStats(): {
    totalStates: number;
    currentIndex: number;
    canUndo: boolean;
    canRedo: boolean;
    memoryUsage: number; // Approximate memory usage in characters
  } {
    const memoryUsage = this.history.reduce((total, entry) => {
      return total + JSON.stringify(entry.state).length;
    }, 0);
    
    return {
      totalStates: this.history.length,
      currentIndex: this.currentIndex,
      canUndo: this.canUndo(),
      canRedo: this.canRedo(),
      memoryUsage
    };
  }
  
  /**
   * Get a summary of all history entries (for debugging)
   */
  public getHistorySummary(): Array<{
    index: number;
    timestamp: number;
    description?: string;
    isCurrent: boolean;
  }> {
    return this.history.map((entry, index) => ({
      index,
      timestamp: entry.timestamp,
      description: entry.description,
      isCurrent: index === this.currentIndex
    }));
  }
  
  /**
   * Clear all history
   */
  public clear(): void {
    this.history = [];
    this.currentIndex = -1;
  }
  
  /**
   * Set maximum history size and trim if necessary
   */
  public setMaxSize(newMaxSize: number): void {
    this.maxSize = Math.max(1, newMaxSize);
    
    // Trim history if it now exceeds the new max size
    if (this.history.length > this.maxSize) {
      const excess = this.history.length - this.maxSize;
      this.history.splice(0, excess);
      this.currentIndex = Math.max(0, this.currentIndex - excess);
    }
  }
  
  /**
   * Get current maximum size
   */
  public getMaxSize(): number {
    return this.maxSize;
  }
  
  /**
   * Jump to a specific state in history by index
   */
  public jumpToState(index: number): T | null {
    if (index < 0 || index >= this.history.length) {
      return null;
    }
    
    this.currentIndex = index;
    return this.deepClone(this.history[this.currentIndex].state);
  }
  
  /**
   * Get states around the current position for UI display
   */
  public getContextStates(contextSize = 2): {
    before: HistoryState<T>[];
    current: HistoryState<T> | null;
    after: HistoryState<T>[];
  } {
    const before = [];
    const after = [];
    
    // Get states before current
    for (let i = Math.max(0, this.currentIndex - contextSize); i < this.currentIndex; i++) {
      before.push({
        ...this.history[i],
        state: this.deepClone(this.history[i].state)
      });
    }
    
    // Get current state
    const current = this.getCurrentEntry();
    
    // Get states after current
    for (let i = this.currentIndex + 1; i < Math.min(this.history.length, this.currentIndex + 1 + contextSize); i++) {
      after.push({
        ...this.history[i],
        state: this.deepClone(this.history[i].state)
      });
    }
    
    return { before, current, after };
  }
  
  // Private helper methods
  
  /**
   * Deep clone an object (simple JSON-based approach)
   * For more complex objects, this could be replaced with a more sophisticated cloning library
   */
  private deepClone(obj: T): T {
    try {
      return JSON.parse(JSON.stringify(obj));
    } catch (error) {
      console.warn('Failed to clone state object:', error);
      return obj; // Fallback to shallow reference
    }
  }
  
  /**
   * Compare two states for equality
   * Uses JSON stringification for deep comparison
   */
  private isStateEqual(state1: T, state2: T): boolean {
    try {
      return JSON.stringify(state1) === JSON.stringify(state2);
    } catch (error) {
      // Fallback to reference equality
      return state1 === state2;
    }
  }
}

/**
 * Specialized history manager for GeoJSON features
 * Provides GeoJSON-specific optimizations and validation
 */
export class GeometryHistoryManager extends HistoryManager<any> {
  constructor(maxSize = 50) {
    super(maxSize);
  }
  
  /**
   * Push a GeoJSON feature with automatic description generation
   */
  public pushGeometry(feature: any, operation?: string): void {
    let description = operation;
    
    // Auto-generate description based on geometry
    if (!description) {
      const geomType = feature?.geometry?.type;
      const coordCount = this.getCoordinateCount(feature);
      description = `${geomType} (${coordCount} vertices)`;
    }
    
    this.pushState(feature, description);
  }
  
  /**
   * Get coordinate count for description generation
   */
  private getCoordinateCount(feature: any): number {
    try {
      if (!feature?.geometry?.coordinates) return 0;
      
      if (feature.geometry.type === 'Polygon') {
        return feature.geometry.coordinates[0]?.length || 0;
      } else if (feature.geometry.type === 'MultiPolygon') {
        return feature.geometry.coordinates.reduce((total: number, polygon: any) => {
          return total + (polygon[0]?.length || 0);
        }, 0);
      }
      
      return 0;
    } catch {
      return 0;
    }
  }
  
  /**
   * Validate that a state is a valid GeoJSON feature
   */
  public validateGeometry(feature: any): boolean {
    return (
      feature &&
      feature.type === 'Feature' &&
      feature.geometry &&
      ['Polygon', 'MultiPolygon'].includes(feature.geometry.type) &&
      Array.isArray(feature.geometry.coordinates)
    );
  }
}
