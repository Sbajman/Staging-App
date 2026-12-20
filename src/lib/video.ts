import "server-only";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Photo, VideoLayout } from "@/db/schema";
import { photoVideoUrl, saveVideoFromUrl, videoFolder, waitForDerived } from "@/lib/cloudinary";
import { errorMessage } from "@/lib/cleanup";

const { videos, photos } = schema;

export const MIN_PHOTOS = 2;
export const MAX_PHOTOS = 8;
export const SECONDS_CHOICES = [3, 4, 5] as const;
const FADE = 0.6;
const FPS = 30;

/** 1080×1920 when every photo is big enough, otherwise 720×1280 so small photos don't go soft. */
export function videoSize(list: Pick<Photo, "width" | "height">[]) {
  const smallest = Math.min(...list.map((p) => Math.min(p.width, p.height)));
  return smallest >= 1200 ? { w: 1080, h: 1920 } : { w: 720, h: 1280 };
}

/**
 * Camera move for the photo at position i. Moves alternate so the video
 * doesn't feel like one long zoom. "fill" crops the middle of the photo, so
 * it pans across the room; "fit" shows the whole photo, so it only zooms.
 */
function motion(i: number, layout: VideoLayout, seconds: number) {
  const base = `e_zoompan:du_${seconds};fps_${FPS}`;
  if (layout === "fit") {
    return i % 2 === 0 ? `${base};from_(zoom_1.0);to_(zoom_1.15)` : `${base};from_(zoom_1.15);to_(zoom_1.0)`;
  }
  switch (i % 4) {
    case 0:
      return `${base};from_(zoom_1.0);to_(zoom_1.25)`;
    case 1:
      return `${base};from_(g_west;zoom_1.3);to_(g_east;zoom_1.3)`;
    case 2:
      return `${base};from_(zoom_1.25);to_(zoom_1.0)`;
    default:
      return `${base};from_(g_east;zoom_1.3);to_(g_west;zoom_1.3)`;
  }
}

function frame(layout: VideoLayout, w: number, h: number) {
  return layout === "fill" ? `c_fill,h_${h},w_${w}` : `b_blurred:400:15,c_pad,h_${h},w_${w}`;
}

/** Keeps characters that are safe in a text overlay, e.g. "12 Maple Lane, Austin". */
export function cleanTitle(raw: string) {
  return raw
    .replace(/[^\p{L}\p{N} #.,'&\-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 48);
}

/** Text overlays need commas and slashes escaped twice. */
function textParam(s: string) {
  return encodeURIComponent(s).replace(/%2C/g, "%252C").replace(/'/g, "%27");
}

/** The whole video as one transformation on the first photo. Each later photo is spliced on with a fade. */
export function videoTransformation(opts: {
  publicIds: string[];
  layout: VideoLayout;
  seconds: number;
  title: string | null;
  size: { w: number; h: number };
}) {
  const { publicIds, layout, seconds, size } = opts;
  const fr = frame(layout, size.w, size.h);
  const parts = [motion(0, layout, seconds), fr];
  const title = opts.title ? cleanTitle(opts.title) : "";
  if (title) {
    const font = size.w >= 1080 ? 64 : 44;
    parts.push(
      `b_rgb:1b1c1fb3,co_white,l_text:Arial_${font}_bold:${textParam(`  ${title}  `)}`,
      `fl_layer_apply,g_south,y_${Math.round(size.h * 0.16)}`,
    );
  }
  publicIds.slice(1).forEach((id, i) => {
    parts.push(
      `fl_splice:transition_(name_fade;du_${FADE}),l_${id.replace(/\//g, ":")}`,
      motion(i + 1, layout, seconds),
      fr,
      "fl_layer_apply",
    );
  });
  return parts.join("/");
}

/** Renders one video on Cloudinary, waits for it, then stores it as a video asset. */
export async function runVideo(videoId: number) {
  const job = db.select().from(videos).where(eq(videos.id, videoId)).get();
  if (!job || job.status !== "processing") return;
  try {
    const rows = db.select().from(photos).where(inArray(photos.id, job.photoIds)).all();
    const byId = new Map(rows.map((p) => [p.id, p]));
    const list = job.photoIds.map((id) => byId.get(id)).filter((p): p is Photo => Boolean(p));
    if (list.length < MIN_PHOTOS) throw new Error("Some of the chosen photos were deleted. Pick the photos again.");
    const size = videoSize(list);
    const raw = videoTransformation({
      publicIds: list.map((p) => p.publicId),
      layout: job.layout,
      seconds: job.secondsPerPhoto,
      title: job.title,
      size,
    });
    const url = photoVideoUrl(list[0].publicId, raw);
    await waitForDerived(url, 300_000);
    const saved = await saveVideoFromUrl(url, videoFolder(job.houseId));
    db.update(videos)
      .set({ status: "done", resultPublicId: saved.publicId, width: saved.width, height: saved.height, duration: saved.duration, bytes: saved.bytes })
      .where(eq(videos.id, videoId))
      .run();
  } catch (e) {
    db.update(videos).set({ status: "failed", error: errorMessage(e) }).where(eq(videos.id, videoId)).run();
  }
}
