import { v4 as uuidv4 } from "uuid";
import { type DatabasePolygon, validatePolygon } from "@/lib/database";
import { listPolygons, savePolygon } from "../_data/polygons";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId") || undefined;
  const items = listPolygons(projectId);
  return Response.json({ success: true, data: items });
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Partial<DatabasePolygon> & { projectId: string; geometry: GeoJSON.Polygon };
    if (!body?.projectId || !body?.geometry) {
      return Response.json({ success: false, error: { code: "BAD_REQUEST", message: "projectId and geometry required" } }, { status: 400 });
    }
    if (!validatePolygon(body.geometry)) {
      return Response.json({ success: false, error: { code: "INVALID_GEOMETRY", message: "Invalid polygon" } }, { status: 400 });
    }
    const now = new Date();
    const id = body.id || uuidv4();
    const poly: DatabasePolygon = {
      id,
      projectId: body.projectId,
      name: body.name,
      description: body.description,
      type: body.type || "site",
      geometry: body.geometry,
      properties: {
        area: 0,
        areaCalculatedAt: now,
        createdAt: now,
        updatedAt: now,
        tags: body.properties?.tags,
        color: body.properties?.color,
        opacity: body.properties?.opacity,
      },
    };
    savePolygon(poly);
    return Response.json({ success: true, data: poly }, { status: 201 });
  } catch (e: any) {
    return Response.json({ success: false, error: { code: "SERVER_ERROR", message: e?.message || "Unknown error" } }, { status: 500 });
  }
}
