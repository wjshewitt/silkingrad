import { polygon as turfPolygon } from "@turf/helpers";
import kinks from "@turf/kinks";

export type Coord = [number, number];

export const isClosed = (ring: Coord[]): boolean => {
  if (ring.length < 2) return false;
  const a = ring[0];
  const b = ring[ring.length - 1];
  return a[0] === b[0] && a[1] === b[1];
};

export const hasMinVertices = (ring: Coord[]): boolean => {
  // 3 vertices + closing point
  return ring.length >= 4;
};

export const normalizeRing = (ring: Coord[]): Coord[] => {
  if (ring.length === 0) return ring;
  const open = isClosed(ring) ? ring.slice(0, -1) : ring.slice();
  return [...open, open[0]] as Coord[];
};

export const isSelfIntersecting = (ring: Coord[]): boolean => {
  const poly = turfPolygon([normalizeRing(ring)]);
  const res = kinks(poly);
  return res.features.length > 0;
};
