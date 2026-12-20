import "server-only";
import { connection } from "next/server";
import { and, asc, desc, eq, lt, sql } from "drizzle-orm";
import { db, schema } from "@/db";

const { houses, photos } = schema;

export async function listHouses() {
  await connection();
  return db
    .select({
      id: houses.id,
      name: houses.name,
      address: houses.address,
      createdAt: houses.createdAt,
      photoCount: sql<number>`(select count(*) from photos p where p.house_id = "houses"."id")`,
      coverPublicId: sql<string | null>`(select p.public_id from photos p where p.house_id = "houses"."id" order by case p.kind when 'exterior' then 0 else 1 end, p.id limit 1)`,
    })
    .from(houses)
    .orderBy(desc(houses.createdAt))
    .all();
}

export async function getHouse(id: number) {
  await connection();
  return db.select().from(houses).where(eq(houses.id, id)).get() ?? null;
}

export async function listPhotos(houseId: number) {
  await connection();
  return db.select().from(photos).where(eq(photos.houseId, houseId)).orderBy(asc(photos.id)).all();
}

export async function getPhoto(id: number) {
  await connection();
  return db.select().from(photos).where(eq(photos.id, id)).get() ?? null;
}

export async function listStagings(photoId: number) {
  await connection();
  db.update(schema.stagings)
    .set({ status: "failed", error: "Stopped before it finished. Try again." })
    .where(
      and(
        eq(schema.stagings.photoId, photoId),
        eq(schema.stagings.status, "processing"),
        lt(schema.stagings.createdAt, new Date(Date.now() - 6 * 60_000)),
      ),
    )
    .run();
  return db.select().from(schema.stagings).where(eq(schema.stagings.photoId, photoId)).orderBy(desc(schema.stagings.id)).all();
}

export async function listTwilights(photoId: number) {
  await connection();
  db.update(schema.twilights)
    .set({ status: "failed", error: "Stopped before it finished. Try again." })
    .where(
      and(
        eq(schema.twilights.photoId, photoId),
        eq(schema.twilights.status, "processing"),
        lt(schema.twilights.createdAt, new Date(Date.now() - 6 * 60_000)),
      ),
    )
    .run();
  return db.select().from(schema.twilights).where(eq(schema.twilights.photoId, photoId)).orderBy(desc(schema.twilights.id)).all();
}

export async function listVideos(houseId: number) {
  await connection();
  db.update(schema.videos)
    .set({ status: "failed", error: "Stopped before it finished. Try again." })
    .where(
      and(
        eq(schema.videos.houseId, houseId),
        eq(schema.videos.status, "processing"),
        lt(schema.videos.createdAt, new Date(Date.now() - 8 * 60_000)),
      ),
    )
    .run();
  return db.select().from(schema.videos).where(eq(schema.videos.houseId, houseId)).orderBy(desc(schema.videos.id)).all();
}

/** Latest image credit balance Cloudinary reported, from staging or dusk runs. */
export async function latestCredits() {
  await connection();
  const row = db
    .get<{ n: number } | undefined>(
      sql`select credits_remaining as n from (
            select credits_remaining, created_at from stagings where credits_remaining is not null
            union all
            select credits_remaining, created_at from twilights where credits_remaining is not null
          ) order by created_at desc limit 1`,
    );
  return row ?? null;
}

export async function listCleanups(photoId: number) {
  await connection();
  // A job still "processing" after 5 minutes was lost (e.g. the dev server restarted).
  db.update(schema.cleanups)
    .set({ status: "failed", error: "Stopped before it finished. Try again." })
    .where(
      and(
        eq(schema.cleanups.photoId, photoId),
        eq(schema.cleanups.status, "processing"),
        lt(schema.cleanups.createdAt, new Date(Date.now() - 5 * 60_000)),
      ),
    )
    .run();
  return db
    .select()
    .from(schema.cleanups)
    .where(eq(schema.cleanups.photoId, photoId))
    .orderBy(desc(schema.cleanups.id))
    .all();
}
