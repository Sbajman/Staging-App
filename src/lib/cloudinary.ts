import "server-only";
import { v2 as cloudinary } from "cloudinary";
import type { PhotoKind } from "@/db/schema";

// The SDK reads CLOUDINARY_URL from the environment.
cloudinary.config({ secure: true });

export function cloudinaryReady() {
  const c = cloudinary.config();
  return Boolean(c.cloud_name && c.api_key && c.api_secret);
}

function creds() {
  const c = cloudinary.config();
  if (!c.cloud_name || !c.api_key || !c.api_secret) {
    throw new Error("CLOUDINARY_URL is missing. Add it to .env.local and restart the app.");
  }
  return { cloudName: c.cloud_name, apiKey: c.api_key, apiSecret: c.api_secret };
}

export function houseFolder(houseId: number) {
  return `roomlight/houses/${houseId}/originals`;
}

/** Parameters the browser needs to upload one file straight to Cloudinary. */
export function signUpload(houseId: number) {
  const { cloudName, apiKey, apiSecret } = creds();
  const timestamp = Math.round(Date.now() / 1000);
  const params = { folder: houseFolder(houseId), timestamp };
  const signature = cloudinary.utils.api_sign_request(params, apiSecret);
  return { cloudName, apiKey, timestamp, signature, folder: params.folder };
}

/** Checks that an upload response really came from Cloudinary for our account. */
export function verifyUpload(publicId: string, version: number | string, signature: string) {
  const { apiSecret } = creds();
  const expected = cloudinary.utils.api_sign_request({ public_id: publicId, version }, apiSecret);
  return expected === signature;
}

export async function destroyAsset(publicId: string) {
  creds();
  await cloudinary.uploader.destroy(publicId, { invalidate: true });
}

/** Delivery URL with automatic format and quality, limited to a width. */
export function imageUrl(publicId: string, width: number) {
  return cloudinary.url(publicId, {
    transformation: [{ width, crop: "limit", fetch_format: "auto", quality: "auto" }],
  });
}

export function originalUrl(publicId: string) {
  return cloudinary.url(publicId, { flags: "attachment" });
}

// ---------------------------------------------------------------------------
// Interior / exterior detection.
// Uses Cloudinary's Analyze API (AI Vision tagging). It needs the AI Vision
// add-on on the Cloudinary account. Without it, the call fails and we return
// null, so the photo waits for the agent to mark it by hand.
// ---------------------------------------------------------------------------

let analysisUnavailableUntil = 0;

export async function detectKind(assetId: string): Promise<PhotoKind | null> {
  if (Date.now() < analysisUnavailableUntil) return null;
  const { cloudName, apiKey, apiSecret } = creds();
  try {
    const res = await fetch(
      `https://api.cloudinary.com/v2/analysis/${cloudName}/analyze/ai_vision_tagging`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Basic " + Buffer.from(`${apiKey}:${apiSecret}`).toString("base64"),
        },
        body: JSON.stringify({
          source: { asset_id: assetId },
          tag_definitions: [
            { name: "interior", description: "A photo taken inside a home: a room, hallway or interior space." },
            { name: "exterior", description: "A photo taken outside a home: the facade, yard, garden, pool, street view or aerial view." },
          ],
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!res.ok) {
      // 401/403 here means the add-on is not enabled. Stop asking for an hour.
      if (res.status === 401 || res.status === 403) analysisUnavailableUntil = Date.now() + 3_600_000;
      return null;
    }
    const body = JSON.stringify(await res.json()).toLowerCase();
    const hasInterior = body.includes('"interior"');
    const hasExterior = body.includes('"exterior"');
    if (hasInterior === hasExterior) return null;
    return hasInterior ? "interior" : "exterior";
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Cleanup: Cloudinary generative remove (e_gen_remove).
// Each run costs 50 transformations on the Cloudinary plan.
// ---------------------------------------------------------------------------

/** Keeps only characters that are safe inside a gen_remove prompt. */
export function cleanItem(raw: string) {
  return raw
    .replace(/[^\p{L}\p{N} '\-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 40);
}

export function removeTransformation(items: string[], removeShadows: boolean) {
  const prompts = items.map((i) => encodeURIComponent(cleanItem(i))).filter(Boolean);
  const prompt = prompts.length === 1 ? `prompt_${prompts[0]}` : `prompt_(${prompts.join(";")})`;
  return `e_gen_remove:${prompt};multiple_true${removeShadows ? ";remove-shadow_true" : ""}`;
}

/** Signed URL of the photo with the items removed. Signing stops others from running paid edits on our account. */
export function removeUrl(publicId: string, items: string[], removeShadows: boolean) {
  creds();
  return cloudinary.url(publicId, {
    sign_url: true,
    transformation: [{ raw_transformation: removeTransformation(items, removeShadows) }],
  });
}

/**
 * Asks Cloudinary for the cleaned image and waits until it is ready.
 * Cloudinary answers 423 while it is still generating.
 */
export async function waitForDerived(url: string, timeoutMs = 180_000) {
  const started = Date.now();
  let wait = 2_000;
  while (Date.now() - started < timeoutMs) {
    const res = await fetch(url, { signal: AbortSignal.timeout(90_000) });
    await res.body?.cancel();
    if (res.ok) return;
    if (res.status !== 423) {
      const reason = res.headers.get("x-cld-error") ?? `Cloudinary answered ${res.status}`;
      throw new Error(reason);
    }
    await new Promise((r) => setTimeout(r, wait));
    wait = Math.min(wait * 1.5, 10_000);
  }
  throw new Error("Cloudinary took too long. Try again.");
}

/** Stores an image from a URL as its own asset, so thumbnails don't re-run the AI edit. */
export async function saveFromUrl(url: string, folder: string) {
  creds();
  const r = await cloudinary.uploader.upload(url, { folder, resource_type: "image" });
  return { publicId: r.public_id, assetId: r.asset_id, width: r.width, height: r.height, format: r.format, bytes: r.bytes };
}

export function cleanupFolder(houseId: number) {
  return `roomlight/houses/${houseId}/cleanups`;
}

// ---------------------------------------------------------------------------
// Listing videos. Built from photos with Cloudinary's zoom-and-pan effect
// (e_zoompan) and joined with fades (fl_splice). These are ordinary
// transformations: no image-generation credits.
// ---------------------------------------------------------------------------

/**
 * URL that renders `raw` on an image and delivers it as an MP4. Not signed:
 * it only uses standard transformations (no paid AI), and this exact URL
 * shape was tested against the account.
 */
export function photoVideoUrl(basePublicId: string, raw: string) {
  creds();
  return cloudinary.url(basePublicId, {
    resource_type: "image",
    format: "mp4",
    transformation: [{ raw_transformation: raw }],
  });
}

/** Stores a rendered video as its own asset, so playback and downloads are instant. */
export async function saveVideoFromUrl(url: string, folder: string) {
  creds();
  const r = await cloudinary.uploader.upload(url, { folder, resource_type: "video" });
  return {
    publicId: r.public_id,
    width: r.width as number,
    height: r.height as number,
    duration: Math.round(Number(r.duration ?? 0)),
    bytes: r.bytes as number,
  };
}

export async function destroyVideo(publicId: string) {
  creds();
  await cloudinary.uploader.destroy(publicId, { resource_type: "video", invalidate: true });
}

export function videoFolder(houseId: number) {
  return `roomlight/houses/${houseId}/videos`;
}

export function videoPlayUrl(publicId: string) {
  return cloudinary.url(publicId, { resource_type: "video", format: "mp4", transformation: [{ quality: "auto" }] });
}

export function videoPosterUrl(publicId: string) {
  return cloudinary.url(publicId, {
    resource_type: "video",
    format: "jpg",
    // The account serves video for .jpg here unless the format is set explicitly.
    transformation: [{ start_offset: "1", width: 540, crop: "limit" }, { fetch_format: "jpg" }],
  });
}

/** The untouched MP4 as a download, named after the house. */
export function videoDownloadUrl(publicId: string, fileName: string) {
  const safe = fileName.replace(/[^A-Za-z0-9-]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "listing-video";
  return cloudinary.url(publicId, { resource_type: "video", format: "mp4", flags: `attachment:${safe}` });
}
