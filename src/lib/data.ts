import "server-only";
import { connection } from "next/server";
import { asc, desc, eq, sql } from "drizzle-orm";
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
