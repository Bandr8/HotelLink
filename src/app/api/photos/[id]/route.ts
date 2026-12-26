import { currentActor, getDb } from "@/server/web";
import { isUuid } from "@/server/core";
/** Photos of verified hotels are public. A pending hotel's photos are visible to that hotel and to the platform only. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const p = isUuid(id) && (await (await getDb()).one("select p.mime, p.data, p.hotel_id, h.status from hotel_photos p join hotels h on h.id=p.hotel_id where p.id=$1 and p.data is not null", [id]));
  if (!p) return new Response(null, { status: 404 });
  if (p.status !== "verified") {
    const a = await currentActor();
    if (!a || (!a.platform && a.hotelId !== p.hotel_id)) return new Response(null, { status: 404 });
  }
  return new Response(new Uint8Array(p.data), { headers: { "content-type": p.mime, "cache-control": p.status === "verified" ? "public, max-age=86400" : "private, no-store", "content-disposition": "inline" } });
}
