import { type DatabasePolygon } from "@/lib/database";

const store = new Map<string, DatabasePolygon>();

export function listPolygons(projectId?: string): DatabasePolygon[] {
  const all = Array.from(store.values());
  return projectId ? all.filter((p) => p.projectId === projectId) : all;
}

export function getPolygon(id: string): DatabasePolygon | undefined {
  return store.get(id);
}

export function savePolygon(poly: DatabasePolygon): DatabasePolygon {
  store.set(poly.id, poly);
  return poly;
}

export function deletePolygon(id: string): boolean {
  return store.delete(id);
}
