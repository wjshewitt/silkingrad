# Technology Stack & Development Guidelines

## Core Technologies

### Frontend Framework

- **Next.js 15.5.3** with App Router (app/ directory structure)
- **React 18** with TypeScript for type safety
- **"use client"** directive for client-side components

### Mapping & Geospatial

- **MapLibre GL 3.6.2** for interactive mapping with satellite imagery
- **TurfJS (@turf/\*)** for geospatial calculations (area, length, distance, boolean operations)
- **GeoJSON** for spatial data representation

### State Management

- **Zustand 5.0.8** with persistence middleware for application state
- Custom hooks pattern for store integration (e.g., `usePolygonStoreClient`)

### Styling & UI

- **Tailwind CSS 3.3.0** for utility-first styling
- **Framer Motion 10.16.0** for animations and transitions
- **CSS-in-JS** for dynamic styling in components
- Glass morphism design patterns with backdrop blur effects

### Development Tools

- **TypeScript 5.0.0** with strict type checking
- **ESLint** with Next.js configuration
- **PostCSS** with Autoprefixer

## Common Commands

```bash
# Development
npm run dev          # Start development server
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint

# Package management
npm install          # Install dependencies
npm ci              # Clean install from lock file
```

## Architecture Patterns

### Component Structure

- Functional components with React hooks
- `useCallback` and `useMemo` for performance optimization
- Error boundaries with try-catch blocks
- Consistent component naming (PascalCase)

### State Management

- Zustand stores in `lib/stores/`
- Custom hooks in `lib/hooks/` for store integration
- Persistent state for user data (polygons, preferences)
- Separation of UI state from business logic

### File Organization

- `app/` - Next.js App Router pages and layouts
- `components/` - Reusable UI components
- `lib/` - Business logic, stores, hooks, utilities
- `.kiro/` - Kiro-specific configuration and specs

## Code Style Guidelines

### TypeScript

- Use strict typing with interfaces and types
- Prefer `type` for unions, `interface` for object shapes
- Use generic types for reusable components
- Coordinate types: `type Coord = [number, number]`

### React Patterns

- Use `useCallback` for event handlers and complex functions
- Use `useEffect` with proper dependency arrays
- Prefer composition over inheritance
- Extract complex logic into custom hooks

### Error Handling

- Wrap geospatial operations in try-catch blocks
- Validate coordinates before MapLibre operations
- Provide fallback UI states for loading/error conditions
- Log errors with context for debugging
