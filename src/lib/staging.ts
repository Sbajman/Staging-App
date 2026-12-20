import "server-only";
import { v2 as cloudinary } from "cloudinary";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Room, StagingStyle } from "@/db/schema";
import { imageUrl } from "@/lib/cloudinary";

const { stagings, photos } = schema;

/** The model that kept the camera framing on real listing photos in our tests (10 credits per image). */
export const STAGING_MODEL = "flux-2-pro-edit";

const roomWords: Record<Room, string> = {
  "living-room": "living room",
  kitchen: "kitchen",
  "dining-room": "dining room",
  bedroom: "bedroom",
  bathroom: "bathroom",
  office: "home office",
  other: "room",
};

const styleWords: Record<StagingStyle, string> = {
  modern: "modern furniture with clean lines, neutral fabrics, matte black and light oak accents",
  scandinavian: "Scandinavian furniture in pale wood, white and soft grey textiles, simple shapes, a few green plants",
  "mid-century": "mid-century modern furniture in walnut, tapered legs, mustard and teal accents",
  coastal: "relaxed coastal furniture in white and sand tones, linen, rattan and light blue accents",
  farmhouse: "modern farmhouse furniture in warm wood, cream textiles, black metal details",
  industrial: "industrial furniture in leather, dark metal and reclaimed wood, warm lighting",
  luxury: "high-end furniture in velvet, marble and brass, layered lighting and art",
};

const roomFurniture: Record<Room, string> = {
  "living-room": "a sofa, armchairs, a coffee table, a rug, lamps and wall art",
  kitchen: "bar stools, a few counter accessories and a fruit bowl; keep all cabinets and appliances as they are",
  "dining-room": "a dining table with chairs, a pendant-friendly centerpiece and a rug",
  bedroom: "a made bed with bedding, nightstands with lamps, a rug and wall art",
  bathroom: "towels, a bath mat, a plant and a few toiletries; keep all fixtures as they are",
  office: "a desk, an office chair, shelving, a lamp and a rug",
  other: "furniture and decor that suit the space",
};

export function stagingPrompt(room: Room, style: StagingStyle, notes?: string | null) {
  return [
    `Photo [1] is a real estate listing photo of an empty ${roomWords[room]}.`,
    `Keep the exact camera angle, framing, perspective, walls, windows, doors, floors, ceiling, lighting fixtures and built-in features. Do not move, resize or repaint anything that is already there.`,
    `Only add ${roomFurniture[room]}, in ${styleWords[style]}.`,
    `Furniture must sit on the floor at a realistic scale and must not block doors or windows.`,
    notes ? `Also: ${notes}.` : "",
    `Photorealistic, natural daylight, professional real estate photography.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Output size with the photo's exact aspect ratio, capped at 2048 px on the long edge. */
export function outputSize(width: number, height: number) {
  const scale = Math.min(1, 2048 / Math.max(width, height));
  const round = (n: number) => Math.max(16, Math.round((n * scale) / 16) * 16);
  return { width: round(width), height: round(height) };
}

function creds() {
  const c = cloudinary.config();
  if (!c.cloud_name || !c.api_key || !c.api_secret) throw new Error("CLOUDINARY_URL is missing.");
  return {
    base: `https://api.cloudinary.com/v2/generate/${c.cloud_name}`,
    auth: "Basic " + Buffer.from(`${c.api_key}:${c.api_secret}`).toString("base64"),
  };
}

type Asset = {
  width?: number;
  height?: number;
  storage?: { public_id?: string; asset_id?: string; secure_url?: string };
};
type GenResponse = {
  data?: { status?: string; task_id?: string; assets?: Asset[]; result?: { assets?: Asset[] }; error?: { message?: string } };
  limits?: { addons_quota?: { remaining?: number; type?: string }[] };
  error?: { message?: string };
};

async function call(path: string, init?: RequestInit): Promise<GenResponse> {
  const { base, auth } = creds();
  const res = await fetch(`${base}${path}`, {
    ...init,
    headers: { "Content-Type": "application/json", Authorization: auth, ...init?.headers },
    signal: AbortSignal.timeout(120_000),
  });
  const body = (await res.json().catch(() => ({}))) as GenResponse;
  if (!res.ok) {
    const msg = body.error?.message ?? body.data?.error?.message ?? `Cloudinary answered ${res.status}`;
    if (res.status === 402 || /quota|credit/i.test(msg)) {
      throw new Error(`Out of image generation credits on your Cloudinary plan. ${msg}`);
    }
    throw new Error(msg);
  }
  return body;
}

const firstAsset = (b: GenResponse) => b.data?.assets?.[0] ?? b.data?.result?.assets?.[0];
const remaining = (b: GenResponse) => b.limits?.addons_quota?.find((q) => typeof q.remaining === "number")?.remaining;

export type Generated = { publicId: string; width: number; height: number; credits: number | null };

/**
 * Edits a house photo with Cloudinary image generation (image_to_image) and waits for the result.
 * The output keeps the photo's aspect ratio so before/after views line up.
 */
export async function generateFromPhoto(opts: {
  photo: { id: number; houseId: number; publicId: string; assetId: string | null; width: number; height: number };
  prompt: string;
  model: string;
  seed: number;
  publicId: string;
  onTask?: (taskId: string) => void;
}): Promise<Generated> {
  const { photo } = opts;
  const size = outputSize(photo.width, photo.height);
  const reference = photo.assetId
    ? { source_type: "managed_asset", asset_id: photo.assetId }
    : { source_type: "url", url: imageUrl(photo.publicId, 2048) };

  const started = await call("/image_to_image", {
    method: "POST",
    body: JSON.stringify({
      prompt: opts.prompt,
      reference_images: [reference],
      model: { id: opts.model },
      image_size: size,
      seed: opts.seed,
      format: "jpeg",
      async: true,
      target: { target_type: "managed_asset", public_id: opts.publicId },
    }),
  });

  let asset = firstAsset(started);
  let credits = remaining(started);
  const taskId = started.data?.task_id;
  if (taskId) opts.onTask?.(taskId);

  // Async: poll the task until it finishes (usually 20 to 60 seconds).
  const deadline = Date.now() + 5 * 60_000;
  while (!asset && taskId && Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 4000));
    const t = await call(`/tasks/${taskId}`);
    credits = remaining(t) ?? credits;
    const status = t.data?.status;
    if (status === "failed" || status === "error") {
      throw new Error(t.data?.error?.message ?? "Cloudinary couldn't generate this image.");
    }
    asset = firstAsset(t);
  }
  if (!asset?.storage?.public_id) throw new Error("Cloudinary took too long. Try again.");
  return {
    publicId: asset.storage.public_id,
    width: asset.width ?? size.width,
    height: asset.height ?? size.height,
    credits: credits ?? null,
  };
}

export function errorText(e: unknown) {
  return (e instanceof Error ? e.message : String(e)).slice(0, 300);
}

/** Runs one staging job and records the result. */
export async function runStaging(stagingId: number) {
  const job = db.select().from(stagings).where(eq(stagings.id, stagingId)).get();
  if (!job || job.status !== "processing") return;
  const photo = db.select().from(photos).where(eq(photos.id, job.photoId)).get();
  if (!photo) return;
  try {
    const r = await generateFromPhoto({
      photo,
      prompt: stagingPrompt(job.room, job.style, job.notes),
      model: job.model,
      seed: job.seed,
      publicId: `roomlight/houses/${photo.houseId}/staged/${photo.id}-${job.id}`,
      onTask: (taskId) => db.update(stagings).set({ taskId }).where(eq(stagings.id, job.id)).run(),
    });
    db.update(stagings)
      .set({ status: "done", resultPublicId: r.publicId, width: r.width, height: r.height, creditsRemaining: r.credits })
      .where(eq(stagings.id, job.id))
      .run();
  } catch (e) {
    db.update(stagings).set({ status: "failed", error: errorText(e) }).where(eq(stagings.id, job.id)).run();
  }
}
