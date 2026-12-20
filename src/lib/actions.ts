"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { photoKinds, rooms, type PhotoKind, type Room } from "@/db/schema";
import { destroyAsset } from "@/lib/cloudinary";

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
