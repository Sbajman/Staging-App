"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { photoKinds, rooms, stagingStyles, twilightLooks, videoLayouts, type PhotoKind, type VideoLayout, type Room, type StagingStyle, type TwilightLook } from "@/db/schema";
import { cleanItem, cloudinaryReady, destroyAsset, destroyVideo } from "@/lib/cloudinary";
import { runCleanup } from "@/lib/cleanup";
import { runStaging, STAGING_MODEL } from "@/lib/staging";
import { runTwilight, TWILIGHT_MODEL } from "@/lib/twilight";
import { cleanTitle, MAX_PHOTOS, MIN_PHOTOS, runVideo, SECONDS_CHOICES } from "@/lib/video";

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

  revalidatePath("/houses");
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
  revalidatePath("/houses");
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

// ---------------------------------------------------------------------------
// Results of AI edits (cleanups and stagings) share these actions.
// ---------------------------------------------------------------------------

export type JobKind = "cleanup" | "staging" | "twilight";

function jobTable(kind: JobKind) {
  return kind === "cleanup" ? schema.cleanups : kind === "staging" ? schema.stagings : schema.twilights;
}

function getJob(kind: JobKind, id: number) {
  const t = jobTable(kind);
  return db
    .select({
      id: t.id,
      photoId: t.photoId,
      status: t.status,
      resultPublicId: t.resultPublicId,
      width: t.width,
      height: t.height,
      savedPhotoId: t.savedPhotoId,
    })
    .from(t)
    .where(eq(t.id, id))
    .get();
}

/** Adds a result to the house as its own photo, so it can be edited further or downloaded. */
export async function addResultToHouse(kind: JobKind, jobId: number) {
  const job = getJob(kind, jobId);
  if (!job || job.status !== "done" || !job.resultPublicId || job.savedPhotoId) return;
  const source = db.select().from(photos).where(eq(photos.id, job.photoId)).get();
  if (!source) return;
  const base = source.originalName?.replace(/\.[a-z0-9]+$/i, "") ?? `Photo ${source.id}`;
  let label = "cleaned up";
  let room = source.room;
  if (kind === "staging") {
    const st = db.select().from(schema.stagings).where(eq(schema.stagings.id, jobId)).get();
    label = st ? `staged, ${st.style}` : "staged";
    room = st?.room ?? room;
  }
  if (kind === "twilight") {
    const tw = db.select().from(schema.twilights).where(eq(schema.twilights.id, jobId)).get();
    label = tw ? tw.look.replace("-", " ") : "dusk";
  }
  const created = db
    .insert(photos)
    .values({
      houseId: source.houseId,
      publicId: job.resultPublicId,
      width: job.width ?? source.width,
      height: job.height ?? source.height,
      format: "jpg",
      originalName: `${base} (${label})`,
      kind: kind === "staging" ? "interior" : kind === "twilight" ? "exterior" : source.kind,
      kindSource: source.kind || kind !== "cleanup" ? "manual" : null,
      room,
      sourcePhotoId: source.id,
      createdAt: new Date(),
    })
    .onConflictDoNothing()
    .returning({ id: photos.id })
    .get();
  if (created) {
    const t = jobTable(kind);
    db.update(t).set({ savedPhotoId: created.id }).where(eq(t.id, jobId)).run();
  }
  revalidatePath(`/houses/${source.houseId}`);
  revalidatePath(`/houses/${source.houseId}/photos/${source.id}`);
}

/** Throws away a result that wasn't added to the house (or clears a failed run). */
export async function discardResult(kind: JobKind, jobId: number): Promise<FormState> {
  const job = getJob(kind, jobId);
  if (!job || job.savedPhotoId) return {};
  const source = db.select().from(photos).where(eq(photos.id, job.photoId)).get();
  if (job.resultPublicId) {
    try {
      await destroyAsset(job.resultPublicId);
    } catch {
      return { error: "Couldn't delete it from Cloudinary. Try again." };
    }
  }
  const t = jobTable(kind);
  db.delete(t).where(eq(t.id, jobId)).run();
  if (source) revalidatePath(`/houses/${source.houseId}/photos/${source.id}`);
  return {};
}

// ---------------------------------------------------------------------------
// Virtual staging
// ---------------------------------------------------------------------------

export type StagingFormState = { error?: string; startedId?: number };

export async function startStaging(
  photoId: number,
  _prev: StagingFormState,
  formData: FormData,
): Promise<StagingFormState> {
  const photo = db.select().from(photos).where(eq(photos.id, photoId)).get();
  if (!photo) return { error: "This photo no longer exists." };
  if (!cloudinaryReady()) return { error: "Connect Cloudinary first: add CLOUDINARY_URL to .env.local." };

  const room = String(formData.get("room") ?? "") as Room;
  const style = String(formData.get("style") ?? "") as StagingStyle;
  if (!rooms.includes(room)) return { error: "Pick the room type." };
  if (!stagingStyles.includes(style)) return { error: "Pick a style." };
  const notes = String(formData.get("notes") ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 200);

  const job = db
    .insert(schema.stagings)
    .values({
      photoId,
      room,
      style,
      notes: notes || null,
      model: STAGING_MODEL,
      seed: Math.floor(Math.random() * 2_000_000_000),
      status: "processing",
      createdAt: new Date(),
    })
    .returning({ id: schema.stagings.id })
    .get();

  // Remember the room on the photo if it wasn't set yet.
  if (!photo.room) {
    db.update(photos).set({ room, kind: "interior", kindSource: "manual" }).where(eq(photos.id, photoId)).run();
  }

  after(() => runStaging(job.id));
  revalidatePath(`/houses/${photo.houseId}/photos/${photoId}`);
  return { startedId: job.id };
}

/** Runs the same staging or dusk settings again with a new random seed. */
export async function retryJob(kind: "staging" | "twilight", jobId: number) {
  const seed = Math.floor(Math.random() * 2_000_000_000);
  let photoId: number | null = null;
  if (kind === "staging") {
    const prev = db.select().from(schema.stagings).where(eq(schema.stagings.id, jobId)).get();
    if (!prev) return;
    const { id: _id, ...rest } = prev;
    void _id;
    const job = db
      .insert(schema.stagings)
      .values({ ...rest, seed, model: STAGING_MODEL, status: "processing", error: null, taskId: null, resultPublicId: null, width: null, height: null, creditsRemaining: null, savedPhotoId: null, createdAt: new Date() })
      .returning({ id: schema.stagings.id })
      .get();
    after(() => runStaging(job.id));
    photoId = prev.photoId;
  } else {
    const prev = db.select().from(schema.twilights).where(eq(schema.twilights.id, jobId)).get();
    if (!prev) return;
    const { id: _id, ...rest } = prev;
    void _id;
    const job = db
      .insert(schema.twilights)
      .values({ ...rest, seed, model: TWILIGHT_MODEL, status: "processing", error: null, taskId: null, resultPublicId: null, width: null, height: null, creditsRemaining: null, savedPhotoId: null, createdAt: new Date() })
      .returning({ id: schema.twilights.id })
      .get();
    after(() => runTwilight(job.id));
    photoId = prev.photoId;
  }
  const photo = db.select().from(photos).where(eq(photos.id, photoId)).get();
  if (photo) revalidatePath(`/houses/${photo.houseId}/photos/${photo.id}`);
}

// ---------------------------------------------------------------------------
// Day to dusk
// ---------------------------------------------------------------------------

export async function startTwilight(
  photoId: number,
  _prev: StagingFormState,
  formData: FormData,
): Promise<StagingFormState> {
  const photo = db.select().from(photos).where(eq(photos.id, photoId)).get();
  if (!photo) return { error: "This photo no longer exists." };
  if (!cloudinaryReady()) return { error: "Connect Cloudinary first: add CLOUDINARY_URL to .env.local." };
  const look = String(formData.get("look") ?? "") as TwilightLook;
  if (!twilightLooks.includes(look)) return { error: "Pick golden hour, dusk or night." };
  const notes = String(formData.get("notes") ?? "")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 200);
  const job = db
    .insert(schema.twilights)
    .values({
      photoId,
      look,
      windowLights: formData.get("windows") === "on",
      landscapeLights: formData.get("landscape") === "on",
      notes: notes || null,
      model: TWILIGHT_MODEL,
      seed: Math.floor(Math.random() * 2_000_000_000),
      status: "processing",
      createdAt: new Date(),
    })
    .returning({ id: schema.twilights.id })
    .get();
  if (photo.kind !== "exterior") {
    db.update(photos).set({ kind: "exterior", kindSource: "manual", room: null }).where(eq(photos.id, photoId)).run();
  }
  after(() => runTwilight(job.id));
  revalidatePath(`/houses/${photo.houseId}/photos/${photoId}`);
  return { startedId: job.id };
}

// ---------------------------------------------------------------------------
// Listing videos
// ---------------------------------------------------------------------------

export type VideoFormState = { error?: string; startedId?: number };

export async function startVideo(houseId: number, _prev: VideoFormState, formData: FormData): Promise<VideoFormState> {
  const house = db.select().from(houses).where(eq(houses.id, houseId)).get();
  if (!house) return { error: "This house no longer exists." };
  if (!cloudinaryReady()) return { error: "Connect Cloudinary first: add CLOUDINARY_URL to .env.local." };

  // Photo ids arrive in play order. Keep only this house's photos, no repeats.
  const owned = new Set(
    db.select({ id: photos.id }).from(photos).where(eq(photos.houseId, houseId)).all().map((p) => p.id),
  );
  const ids = [...new Set(formData.getAll("photo").map(Number))].filter((id) => owned.has(id));
  if (ids.length < MIN_PHOTOS) return { error: `Pick at least ${MIN_PHOTOS} photos.` };
  if (ids.length > MAX_PHOTOS) return { error: `Pick up to ${MAX_PHOTOS} photos. Short videos do better.` };

  const seconds = Number(formData.get("seconds"));
  if (!(SECONDS_CHOICES as readonly number[]).includes(seconds)) return { error: "Pick how long each photo shows." };
  const layout = String(formData.get("layout") ?? "") as VideoLayout;
  if (!videoLayouts.includes(layout)) return { error: "Pick how the photos fit the screen." };
  const title = cleanTitle(String(formData.get("title") ?? ""));

  const job = db
    .insert(schema.videos)
    .values({
      houseId,
      photoIds: ids,
      secondsPerPhoto: seconds,
      layout,
      title: title || null,
      status: "processing",
      createdAt: new Date(),
    })
    .returning({ id: schema.videos.id })
    .get();
  after(() => runVideo(job.id));
  revalidatePath(`/houses/${houseId}/video`);
  return { startedId: job.id };
}

export async function retryVideo(id: number) {
  const job = db.select().from(schema.videos).where(eq(schema.videos.id, id)).get();
  if (!job || job.status !== "failed") return;
  db.update(schema.videos)
    .set({ status: "processing", error: null, createdAt: new Date() })
    .where(eq(schema.videos.id, id))
    .run();
  after(() => runVideo(id));
  revalidatePath(`/houses/${job.houseId}/video`);
}

export async function deleteVideo(id: number): Promise<FormState> {
  const job = db.select().from(schema.videos).where(eq(schema.videos.id, id)).get();
  if (!job) return {};
  if (job.status === "processing") return { error: "Wait for this video to finish first." };
  if (job.resultPublicId) {
    try {
      await destroyVideo(job.resultPublicId);
    } catch {
      return { error: "Couldn't delete the video on Cloudinary. Try again." };
    }
  }
  db.delete(schema.videos).where(eq(schema.videos.id, id)).run();
  revalidatePath(`/houses/${job.houseId}/video`);
  return {};
}

