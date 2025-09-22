/**
 * Database Schema and Types for LandVision Planning Terminal
 *
 * This file defines the data structures for storing polygon data,
 * user projects, and related geospatial information.
 */

export interface DatabaseProject {
  id: string;
  name: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
  userId: string;
  location: {
    center: [number, number]; // [lng, lat]
    zoom: number;
  };
  settings: {
    defaultAreaUnit: 'acres' | 'hectares' | 'sqm' | 'sqft';
    mapStyle: 'satellite' | 'street' | 'terrain';
    showGrid: boolean;
  };
}

export interface DatabasePolygon {
  id: string;
  projectId: string;
  name?: string;
  description?: string;
  type: 'site' | 'buffer' | 'exclusion' | 'analysis';
  geometry: GeoJSON.Polygon;
  properties: {
    area: number; // in square meters
    areaCalculatedAt: Date;
    createdAt: Date;
    updatedAt: Date;
    tags?: string[];
    color?: string;
    opacity?: number;
    // Custom properties for different polygon types
    [key: string]: any;
  };
}

export interface DatabaseAnalysis {
  id: string;
  projectId: string;
  polygonId: string;
  type: 'political' | 'environmental' | 'transport' | 'economic';
  results: {
    score: number; // 0-100
    factors: {
      name: string;
      value: number;
      weight: number;
      description?: string;
    }[];
    summary: string;
    recommendations?: string[];
  };
  metadata: {
    apiVersion: string;
    processedAt: Date;
    processingTime: number; // in milliseconds
  };
}

export interface DatabaseUser {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin' | 'enterprise';
  subscription: {
    plan: 'free' | 'pro' | 'enterprise';
    expiresAt?: Date;
    features: string[];
  };
  preferences: {
    units: 'metric' | 'imperial';
    theme: 'dark' | 'light';
    defaultMapStyle: string;
  };
  createdAt: Date;
  lastLoginAt: Date;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: any;
  };
  meta?: {
    total?: number;
    page?: number;
    limit?: number;
  };
}

export type PaginatedResponse<T> = ApiResponse<{
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}>;

// API Request Types
export interface CreateProjectRequest {
  name: string;
  description?: string;
  location?: {
    center: [number, number];
    zoom: number;
  };
}

export interface UpdateProjectRequest {
  name?: string;
  description?: string;
  settings?: Partial<DatabaseProject['settings']>;
}

export interface CreatePolygonRequest {
  projectId: string;
  name?: string;
  description?: string;
  type: DatabasePolygon['type'];
  geometry: GeoJSON.Polygon;
  tags?: string[];
  color?: string;
}

export interface UpdatePolygonRequest {
  name?: string;
  description?: string;
  geometry?: GeoJSON.Polygon;
  tags?: string[];
  color?: string;
  opacity?: number;
}

export interface RunAnalysisRequest {
  projectId: string;
  polygonId: string;
  type: DatabaseAnalysis['type'];
  options?: {
    factors?: string[];
    weights?: Record<string, number>;
  };
}

// Database Query Helpers
export interface ProjectFilter {
  userId?: string;
  search?: string;
  tags?: string[];
  createdAfter?: Date;
  createdBefore?: Date;
}

export interface PolygonFilter {
  projectId?: string;
  type?: DatabasePolygon['type'];
  tags?: string[];
  createdAfter?: Date;
  createdBefore?: Date;
}

// Utility functions for data conversion
export const convertArea = (
  areaInSqM: number,
  fromUnit: 'sqm' = 'sqm',
  toUnit: 'acres' | 'hectares' | 'sqm' | 'sqft' = 'acres'
): number => {
  const conversions = {
    sqm: 1,
    acres: 0.000247105,
    hectares: 0.0001,
    sqft: 10.7639,
  };

  return (areaInSqM / conversions[fromUnit]) * conversions[toUnit];
};

export const validatePolygon = (polygon: GeoJSON.Polygon): boolean => {
  // Basic validation
  if (!polygon.coordinates || polygon.coordinates.length === 0) return false;

  const ring = polygon.coordinates[0];
  if (ring.length < 4) return false; // Need at least 3 points + closing point

  // Check if polygon is closed
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] !== last[0] || first[1] !== last[1]) return false;

  // TODO: Add more validation (self-intersection, etc.)
  return true;
};

export const calculatePolygonCenter = (polygon: GeoJSON.Polygon): [number, number] => {
  // Simple centroid calculation
  const ring = polygon.coordinates[0];
  let lng = 0;
  let lat = 0;
  const n = ring.length - 1; // Exclude closing point

  for (let i = 0; i < n; i++) {
    lng += ring[i][0];
    lat += ring[i][1];
  }

  return [lng / n, lat / n];
};

// Export all types for easy importing
export type {
  DatabaseProject as Project,
  DatabasePolygon as Polygon,
  DatabaseAnalysis as Analysis,
  DatabaseUser as User,
};