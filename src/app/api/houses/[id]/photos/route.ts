import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getHouse } from "@/lib/data";
import { detectKind, houseFolder, verifyUpload } from "@/lib/cloudinary";

type UploadResult = {
  public_id: string;
  version: number;
  signature: string;
  asset_id?: string;
  width: number;
  height: number;
  format?: string;
  bytes?: number;
  original_filename?: string;
};

/** Saves a photo the browser just uploaded to Cloudinary, then tries to sort it. */
export async function POST(req: Request, ctx: RouteContext<"/api/houses/[id]/photos">) {
  const { id } = await ctx.params;
  const house = await getHouse(Number(id));
  if (!house) return NextResponse.json({ error: "House not found" }, { status: 404 });

  const r = (await req.json()) as UploadResult;
  if (!r?.public_id || !r.signature || !r.version) {
    return NextResponse.json({ error: "Upload result is incomplete" }, { status: 400 });
  }
  if (!r.public_id.startsWith(houseFolder(house.id) + "/")) {
    return NextResponse.json({ error: "Photo belongs to another house" }, { status: 400 });
  }
  if (!verifyUpload(r.public_id, r.version, r.signature)) {
    return NextResponse.json({ error: "Upload signature doesn't match" }, { status: 400 });
  }

  const photo = db
    .insert(schema.photos)
    .values({
      houseId: house.id,
      publicId: r.public_id,
      assetId: r.asset_id ?? null,
      width: r.width,
      height: r.height,
      format: r.format ?? null,
      bytes: r.bytes ?? null,
      originalName: r.original_filename ?? null,
      createdAt: new Date(),
    })
    .onConflictDoNothing()
    .returning()
    .get();

  if (photo && r.asset_id) {
    const kind = await detectKind(r.asset_id);
    if (kind) {
      db.update(schema.photos)
        .set({ kind, kindSource: "auto" })
        .where(eq(schema.photos.id, photo.id))
        .run();
    }
  }

  revalidatePath(`/houses/${house.id}`);
  revalidatePath("/");
  return NextResponse.json({ ok: true });
}
