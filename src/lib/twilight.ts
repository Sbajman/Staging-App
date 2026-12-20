import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { TwilightLook } from "@/db/schema";
import { errorText, generateFromPhoto } from "@/lib/staging";

const { twilights, photos } = schema;

export const TWILIGHT_MODEL = "flux-2-pro-edit";

const lookWords: Record<TwilightLook, string> = {
  "golden-hour":
    "late golden hour, about 20 minutes before sunset: low warm sunlight, long soft shadows, a clear sky fading from pale blue to warm peach near the horizon",
  dusk:
    "classic real estate twilight, about 15 minutes after sunset: a deep blue sky blending to soft orange and pink at the horizon, no direct sunlight, gentle even light on the facade",
  night:
    "early night: a dark navy sky with a faint glow at the horizon, the facade lit only by its own lights",
};

export function twilightPrompt(look: TwilightLook, windowLights: boolean, landscapeLights: boolean, notes?: string | null) {
  return [
    `Photo [1] is a real estate listing photo of a home exterior taken in daytime.`,
    `Re-light it as ${lookWords[look]}.`,
    `Keep the exact camera angle, framing and perspective. Keep the building, roof, windows, doors, driveway, trees, lawn and every other object exactly where and how they are. Change only the sky and the lighting.`,
    windowLights ? `Every window glows with warm interior light, as if all the lights inside are on.` : `Keep the windows as they are, without added interior light.`,
    landscapeLights ? `Turn on the porch lights, wall sconces, path lights and landscape uplights, with soft warm pools of light.` : "",
    notes ? `Also: ${notes}.` : "",
    `Photorealistic, professional twilight real estate photography, no lens flare, no people, no text.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/** Runs one day-to-dusk job and records the result. */
export async function runTwilight(twilightId: number) {
  const job = db.select().from(twilights).where(eq(twilights.id, twilightId)).get();
  if (!job || job.status !== "processing") return;
  const photo = db.select().from(photos).where(eq(photos.id, job.photoId)).get();
  if (!photo) return;
  try {
    const r = await generateFromPhoto({
      photo,
      prompt: twilightPrompt(job.look, job.windowLights, job.landscapeLights, job.notes),
      model: job.model,
      seed: job.seed,
      publicId: `roomlight/houses/${photo.houseId}/twilight/${photo.id}-${job.id}`,
      onTask: (taskId) => db.update(twilights).set({ taskId }).where(eq(twilights.id, job.id)).run(),
    });
    db.update(twilights)
      .set({ status: "done", resultPublicId: r.publicId, width: r.width, height: r.height, creditsRemaining: r.credits })
      .where(eq(twilights.id, job.id))
      .run();
  } catch (e) {
    db.update(twilights).set({ status: "failed", error: errorText(e) }).where(eq(twilights.id, job.id)).run();
  }
}
