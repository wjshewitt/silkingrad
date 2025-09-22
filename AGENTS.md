# AGENTS.md - UK Planning Terminal (LandVision)

## ⚠️ IMPORTANT NOTICE
**FAKE OR REPLICA INFORMATION IS NOT PERMITTED**

This is a professional development project. All data, metrics, analysis, and information must be:
- Based on real, verifiable sources
- Factually accurate and current
- Properly attributed when applicable
- Never fabricated or simulated

Using fake or replica information confuses the development flow and is strictly prohibited under any circumstances.

## Project Overview
LandVision is a Bloomberg Terminal-style planning intelligence platform for UK property development. Currently in specification phase with detailed requirements and design docs in `.kiro/specs/uk-planning-terminal/`.

## Build Commands (Planned Architecture)
```bash
# Development (when implemented)
npm run dev          # Start Next.js development server (port 3000)
npm run api:dev      # Start Node.js/Express API server (port 4000) 
npm run spatial:dev  # Start Python/FastAPI spatial service (port 8000)
docker-compose up -d # Start all services with database

# Production
npm run build        # Build Next.js frontend
npm run typecheck    # TypeScript type checking
npm run lint         # ESLint code quality checks
npm run test         # Jest unit tests
npm run e2e          # Playwright end-to-end tests
```

## Technology Stack
- **Frontend**: Next.js 14, React 18, TypeScript, MapLibre GL JS, TurfJS
- **Styling**: Tailwind CSS with glassmorphism utilities, Framer Motion animations
- **Backend**: Node.js/Express API, Python/FastAPI spatial service
- **Database**: PostgreSQL + PostGIS (production), SQLite + SpatiaLite (development)
- **Infrastructure**: Docker, Redis caching, Elasticsearch search

## Architecture
Multi-service architecture with React frontend, Node.js API layer, Python geospatial processing, and spatial database. Key components:
- Interactive satellite mapping with MapLibre
- Real-time planning application intelligence
- TurfJS-powered geospatial analysis
- Bloomberg Terminal-style multi-panel interface

## Code Style Guidelines
- **TypeScript**: Strict mode, explicit types for all interfaces
- **Imports**: Use absolute imports, group by: React, external libs, internal modules
- **Components**: Functional components with hooks, interface definitions
- **Naming**: PascalCase components, camelCase variables, kebab-case files
- **Styling**: Tailwind classes, custom gradient utilities, glassmorphism effects
- **Error Handling**: Comprehensive error boundaries, graceful API failures
- **Testing**: Jest unit tests, Playwright E2E, visual regression with Chromatic

## File Structure
```
.kiro/specs/uk-planning-terminal/  # Project specifications
├── requirements.md                # Detailed requirements
├── design.md                     # Architecture & design system  
└── tasks.md                      # Implementation phases
```
