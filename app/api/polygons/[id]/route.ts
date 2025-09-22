import { type DatabasePolygon, validatePolygon } from "@/lib/database";
import { getPolygon, savePolygon, deletePolygon } from "../../_data/polygons";

export async function GET(_req: Request, { params }: any) {
  const poly = getPolygon(params.id);
  if (!poly) return Response.json({ success: false, error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });
  return Response.json({ success: true, data: poly });
}

export async function PUT(req: Request, { params }: any) {
  try {
    const existing = getPolygon(params.id);
    if (!existing) return Response.json({ success: false, error: { code: "NOT_FOUND", message: "Not found" } }, { status: 404 });
    const body = (await req.json()) as Partial<DatabasePolygon>;
    if (body.geometry && !validatePolygon(body.geometry)) {
      return Response.json({ success: false, error: { code: "INVALID_GEOMETRY", message: "Invalid polygon" } }, { status: 400 });
    }
    const updated: DatabasePolygon = {
      ...existing,
      ...body,
      geometry: body.geometry || existing.geometry,
      properties: {
        ...existing.properties,
        ...body.properties,
        updatedAt: new Date(),
      },
    };
    savePolygon(updated);
    return Response.json({ success: true, data: updated });
  } catch (e: any) {
    return Response.json({ success: false, error: { code: "SERVER_ERROR", message: e?.message || "Unknown error" } }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: any) {
  const ok = deletePolygon(params.id);
  return Response.json({ success: ok });
}
