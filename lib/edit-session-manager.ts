"use client";

import { polygon as turfPolygon } from "@turf/helpers";
import { area } from "@turf/area";
import { length } from "@turf/length";
import { lineString } from "@turf/helpers";

export type Coord = [number, number];
export type PolygonFeature = GeoJSON.Feature<GeoJSON.Polygon>;

export interface VertexChange {
  vertexIndex: number;
  originalPosition: Coord;
  currentPosition: Coord;
  timestamp: number;
}

export interface VisualElement {
  id: string;
  type: "vertex-marker" | "edge-line" | "polygon-fill" | "temp-boundary";
  mapElement: any; // MapLibre layer or marker reference
  cleanup: () => void;
}

export interface EditSession {
  id: string;
  polygonId: number;
  originalPolygon: PolygonFeature;
  currentPolygon: PolygonFeature;
  temporaryChanges: VertexChange[];
  visualElements: VisualElement[];
  state: "active" | "committing" | "cancelling" | "completed" | "cancelled";
  startTime: number;
  lastUpdateTime: number;
  commitAttempts: number;
  lastError?: Error;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationWarning[];
  suggestedFix?: PolygonFeature;
  canAutoFix: boolean;
}

export interface ValidationError {
  type:
    | "min-area"
    | "max-area"
    | "min-vertices"
    | "max-vertices"
    | "self-intersection"
    | "invalid-geometry";
  message: string;
  severity: "error" | "warning";
}

export interface ValidationWarning {
  type: "near-minimum" | "complex-geometry" | "performance";
  message: string;
}

export interface CommitResult {
  success: boolean;
  sessionId: string;
  error?: Error;
  retryCount: number;
  validationResult?: ValidationResult;
}

export interface EditSessionManagerConfig {
  maxRetries: number;
  retryDelayMs: number;
  validationEnabled: boolean;
  autoCleanup: boolean;
  commitTimeoutMs: number;
}

/**
 * EditSessionManager handles the complete lifecycle of boundary editing sessions
 * with proper commit logic, validation, and error handling with retry mechanisms.
 */
export class EditSessionManager {
  private config: EditSessionManagerConfig;
  private activeSessions = new Map<string, EditSession>();
  private commitQueue = new Set<string>();
  private retryTimeouts = new Map<string, NodeJS.Timeout>();

  constructor(config: Partial<EditSessionManagerConfig> = {}) {
    this.config = {
      maxRetries: 3,
      retryDelayMs: 1000,
      validationEnabled: true,
      autoCleanup: true,
      commitTimeoutMs: 5000,
      ...config,
    };
  }

  /**
   * Creates a new edit session for the specified polygon
   */
  createSession(
    polygonId: number,
    originalPolygon: PolygonFeature
  ): EditSession {
    const sessionId = `edit-session-${polygonId}-${Date.now()}-${Math.random()
      .toString(36)
      .substr(2, 9)}`;
    const now = Date.now();

    const session: EditSession = {
      id: sessionId,
      polygonId,
      originalPolygon: this.deepClone(originalPolygon),
      currentPolygon: this.deepClone(originalPolygon),
      temporaryChanges: [],
      visualElements: [],
      state: "active",
      startTime: now,
      lastUpdateTime: now,
      commitAttempts: 0,
    };

    this.activeSessions.set(sessionId, session);
    return session;
  }

  /**
   * Updates an active edit session with new vertex changes
   */
  updateSession(sessionId: string, changes: VertexChange[]): boolean {
    const session = this.activeSessions.get(sessionId);
    if (!session || session.state !== "active") {
      console.warn(`Edit session ${sessionId} not found or not active`);
      return false;
    }

    const now = Date.now();
    const updatedSession: EditSession = {
      ...session,
      temporaryChanges: [...changes],
      lastUpdateTime: now,
    };

    // Apply changes to the current working polygon
    const workingPolygon = this.deepClone(session.originalPolygon);
    const coords = [...workingPolygon.geometry.coordinates[0]];

    changes.forEach((change) => {
      if (change.vertexIndex < coords.length - 1) {
        // Don't modify closing vertex directly
        coords[change.vertexIndex] = change.currentPosition;
      }
    });

    // Ensure polygon remains closed
    coords[coords.length - 1] = coords[0];
    workingPolygon.geometry.coordinates[0] = coords;
    updatedSession.currentPolygon = workingPolygon;

    this.activeSessions.set(sessionId, updatedSession);
    return true;
  }

  /**
   * Validates the geometry of a polygon before commit
   */
  validateGeometry(polygon: PolygonFeature): ValidationResult {
    const errors: ValidationError[] = [];
    const warnings: ValidationWarning[] = [];
    let canAutoFix = false;
    let suggestedFix: PolygonFeature | undefined;

    try {
      const coords = polygon.geometry.coordinates[0];

      // Check minimum vertices (must have at least 3 + closing vertex)
      if (coords.length < 4) {
        errors.push({
          type: "min-vertices",
          message: "Polygon must have at least 3 vertices",
          severity: "error",
        });
      }

      // Check maximum vertices for performance
      if (coords.length > 1000) {
        warnings.push({
          type: "complex-geometry",
          message: "Polygon has many vertices - may impact performance",
        });
      }

      // Check if polygon is properly closed
      const firstCoord = coords[0];
      const lastCoord = coords[coords.length - 1];
      if (firstCoord[0] !== lastCoord[0] || firstCoord[1] !== lastCoord[1]) {
        errors.push({
          type: "invalid-geometry",
          message: "Polygon is not properly closed",
          severity: "error",
        });

        // Auto-fix: close the polygon
        canAutoFix = true;
        const fixedCoords = [...coords];
        fixedCoords[fixedCoords.length - 1] = firstCoord;
        suggestedFix = {
          ...polygon,
          geometry: {
            ...polygon.geometry,
            coordinates: [fixedCoords],
          },
        };
      }

      // Check area constraints
      if (coords.length >= 4) {
        try {
          const poly = turfPolygon([coords]);
          const areaMeters = area(poly);

          if (areaMeters < 1) {
            // Less than 1 square meter
            errors.push({
              type: "min-area",
              message: "Polygon area is too small (minimum 1 m²)",
              severity: "error",
            });
          } else if (areaMeters < 100) {
            // Less than 100 square meters
            warnings.push({
              type: "near-minimum",
              message: "Polygon area is very small",
            });
          }

          // Check for very large areas that might indicate coordinate errors
          if (areaMeters > 1000000000) {
            // 1 billion square meters
            warnings.push({
              type: "complex-geometry",
              message: "Polygon area is extremely large - check coordinates",
            });
          }
        } catch (areaError) {
          errors.push({
            type: "invalid-geometry",
            message: "Cannot calculate polygon area - invalid geometry",
            severity: "error",
          });
        }
      }

      // Check for self-intersection (basic check)
      if (this.hasSelfIntersection(coords as unknown as Coord[])) {
        errors.push({
          type: "self-intersection",
          message: "Polygon has self-intersecting edges",
          severity: "error",
        });
      }

      // Check for duplicate consecutive vertices
      const duplicateVertices = this.findDuplicateVertices(coords as unknown as Coord[]);
      if (duplicateVertices.length > 0) {
        warnings.push({
          type: "complex-geometry",
          message: `Found ${duplicateVertices.length} duplicate consecutive vertices`,
        });

        // Auto-fix: remove duplicates
        if (!canAutoFix) {
          canAutoFix = true;
          const cleanedCoords = this.removeDuplicateVertices(coords as unknown as Coord[]);
          suggestedFix = {
            ...polygon,
            geometry: {
              ...polygon.geometry,
              coordinates: [cleanedCoords],
            },
          };
        }
      }
    } catch (validationError) {
      errors.push({
        type: "invalid-geometry",
        message: `Validation error: ${
          validationError instanceof Error
            ? validationError.message
            : "Unknown error"
        }`,
        severity: "error",
      });
    }

    return {
      isValid: errors.length === 0,
      errors,
      warnings,
      suggestedFix,
      canAutoFix,
    };
  }

  /**
   * Commits an edit session with validation and retry logic
   */
  async commitSession(
    sessionId: string,
    persistFunction: (
      polygonId: number,
      polygon: PolygonFeature
    ) => Promise<void>
  ): Promise<CommitResult> {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      return {
        success: false,
        sessionId,
        error: new Error(`Edit session ${sessionId} not found`),
        retryCount: 0,
      };
    }

    if (session.state !== "active") {
      return {
        success: false,
        sessionId,
        error: new Error(`Edit session ${sessionId} is not in active state`),
        retryCount: session.commitAttempts,
      };
    }

    // Prevent concurrent commits
    if (this.commitQueue.has(sessionId)) {
      return {
        success: false,
        sessionId,
        error: new Error(`Commit already in progress for session ${sessionId}`),
        retryCount: session.commitAttempts,
      };
    }

    this.commitQueue.add(sessionId);

    try {
      // Set session to committing state
      const committingSession = {
        ...session,
        state: "committing" as const,
        commitAttempts: session.commitAttempts + 1,
      };
      this.activeSessions.set(sessionId, committingSession);

      // Validate geometry if enabled
      let validationResult: ValidationResult | undefined;
      if (this.config.validationEnabled) {
        validationResult = this.validateGeometry(session.currentPolygon);

        if (!validationResult.isValid) {
          // Try auto-fix if available
          if (validationResult.canAutoFix && validationResult.suggestedFix) {
            console.log(`Auto-fixing geometry issues for session ${sessionId}`);
            committingSession.currentPolygon = validationResult.suggestedFix;

            // Re-validate the fixed geometry
            validationResult = this.validateGeometry(
              validationResult.suggestedFix
            );
            if (!validationResult.isValid) {
              throw new Error(
                `Geometry validation failed: ${validationResult.errors
                  .map((e) => e.message)
                  .join(", ")}`
              );
            }
          } else {
            throw new Error(
              `Geometry validation failed: ${validationResult.errors
                .map((e) => e.message)
                .join(", ")}`
            );
          }
        }
      }

      // Attempt to persist the changes with timeout
      const commitPromise = persistFunction(
        session.polygonId,
        committingSession.currentPolygon
      );

      const timeoutPromise = new Promise<never>((_, reject) => {
        setTimeout(() => {
          reject(
            new Error(`Commit timeout after ${this.config.commitTimeoutMs}ms`)
          );
        }, this.config.commitTimeoutMs);
      });

      await Promise.race([commitPromise, timeoutPromise]);

      // Success - mark session as completed
      const completedSession = {
        ...committingSession,
        state: "completed" as const,
      };
      this.activeSessions.set(sessionId, completedSession);

      // Schedule cleanup if auto-cleanup is enabled
      if (this.config.autoCleanup) {
        setTimeout(() => this.cleanupSession(sessionId), 1000);
      }

      return {
        success: true,
        sessionId,
        retryCount: committingSession.commitAttempts,
        validationResult,
      };
    } catch (error) {
      const commitError =
        error instanceof Error ? error : new Error(String(error));

      // Update session with error
      const errorSession = {
        ...session,
        state: "active" as const,
        lastError: commitError,
        commitAttempts: session.commitAttempts + 1,
      };
      this.activeSessions.set(sessionId, errorSession);

      // Attempt retry if we haven't exceeded max retries
      if (errorSession.commitAttempts < this.config.maxRetries) {
        console.log(
          `Commit failed for session ${sessionId}, scheduling retry ${errorSession.commitAttempts}/${this.config.maxRetries}`
        );

        // Schedule retry with exponential backoff
        const retryDelay =
          this.config.retryDelayMs *
          Math.pow(2, errorSession.commitAttempts - 1);
        const retryTimeout = setTimeout(() => {
          this.retryTimeouts.delete(sessionId);
          this.commitSession(sessionId, persistFunction);
        }, retryDelay);

        this.retryTimeouts.set(sessionId, retryTimeout);
      }

      return {
        success: false,
        sessionId,
        error: commitError,
        retryCount: errorSession.commitAttempts,
      };
    } finally {
      this.commitQueue.delete(sessionId);
    }
  }

  /**
   * Cancels an edit session and cleans up resources
   */
  cancelSession(sessionId: string): boolean {
    const session = this.activeSessions.get(sessionId);
    if (!session) {
      console.warn(`Edit session ${sessionId} not found`);
      return false;
    }

    // Cancel any pending retry
    const retryTimeout = this.retryTimeouts.get(sessionId);
    if (retryTimeout) {
      clearTimeout(retryTimeout);
      this.retryTimeouts.delete(sessionId);
    }

    // Clean up visual elements
    session.visualElements.forEach((element) => {
      try {
        element.cleanup();
      } catch (error) {
        console.warn("Error cleaning up visual element:", error);
      }
    });

    // Mark session as cancelled
    const cancelledSession = {
      ...session,
      state: "cancelled" as const,
    };
    this.activeSessions.set(sessionId, cancelledSession);

    // Schedule cleanup
    if (this.config.autoCleanup) {
      setTimeout(() => this.cleanupSession(sessionId), 100);
    }

    return true;
  }

  /**
   * Gets the current active session, if any
   */
  getActiveSession(): EditSession | null {
    let found: EditSession | null = null;
    this.activeSessions.forEach((session) => {
      if (!found && session.state === "active") {
        found = session;
      }
    });
    return found;
  }

  /**
   * Gets a specific session by ID
   */
  getSession(sessionId: string): EditSession | null {
    return this.activeSessions.get(sessionId) || null;
  }

  /**
   * Gets all active sessions
   */
  getActiveSessions(): EditSession[] {
    return Array.from(this.activeSessions.values()).filter(
      (session) => session.state === "active"
    );
  }

  /**
   * Cleans up a completed or cancelled session
   */
  cleanupSession(sessionId: string): void {
    const session = this.activeSessions.get(sessionId);
    if (!session) return;

    // Cancel any pending retry
    const retryTimeout = this.retryTimeouts.get(sessionId);
    if (retryTimeout) {
      clearTimeout(retryTimeout);
      this.retryTimeouts.delete(sessionId);
    }

    // Clean up visual elements
    session.visualElements.forEach((element) => {
      try {
        element.cleanup();
      } catch (error) {
        console.warn("Error cleaning up visual element:", error);
      }
    });

    // Remove from active sessions
    this.activeSessions.delete(sessionId);
  }

  /**
   * Cleans up all sessions (useful for component unmounting)
   */
  cleanupAllSessions(): void {
    const sessionIds = Array.from(this.activeSessions.keys());
    sessionIds.forEach((sessionId) => this.cleanupSession(sessionId));
  }

  /**
   * Gets session statistics for monitoring
   */
  getSessionStats() {
    const sessions = Array.from(this.activeSessions.values());
    return {
      total: sessions.length,
      active: sessions.filter((s) => s.state === "active").length,
      committing: sessions.filter((s) => s.state === "committing").length,
      completed: sessions.filter((s) => s.state === "completed").length,
      cancelled: sessions.filter((s) => s.state === "cancelled").length,
      pendingRetries: this.retryTimeouts.size,
    };
  }

  // Private helper methods

  private deepClone<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
  }

  private hasSelfIntersection(coords: Coord[]): boolean {
    // Basic self-intersection check using line segment intersection
    // This is a simplified check - a full implementation would use more sophisticated algorithms
    for (let i = 0; i < coords.length - 1; i++) {
      for (let j = i + 2; j < coords.length - 1; j++) {
        // Don't check adjacent segments or segments that share a vertex
        if (j === i + 1 || (i === 0 && j === coords.length - 2)) continue;

        if (
          this.lineSegmentsIntersect(
            coords[i],
            coords[i + 1],
            coords[j],
            coords[j + 1]
          )
        ) {
          return true;
        }
      }
    }
    return false;
  }

  private lineSegmentsIntersect(
    p1: Coord,
    p2: Coord,
    p3: Coord,
    p4: Coord
  ): boolean {
    // Check if line segments (p1,p2) and (p3,p4) intersect
    const d1 = this.direction(p3, p4, p1);
    const d2 = this.direction(p3, p4, p2);
    const d3 = this.direction(p1, p2, p3);
    const d4 = this.direction(p1, p2, p4);

    if (
      ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) &&
      ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))
    ) {
      return true;
    }

    // Check for collinear points
    if (d1 === 0 && this.onSegment(p3, p1, p4)) return true;
    if (d2 === 0 && this.onSegment(p3, p2, p4)) return true;
    if (d3 === 0 && this.onSegment(p1, p3, p2)) return true;
    if (d4 === 0 && this.onSegment(p1, p4, p2)) return true;

    return false;
  }

  private direction(pi: Coord, pj: Coord, pk: Coord): number {
    return (
      (pk[0] - pi[0]) * (pj[1] - pi[1]) - (pj[0] - pi[0]) * (pk[1] - pi[1])
    );
  }

  private onSegment(pi: Coord, pj: Coord, pk: Coord): boolean {
    return (
      Math.min(pi[0], pk[0]) <= pj[0] &&
      pj[0] <= Math.max(pi[0], pk[0]) &&
      Math.min(pi[1], pk[1]) <= pj[1] &&
      pj[1] <= Math.max(pi[1], pk[1])
    );
  }

  private findDuplicateVertices(coords: Coord[]): number[] {
    const duplicates: number[] = [];
    for (let i = 0; i < coords.length - 1; i++) {
      const current = coords[i];
      const next = coords[i + 1];
      if (current[0] === next[0] && current[1] === next[1]) {
        duplicates.push(i + 1);
      }
    }
    return duplicates;
  }

  private removeDuplicateVertices(coords: Coord[]): Coord[] {
    const cleaned: Coord[] = [coords[0]]; // Always keep first vertex

    for (let i = 1; i < coords.length; i++) {
      const current = coords[i];
      const previous = cleaned[cleaned.length - 1];

      // Only add if different from previous vertex
      if (current[0] !== previous[0] || current[1] !== previous[1]) {
        cleaned.push(current);
      }
    }

    // Ensure polygon is closed
    if (cleaned.length > 2) {
      const first = cleaned[0];
      const last = cleaned[cleaned.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        cleaned.push(first);
      }
    }

    return cleaned;
  }
}
