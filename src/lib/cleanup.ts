import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { cleanupFolder, removeUrl, saveFromUrl, waitForDerived } from "@/lib/cloudinary";

const { cleanups, photos } = schema;

/** Runs one cleanup: generate on Cloudinary, wait, then store the result as an asset. */
export async function runCleanup(cleanupId: number) {
  const job = db.select().from(cleanups).where(eq(cleanups.id, cleanupId)).get();
  if (!job || job.status !== "processing") return;
  const photo = db.select().from(photos).where(eq(photos.id, job.photoId)).get();
  if (!photo) return;
  try {
    const url = removeUrl(photo.publicId, job.items, job.removeShadows);
    await waitForDerived(url);
    const saved = await saveFromUrl(url, cleanupFolder(photo.houseId));
    db.update(cleanups)
      .set({ status: "done", resultPublicId: saved.publicId, width: saved.width, height: saved.height })
      .where(eq(cleanups.id, cleanupId))
      .run();
  } catch (e) {
    db.update(cleanups)
      .set({ status: "failed", error: errorMessage(e) })
      .where(eq(cleanups.id, cleanupId))
      .run();
  }
}

/** The Cloudinary SDK rejects with plain objects, not Errors. */
export function errorMessage(e: unknown) {
  const msg =
    e instanceof Error
      ? e.message
      : typeof e === "object" && e && "message" in e
        ? String((e as { message: unknown }).message)
        : typeof e === "object" && e && "error" in e
          ? String(((e as { error: { message?: unknown } }).error)?.message ?? "Unknown error")
          : "Unknown error";
  return msg.slice(0, 300);
}
