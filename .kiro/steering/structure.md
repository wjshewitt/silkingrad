# Project Structure & Organization

## Directory Structure

```
landvision-planning-terminal/
├── app/                    # Next.js App Router
│   ├── globals.css        # Global styles and Tailwind imports
│   ├── layout.tsx         # Root layout with metadata
│   └── page.tsx           # Main application page
├── components/            # Reusable UI components
│   ├── Header.tsx         # Application header
│   ├── mapwidget.tsx      # Main map component with MapLibre
│   ├── analysiswidget.tsx # Analysis panel component
│   ├── analysistabs.tsx   # Tabbed analysis interface
│   ├── keymetrics.tsx     # Site metrics display
│   ├── glasscard.tsx      # Reusable glass morphism card
│   ├── riskgauge.tsx      # Risk visualization component
│   ├── metricrow.tsx      # Metric display row
│   ├── DistanceMeasurement.tsx # Distance measurement tool
│   └── DataNotification.tsx    # Data status notifications
├── lib/                   # Business logic and utilities
│   ├── database.ts        # Database utilities
│   ├── hooks/            # Custom React hooks
│   │   └── usePolygonStoreClient.ts # Zustand store hook
│   └── stores/           # Zustand state stores
│       └── polygon-store.ts # Main polygon state management
├── .kiro/                # Kiro configuration
│   ├── specs/           # Feature specifications
│   └── steering/        # AI assistant guidance
└── __tests__/           # Test files (currently empty)
```

## Component Architecture

### Core Components

- **MapWidget**: Main mapping interface using MapLibre GL

  - Handles polygon drawing, editing, and visualization
  - Manages map interactions and overlays
  - Integrates with polygon store for state management

- **AnalysisWidget**: Data analysis and visualization panel
- **KeyMetrics**: Site measurement and coordinate display
- **AnalysisTabs**: Tabbed interface for different analysis types

### UI Components

- **GlassCard**: Reusable container with glass morphism styling
- **Header**: Application branding and navigation
- **RiskGauge**: Circular progress indicators for risk metrics
- **MetricRow**: Standardized metric display format

## State Management Structure

### Polygon Store (`lib/stores/polygon-store.ts`)

Central state management for:

- Drawing coordinates and polygon data
- Map interaction modes (view, draw, edit, delete)
- Site calculations (area, perimeter, distances)
- Boundary polygon for data isolation
- Map state (loaded, offline, cursor position)

### Custom Hooks

- **usePolygonStoreClient**: Client-side wrapper for polygon store
  - Handles SSR compatibility
  - Provides typed store access

## File Naming Conventions

### Components

- PascalCase for component files (e.g., `MapWidget.tsx`)
- Descriptive names reflecting component purpose
- Co-located styles when using CSS-in-JS

### Utilities & Logic

- camelCase for utility files (e.g., `database.ts`)
- kebab-case for store files (e.g., `polygon-store.ts`)
- Descriptive names indicating functionality

### Types & Interfaces

- PascalCase for type definitions
- Descriptive names with context (e.g., `PolygonFeature`, `Coord`)
- Co-located with usage when component-specific

## Import Organization

### Import Order

1. React and Next.js imports
2. Third-party libraries (MapLibre, Turf, Framer Motion)
3. Internal components (relative imports)
4. Internal utilities and stores
5. Type-only imports (using `import type`)

### Path Conventions

- Relative imports for same-level files
- Absolute imports from project root for cross-directory access
- Consistent use of file extensions for TypeScript files

## Configuration Files

- **next.config.js**: Next.js configuration
- **tailwind.config.ts**: Tailwind CSS customization
- **tsconfig.json**: TypeScript compiler options
- **package.json**: Dependencies and scripts
- **.eslintrc.json**: Code linting rules
