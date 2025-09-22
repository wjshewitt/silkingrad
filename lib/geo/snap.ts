import RBush from "rbush";
import { toBNG, fromBNG } from "./projections";

export type Coord = [number, number];

// Grid snapping using British National Grid meters
export const snapToBNGGrid = (coord: Coord, grid = 10): Coord => {
  const { E, N } = toBNG(coord);
  const sE = Math.round(E / grid) * grid;
  const sN = Math.round(N / grid) * grid;
  return fromBNG(sE, sN) as Coord;
};

// RBush items for snapping
export interface PointItem {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  type: "point";
  lngLat: Coord;
}

export interface SegmentItem {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  type: "segment";
  a: Coord;
  b: Coord;
}

export type IndexItem = PointItem | SegmentItem;

export const buildFeatureIndex = (polygons: GeoJSON.Polygon[]): RBush<IndexItem> => {
  const tree = new RBush<IndexItem>();
  const items: IndexItem[] = [];
  for (const poly of polygons) {
    const ring = poly.coordinates[0] as Coord[];
    for (let i = 0; i < ring.length - 1; i++) {
      const p = ring[i];
      const q = ring[i + 1];
      // Points
      items.push({
        minX: p[0],
        minY: p[1],
        maxX: p[0],
        maxY: p[1],
        type: "point",
        lngLat: p,
      });
      // Segments
      const minX = Math.min(p[0], q[0]);
      const minY = Math.min(p[1], q[1]);
      const maxX = Math.max(p[0], q[0]);
      const maxY = Math.max(p[1], q[1]);
      items.push({ minX, minY, maxX, maxY, type: "segment", a: p, b: q });
    }
  }
  tree.load(items);
  return tree;
};

// Project lon/lat to approximate meters for proximity comparisons by converting to BNG
const toMeters = (c: Coord) => toBNG(c);

export const snapToFeatures = (
  coord: Coord,
  index: RBush<IndexItem>,
  toleranceMeters = 2
): Coord => {
  const { E, N } = toMeters(coord);
  // Query a small bbox around the point (convert approximate meters back to lon/lat range using local scaling via BNG delta -> lon/lat delta heuristic)
  // Use a broad search in lng/lat by unprojecting tolerance in meters via BNG offsets
  const [lngW, latS] = fromBNG(E - toleranceMeters, N - toleranceMeters) as Coord;
  const [lngE, latN] = fromBNG(E + toleranceMeters, N + toleranceMeters) as Coord;
  const candidates = index.search({ minX: Math.min(lngW, lngE), minY: Math.min(latS, latN), maxX: Math.max(lngW, lngE), maxY: Math.max(latS, latN) });

  let best: { d2: number; snapped: Coord } | null = null;
  for (const item of candidates) {
    if (item.type === "point") {
      const { E: e2, N: n2 } = toMeters(item.lngLat);
      const d2 = (e2 - E) * (e2 - E) + (n2 - N) * (n2 - N);
      if (!best || d2 < best.d2) best = { d2, snapped: item.lngLat };
    } else {
      // Project onto segment in meters
      const { E: e1, N: n1 } = toMeters(item.a);
      const { E: e2, N: n2 } = toMeters(item.b);
      const vx = e2 - e1;
      const vy = n2 - n1;
      const len2 = vx * vx + vy * vy || 1;
      const t = Math.max(0, Math.min(1, ((E - e1) * vx + (N - n1) * vy) / len2));
      const px = e1 + t * vx;
      const py = n1 + t * vy;
      const d2 = (px - E) * (px - E) + (py - N) * (py - N);
      const snapped = fromBNG(px, py) as Coord;
      if (!best || d2 < best.d2) best = { d2, snapped };
    }
  }

  if (best && Math.sqrt(best.d2) <= toleranceMeters) return best.snapped;
  return coord;
};
