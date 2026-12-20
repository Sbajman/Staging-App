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
