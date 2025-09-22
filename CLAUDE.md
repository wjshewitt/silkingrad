# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development Commands

```bash
# Development
npm run dev          # Start development server on port 3000
npm run build        # Build for production
npm run start        # Start production server
npm run lint         # Run ESLint

# Testing (planned - not yet implemented)
# npm test           # Run unit tests (Jest - planned)
# npm run test:e2e   # Run E2E tests (Playwright - planned)
```

## Architecture Overview

**LandVision Planning Terminal** is a Bloomberg Terminal-style planning intelligence platform for UK property development, built as a Next.js 14 App Router application with TypeScript.

### Key Architecture Components

1. **Frontend Structure**: Next.js 14 with App Router, using TypeScript strict mode
2. **Mapping System**: MapLibre GL JS (open-source Mapbox alternative) with satellite imagery
3. **Geospatial Engine**: TurfJS for spatial calculations and area computations
4. **UI System**: Custom glassmorphism design system with Tailwind CSS
5. **Animation Layer**: Framer Motion for UI transitions and interactions

### Project Layout

```
app/                    # Next.js App Router pages
├── layout.tsx         # Root layout with navigation
├── page.tsx           # Main homepage (map + analysis panels)
└── globals.css        # Global styles and custom utilities

components/            # Reusable React components
├── mapwidget.tsx      # Interactive map with drawing tools
├── analysiswidget.tsx # Analysis panel container
├── glasscard.tsx      # Base glassmorphism component
└── riskgauge.tsx      # Risk visualization component

.kiro/specs/           # Project specifications and design docs
```

### Design System

The application uses a distinctive **LandVision Design**:
- **Color Palette**: Black background with electric cyan (#00D4FF) and azure (#0099CC)
- **Aesthetic**: iOS 16 glassmorphism with cinematic gradients
- **Components**: 24px rounded corners, floating shadows, inner glow effects
- **Layout**: 60/40 split between map and analysis panels (Bloomberg Terminal style)

### Current Implementation Status

- **Phase 1**: Interactive prototype with mapping and basic analysis
- **Planned**: Multi-service architecture with Node.js API, Python spatial services, and PostgreSQL/PostGIS
- **Integration**: Designed to white-label Planningbible.co.uk functionality

### Development Notes

- Uses path aliases (`@/*`) for clean imports
- MapLibre requires access token configuration for satellite tiles
- Drawing tools implement real-time area calculation using TurfJS
- All UI components follow the glassmorphism design system
- TypeScript strict mode enforced throughout

### Future Enhancements (from specs)

- Political risk analysis API integration
- Environmental hazard assessment
- Transport connectivity scoring
- Automated planning permission reports
- Real-time data feeds from planning portals
- Advanced 3D visualization capabilities