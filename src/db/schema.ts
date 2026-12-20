import { sqliteTable, text, integer } from "drizzle-orm/sqlite-core";

export const houses = sqliteTable("houses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  address: text("address"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const photoKinds = ["interior", "exterior"] as const;
export type PhotoKind = (typeof photoKinds)[number];

export const rooms = [
  "living-room",
  "kitchen",
  "dining-room",
  "bedroom",
  "bathroom",
  "office",
  "other",
] as const;
export type Room = (typeof rooms)[number];

export const photos = sqliteTable("photos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  houseId: integer("house_id")
    .notNull()
    .references(() => houses.id, { onDelete: "cascade" }),
  publicId: text("public_id").notNull().unique(),
  assetId: text("asset_id"),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  format: text("format"),
  bytes: integer("bytes"),
  originalName: text("original_name"),
  kind: text("kind", { enum: photoKinds }),
  kindSource: text("kind_source", { enum: ["auto", "manual"] }),
  room: text("room", { enum: rooms }),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export type House = typeof houses.$inferSelect;
export type Photo = typeof photos.$inferSelect;
