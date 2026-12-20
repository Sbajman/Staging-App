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
