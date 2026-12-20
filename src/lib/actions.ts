"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { photoKinds, rooms, type PhotoKind, type Room } from "@/db/schema";
import { cleanItem, cloudinaryReady, destroyAsset } from "@/lib/cloudinary";
import { runCleanup } from "@/lib/cleanup";

const { houses, photos } = schema;

export type FormState = { error?: string };

export async function createHouse(_prev: FormState, formData: FormData): Promise<FormState> {
  const name = String(formData.get("name") ?? "").trim();
  const address = String(formData.get("address") ?? "").trim();
  if (!name) return { error: "Give the house a name, such as its street address." };
  if (name.length > 120) return { error: "Keep the name under 120 characters." };

  const row = db
    .insert(houses)
    .values({ name, address: address || null, createdAt: new Date() })
    .returning({ id: houses.id })
    .get();

  revalidatePath("/");
  redirect(`/houses/${row.id}`);
}

export async function setPhotoKind(photoId: number, kind: PhotoKind | null) {
  if (kind !== null && !photoKinds.includes(kind)) throw new Error("Unknown photo type");
  const photo = db.select().from(photos).where(eq(photos.id, photoId)).get();
  if (!photo) return;
  db.update(photos)
    .set({
      kind,
      kindSource: kind ? "manual" : null,
      // A room only makes sense inside.
      room: kind === "interior" ? photo.room : null,
    })
    .where(eq(photos.id, photoId))
    .run();
  revalidatePath(`/houses/${photo.houseId}`);
}

export async function setPhotoRoom(photoId: number, room: Room | null) {
  if (room !== null && !rooms.includes(room)) throw new Error("Unknown room");
  const photo = db.select().from(photos).where(eq(photos.id, photoId)).get();
  if (!photo) return;
  db.update(photos)
    .set({
      room,
      // Picking a room also marks the photo as interior.
      ...(room ? { kind: "interior" as const, kindSource: "manual" as const } : {}),
    })
    .where(eq(photos.id, photoId))
    .run();
  revalidatePath(`/houses/${photo.houseId}`);
}

export async function removePhoto(photoId: number): Promise<FormState> {
  const photo = db.select().from(photos).where(eq(photos.id, photoId)).get();
  if (!photo) return {};
  try {
    await destroyAsset(photo.publicId);
  } catch {
    return { error: "Couldn't delete the photo from Cloudinary. It's still in this house. Try again." };
  }
  db.delete(photos).where(eq(photos.id, photoId)).run();
  revalidatePath(`/houses/${photo.houseId}`);
  revalidatePath("/");
  return {};
}

// ---------------------------------------------------------------------------
// Cleanup
// ---------------------------------------------------------------------------

const MAX_ITEMS = 6;

export type CleanupFormState = { error?: string; startedId?: number };

export async function startCleanup(
  photoId: number,
  _prev: CleanupFormState,
  formData: FormData,
): Promise<CleanupFormState> {
  const photo = db.select().from(photos).where(eq(photos.id, photoId)).get();
  if (!photo) return { error: "This photo no longer exists." };
  if (!cloudinaryReady()) return { error: "Connect Cloudinary first: add CLOUDINARY_URL to .env.local." };

  const picked = formData.getAll("item").map(String);
  const typed = String(formData.get("other") ?? "").split(/[,;]/);
  const items = [...new Set([...picked, ...typed].map(cleanItem).filter(Boolean))];
  if (items.length === 0) return { error: "Pick or type at least one thing to remove." };
  if (items.length > MAX_ITEMS) return { error: `Pick up to ${MAX_ITEMS} things at a time.` };

  const job = db
    .insert(schema.cleanups)
    .values({
      photoId,
      items,
      removeShadows: formData.get("shadows") === "on",
      status: "processing",
      createdAt: new Date(),
    })
    .returning({ id: schema.cleanups.id })
    .get();

  after(() => runCleanup(job.id));
  revalidatePath(`/houses/${photo.houseId}/photos/${photoId}`);
  return { startedId: job.id };
}

/** Adds a cleaned result to the house as its own photo, so it can be staged later. */
export async function addCleanupToHouse(cleanupId: number) {
  const job = db.select().from(schema.cleanups).where(eq(schema.cleanups.id, cleanupId)).get();
  if (!job || job.status !== "done" || !job.resultPublicId || job.savedPhotoId) return;
  const source = db.select().from(photos).where(eq(photos.id, job.photoId)).get();
  if (!source) return;
  const base = source.originalName?.replace(/\.[a-z0-9]+$/i, "") ?? `Photo ${source.id}`;
  const created = db
    .insert(photos)
    .values({
      houseId: source.houseId,
      publicId: job.resultPublicId,
      width: job.width ?? source.width,
      height: job.height ?? source.height,
      format: "jpg",
      originalName: `${base} (cleaned up)`,
      kind: source.kind,
      kindSource: source.kind ? "manual" : null,
      room: source.room,
      sourcePhotoId: source.id,
      createdAt: new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: photos.id })
    .get();
  if (created) {
    db.update(schema.cleanups).set({ savedPhotoId: created.id }).where(eq(schema.cleanups.id, cleanupId)).run();
  }
  revalidatePath(`/houses/${source.houseId}`);
  revalidatePath(`/houses/${source.houseId}/photos/${source.id}`);
}

/** Throws away a cleanup result that wasn't added to the house. */
export async function discardCleanup(cleanupId: number): Promise<FormState> {
  const job = db.select().from(schema.cleanups).where(eq(schema.cleanups.id, cleanupId)).get();
  if (!job || job.savedPhotoId) return {};
  const source = db.select().from(photos).where(eq(photos.id, job.photoId)).get();
  if (job.resultPublicId) {
    try {
      await destroyAsset(job.resultPublicId);
    } catch {
      return { error: "Couldn't delete it from Cloudinary. Try again." };
    }
  }
  db.delete(schema.cleanups).where(eq(schema.cleanups.id, cleanupId)).run();
  if (source) revalidatePath(`/houses/${source.houseId}/photos/${source.id}`);
  return {};
}
