# Design Document

## Overview

LandVision will be built as a sophisticated web application positioned as the "Bloomberg Terminal for Planning & Development". The platform combines iOS 26-inspired design language with glassmorphism effects, vibrant multi-colored gradients, and professional functionality. The system leverages MapLibre GL JS for high-performance mapping, TurfJS for geospatial computations, and a React-based frontend with extensive visual polish. The design emphasizes real-time data processing, Bloomberg Terminal-style information density, and a cutting-edge aesthetic that feels authoritative and essential for planning professionals.

## Architecture

### High-Level Architecture

```mermaid
graph TB
    subgraph "Frontend Layer"
        UI[React + TypeScript UI]
        MAP[MapLibre GL JS]
        TURF[TurfJS Analysis Engine]
    end

    subgraph "API Gateway"
        GW[API Gateway + Auth]
    end

    subgraph "Microservices"
        PLAN[Planning Service]
        GEO[Geospatial Service]
        DASH[Dashboard Service]
        EXPORT[Export Service]
    end

    subgraph "Data Layer"
        REDIS[(Redis Cache)]
        POSTGRES[(PostgreSQL + PostGIS)]
        ELASTIC[(Elasticsearch)]
    end

    subgraph "External APIs"
        TILES[Satellite Tile Services]
        PLANNING[Planning APIs]
        ORDNANCE[Ordnance Survey]
    end

    UI --> GW
    MAP --> TILES
    GW --> PLAN
    GW --> GEO
    GW --> DASH
    GW --> EXPORT
    PLAN --> POSTGRES
    GEO --> POSTGRES
    DASH --> REDIS
    DASH --> ELASTIC
    PLAN --> PLANNING
    GEO --> ORDNANCE
```

### Technology Stack

**Frontend:**

- **React 18** with TypeScript for component-based UI
- **MapLibre GL JS** for interactive mapping and satellite imagery
- **TurfJS** for client-side geospatial analysis
- **Zustand** for state management (lightweight alternative to Redux)
- **React Query (TanStack Query)** for server state management
- **Tailwind CSS** with custom glassmorphism utilities and gradient system
- **Framer Motion** for sophisticated animations and micro-interactions
- **Recharts** with custom gradient styling for dashboard visualizations
- **React Hook Form** with **Zod** for form handling and validation
- **CSS-in-JS** utilities for dynamic gradient generation and glassmorphism effects

**Backend:**

- **Node.js** with **Fastify** framework for high-performance APIs
- **TypeScript** throughout the backend stack
- **PostgreSQL** with **PostGIS** extension for spatial data
- **Redis** for caching and session management
- **Elasticsearch** for full-text search and analytics
- **Bull Queue** for background job processing
- **Prisma** as the database ORM with PostGIS support

**Infrastructure:**

- **Docker** containers for all services
- **NGINX** as reverse proxy and load balancer
- **PM2** for Node.js process management
- **Winston** for structured logging
- **Prometheus** + **Grafana** for monitoring

## Design System

### Visual Design Language

**iOS 26-Inspired Aesthetic:**

- Extensive use of glassmorphism with backdrop blur effects
- Abundant vibrant, multi-colored gradients throughout the interface
- Heavy rounded corners (20-24px radius) on all elements
- Floating widget-style components with drop shadows
- Modern, dynamic aesthetic balanced with professional functionality

**Color Palette:**

- **Signature Dramatic Gradients**: Deep black (#000000) transitioning to vibrant cyan/teal (#00D4FF, #0099CC)
- **Primary Gradients**: Rich blacks, deep blues, and electric teals with high contrast transitions
- **Accent Gradients**: Bright cyan, electric blue, and subtle purple undertones
- **Neutral Base**: Pure blacks for depth, crisp whites for content contrast
- **Cinematic Aesthetic**: High-contrast, dramatic lighting effects with premium feel
- **Typography**: Clean, minimal fonts on gradient backgrounds for maximum impact

**Typography & Iconography:**

- Modern typography with clear hierarchy
- Professional iconography throughout
- Gradient text effects for branding elements
- Bloomberg Terminal-inspired information density

### Homepage Layout Specification

**Header Design:**

- Horizontal navigation with dramatic gradient backdrop (black to cyan transition)
- Left: "LandVision" logo with signature gradient text effect (black-to-cyan)
- Right: Navigation links ("Projects", "Profile", "Dictionary") with subtle glow effects
- Cinematic gradient background with high-contrast transparency effects
- Minimal, elegant typography inspired by the "imagination is limit" aesthetic

**Main Content Layout:**

- Split-screen layout with 60/40 proportion
- Left: Large interactive map widget (floating card design)
- Right: Two stacked analysis widgets with gap between

**Map Widget (Left Side - 60%):**

- Large floating container with heavy rounded corners and drop shadow
- Interactive MapLibre map with satellite/terrain imagery
- User-drawn polygon overlay for site boundary highlighting
- Floating UI controls and zoom buttons
- Coordinate display and scale indicators

**Analysis Widgets (Right Side - 40%):**

- Two equal-height stacked widgets with dramatic gradient backgrounds
- Top: "Political / Local Authority Development Risk Analysis" with black-to-cyan gradient
- Bottom: "Environmental Hazards Analysis" with complementary gradient treatment
- High-contrast, cinematic styling with elegant typography
- Professional data visualization with gradient-enhanced charts and indicators
- Subtle glow effects and premium visual hierarchy

## Components and Interfaces

### Frontend Components

#### Core Layout Components

```typescript
interface LandVisionLayout {
  layoutType: "homepage" | "workspace" | "dashboard";
  glassmorphismLevel: "subtle" | "medium" | "heavy";
  gradientTheme: GradientTheme;
  panels: FloatingPanel[];
  onPanelInteraction: (panelId: string, action: PanelAction) => void;
}

interface FloatingPanel {
  id: string;
  type: "map" | "risk-analysis" | "environmental" | "dashboard" | "tools";
  position: Position;
  dimensions: Dimensions;
  glassmorphism: GlassmorphismConfig;
  gradient: GradientConfig;
  borderRadius: number; // 20-24px
  dropShadow: ShadowConfig;
  isAnimated: boolean;
}

interface GlassmorphismConfig {
  backdropBlur: number;
  backgroundColor: string; // rgba with transparency
  borderOpacity: number;
  borderGradient?: GradientConfig;
}

interface GradientConfig {
  type: "linear" | "radial" | "conic";
  colors: string[];
  direction?: string;
  stops?: number[];
}
```

#### Header Component

```typescript
interface LandVisionHeader {
  logo: LogoConfig;
  navigation: NavigationItem[];
  glassmorphism: GlassmorphismConfig;
  backgroundGradient: GradientConfig;
}

interface LogoConfig {
  text: string; // "LandVision"
  gradientEffect: GradientConfig;
  fontSize: string;
  fontWeight: number;
}

interface NavigationItem {
  label: string;
  href: string;
  isActive: boolean;
  hoverEffect: HoverConfig;
}
```

#### Interactive Map Widget

```typescript
interface LandVisionMapWidget {
  mapInstance: MapLibreMap;
  containerStyle: FloatingPanelStyle;
  layers: MapLayer[];
  selectedFeatures: GeoJSON.Feature[];
  userDrawnPolygons: GeoJSON.Polygon[];
  floatingControls: MapControl[];
  coordinateDisplay: CoordinateDisplayConfig;
  scaleIndicator: ScaleIndicatorConfig;
  onFeatureSelect: (feature: GeoJSON.Feature) => void;
  onPolygonDraw: (polygon: GeoJSON.Polygon) => void;
  onAnalysisComplete: (results: AnalysisResults) => void;
}

interface FloatingPanelStyle {
  borderRadius: number; // 20-24px
  dropShadow: string;
  glassmorphism: GlassmorphismConfig;
  gradient?: GradientConfig;
  padding: number;
}

interface MapControl {
  id: string;
  type: "zoom" | "draw" | "measure" | "layers";
  position: "top-left" | "top-right" | "bottom-left" | "bottom-right";
  style: ControlStyle;
  isFloating: boolean;
}

interface ControlStyle {
  backgroundColor: string;
  borderRadius: number;
  glassmorphism: GlassmorphismConfig;
  hoverEffect: HoverConfig;
}
```

#### Analysis Widgets

```typescript
interface AnalysisWidget {
  id: string;
  title: string;
  type: "political-risk" | "environmental-hazards" | "market-intelligence";
  containerStyle: FloatingPanelStyle;
  visualizations: DataVisualization[];
  riskIndicators: RiskIndicator[];
  gradientBackground: GradientConfig;
  onDataUpdate: (data: AnalysisData) => void;
}

interface DataVisualization {
  id: string;
  type: "chart" | "gauge" | "heatmap" | "progress";
  data: any[];
  gradientStyling: GradientConfig;
  animation: AnimationConfig;
}

interface RiskIndicator {
  label: string;
  value: number;
  level: "low" | "medium" | "high" | "critical";
  color: string;
  gradient: GradientConfig;
  trend: "up" | "down" | "stable";
}

interface AnimationConfig {
  type: "fade" | "slide" | "scale" | "bounce";
  duration: number;
  easing: string;
  trigger: "hover" | "load" | "update";
}
```

### Responsive Design System

```typescript
interface ResponsiveBreakpoints {
  mobile: "320px";
  tablet: "768px";
  desktop: "1024px";
  large: "1440px";
  xlarge: "1920px";
}

interface ResponsiveLayout {
  breakpoint: keyof ResponsiveBreakpoints;
  mapWidgetRatio: number; // 60% on desktop, adjusts on smaller screens
  analysisWidgetLayout: "stacked" | "side-by-side" | "collapsed";
  glassmorphismIntensity: "reduced" | "normal" | "enhanced";
}
```

### Animation & Interaction System

```typescript
interface InteractionSystem {
  hoverEffects: HoverConfig[];
  transitionTimings: TransitionConfig;
  microInteractions: MicroInteraction[];
  loadingStates: LoadingStateConfig[];
}

interface HoverConfig {
  element: string;
  transform: string;
  colorShift: GradientConfig;
  duration: number;
  easing: string;
}

interface MicroInteraction {
  trigger: "click" | "hover" | "focus" | "scroll";
  animation: AnimationConfig;
  feedback: "haptic" | "visual" | "audio";
}
```

### Backend Services

#### Planning Service

```typescript
interface PlanningService {
  searchApplications(criteria: SearchCriteria): Promise<PlanningApplication[]>;
  getApplicationDetails(id: string): Promise<PlanningApplicationDetail>;
  getConstraints(bounds: BoundingBox): Promise<PlanningConstraint[]>;
  getMetrics(region: string, timeframe: TimeFrame): Promise<PlanningMetrics>;
}

interface PlanningApplication {
  id: string;
  reference: string;
  status: ApplicationStatus;
  submissionDate: Date;
  decisionDate?: Date;
  location: GeoJSON.Point;
  description: string;
  applicant: string;
  localAuthority: string;
}
```

#### Geospatial Service

```typescript
interface GeospatialService {
  calculateArea(geometry: GeoJSON.Polygon): Promise<AreaResult>;
  calculateDistance(from: GeoJSON.Point, to: GeoJSON.Point): Promise<number>;
  generateBuffer(
    geometry: GeoJSON.Geometry,
    distance: number
  ): Promise<GeoJSON.Polygon>;
  generateIsochrone(
    center: GeoJSON.Point,
    time: number,
    mode: TransportMode
  ): Promise<GeoJSON.Polygon>;
  assessSite(location: GeoJSON.Point): Promise<SiteAssessment>;
}

interface SiteAssessment {
  floodRisk: FloodRiskLevel;
  transportAccessibility: TransportScore;
  environmentalConstraints: EnvironmentalConstraint[];
  demographics: DemographicData;
  riskScore: number;
  recommendations: string[];
}
```

## Data Models

### Core Spatial Models

```typescript
interface Site {
  id: string;
  geometry: GeoJSON.Polygon;
  address: string;
  postcode: string;
  localAuthority: string;
  createdAt: Date;
  updatedAt: Date;
}

interface Analysis {
  id: string;
  siteId: string;
  type: AnalysisType;
  parameters: Record<string, any>;
  results: AnalysisResults;
  createdBy: string;
  createdAt: Date;
}

interface WorkspaceSession {
  id: string;
  userId: string;
  name: string;
  configuration: WorkspaceConfig;
  savedState: SessionState;
  lastAccessed: Date;
}
```

### Planning Data Models

```typescript
interface PlanningConstraint {
  id: string;
  type: ConstraintType;
  geometry: GeoJSON.Geometry;
  description: string;
  authority: string;
  effectiveDate: Date;
  expiryDate?: Date;
}

interface PlanningMetrics {
  region: string;
  timeframe: TimeFrame;
  applicationVolume: number;
  approvalRate: number;
  averageProcessingTime: number;
  trends: MetricTrend[];
}
```

## Error Handling

### Frontend Error Boundaries

- **Global Error Boundary**: Catches unhandled React errors and displays user-friendly messages
- **Map Error Handling**: Graceful degradation when satellite tiles fail to load
- **Analysis Error Recovery**: Retry mechanisms for failed geospatial calculations
- **Network Error Management**: Offline detection and queue failed requests

### Backend Error Handling

```typescript
interface ErrorResponse {
  error: {
    code: string;
    message: string;
    details?: Record<string, any>;
    timestamp: Date;
    requestId: string;
  };
}

enum ErrorCodes {
  VALIDATION_ERROR = "VALIDATION_ERROR",
  GEOSPATIAL_CALCULATION_FAILED = "GEOSPATIAL_CALCULATION_FAILED",
  EXTERNAL_API_UNAVAILABLE = "EXTERNAL_API_UNAVAILABLE",
  RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED",
  INSUFFICIENT_PERMISSIONS = "INSUFFICIENT_PERMISSIONS",
}
```

### Error Recovery Strategies

- **Exponential Backoff**: For external API failures
- **Circuit Breaker Pattern**: Prevent cascade failures
- **Graceful Degradation**: Show cached data when real-time updates fail
- **User Notification System**: Clear communication of system status

## Testing Strategy

### Frontend Testing

- **Unit Tests**: Jest + React Testing Library for component logic
- **Integration Tests**: Testing user workflows and component interactions
- **Visual Regression Tests**: Chromatic for UI consistency
- **E2E Tests**: Playwright for critical user journeys
- **Map Testing**: Custom utilities for MapLibre interaction testing

### Backend Testing

- **Unit Tests**: Jest for service logic and utilities
- **Integration Tests**: Supertest for API endpoint testing
- **Database Tests**: Test containers with PostGIS for spatial queries
- **Performance Tests**: Artillery for load testing geospatial operations
- **Contract Tests**: Pact for external API integration testing

### Geospatial Testing

```typescript
interface GeospatialTestUtils {
  createTestPolygon(bounds: BoundingBox): GeoJSON.Polygon;
  assertGeometryEquals(
    actual: GeoJSON.Geometry,
    expected: GeoJSON.Geometry
  ): void;
  mockTileServer(responses: TileResponse[]): MockServer;
  validateSpatialQuery(query: string, expectedResults: number): Promise<void>;
}
```

### Performance Testing

- **Map Rendering**: Frame rate monitoring during complex operations
- **Geospatial Calculations**: Benchmark TurfJS operations with various data sizes
- **API Response Times**: Monitor 95th percentile response times
- **Memory Usage**: Track memory consumption during long analysis sessions
- **Concurrent User Testing**: Simulate multiple users performing analysis simultaneously

### Test Data Management

- **Synthetic Spatial Data**: Generated test polygons and points for consistent testing
- **Mock Planning Data**: Realistic but anonymized planning applications
- **Satellite Tile Mocking**: Local tile server for consistent map testing
- **Database Seeding**: Automated setup of test spatial data with PostGIS

### Overlap Rules

For each UI or UX change ensure there is not direct overlap with another component unless permitted by the user explicitly upon request. Identify the locations of each component before placing another one e.g. a component should not be directly in front of or behind another unless it is an intentional part of the design.
