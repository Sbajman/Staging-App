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
  /** Set when this photo is an edited version (e.g. cleaned up) of another photo. */
  sourcePhotoId: integer("source_photo_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const cleanups = sqliteTable("cleanups", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  photoId: integer("photo_id")
    .notNull()
    .references(() => photos.id, { onDelete: "cascade" }),
  /** What the agent asked to remove, e.g. ["TV", "bar stools"]. JSON array. */
  items: text("items", { mode: "json" }).$type<string[]>().notNull(),
  removeShadows: integer("remove_shadows", { mode: "boolean" }).notNull(),
  status: text("status", { enum: ["processing", "done", "failed"] }).notNull(),
  error: text("error"),
  /** The cleaned image, stored as its own Cloudinary asset once ready. */
  resultPublicId: text("result_public_id"),
  width: integer("width"),
  height: integer("height"),
  /** The house photo created from this result, if the agent added it. */
  savedPhotoId: integer("saved_photo_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const stagingStyles = [
  "modern",
  "scandinavian",
  "mid-century",
  "coastal",
  "farmhouse",
  "industrial",
  "luxury",
] as const;
export type StagingStyle = (typeof stagingStyles)[number];

export const stagings = sqliteTable("stagings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  photoId: integer("photo_id")
    .notNull()
    .references(() => photos.id, { onDelete: "cascade" }),
  room: text("room", { enum: rooms }).notNull(),
  style: text("style", { enum: stagingStyles }).notNull(),
  notes: text("notes"),
  model: text("model").notNull(),
  seed: integer("seed").notNull(),
  status: text("status", { enum: ["processing", "done", "failed"] }).notNull(),
  error: text("error"),
  taskId: text("task_id"),
  resultPublicId: text("result_public_id"),
  width: integer("width"),
  height: integer("height"),
  /** Credits left on the Cloudinary plan after this run, as Cloudinary reported it. */
  creditsRemaining: integer("credits_remaining"),
  savedPhotoId: integer("saved_photo_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const twilightLooks = ["golden-hour", "dusk", "night"] as const;
export type TwilightLook = (typeof twilightLooks)[number];

export const twilights = sqliteTable("twilights", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  photoId: integer("photo_id")
    .notNull()
    .references(() => photos.id, { onDelete: "cascade" }),
  look: text("look", { enum: twilightLooks }).notNull(),
  windowLights: integer("window_lights", { mode: "boolean" }).notNull(),
  landscapeLights: integer("landscape_lights", { mode: "boolean" }).notNull(),
  notes: text("notes"),
  model: text("model").notNull(),
  seed: integer("seed").notNull(),
  status: text("status", { enum: ["processing", "done", "failed"] }).notNull(),
  error: text("error"),
  taskId: text("task_id"),
  resultPublicId: text("result_public_id"),
  width: integer("width"),
  height: integer("height"),
  creditsRemaining: integer("credits_remaining"),
  savedPhotoId: integer("saved_photo_id"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export const videoLayouts = ["fill", "fit"] as const;
export type VideoLayout = (typeof videoLayouts)[number];

/** A short vertical (9:16) listing video made from a house's photos. */
export const videos = sqliteTable("videos", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  houseId: integer("house_id")
    .notNull()
    .references(() => houses.id, { onDelete: "cascade" }),
  /** Photo ids in the order they play. JSON array. */
  photoIds: text("photo_ids", { mode: "json" }).$type<number[]>().notNull(),
  secondsPerPhoto: integer("seconds_per_photo").notNull(),
  /** fill: photo fills the screen and pans. fit: whole photo on a blurred backdrop. */
  layout: text("layout", { enum: videoLayouts }).notNull(),
  /** Text shown over the first photo, e.g. the address. */
  title: text("title"),
  status: text("status", { enum: ["processing", "done", "failed"] }).notNull(),
  error: text("error"),
  resultPublicId: text("result_public_id"),
  width: integer("width"),
  height: integer("height"),
  duration: integer("duration"),
  bytes: integer("bytes"),
  createdAt: integer("created_at", { mode: "timestamp" }).notNull(),
});

export type House = typeof houses.$inferSelect;
export type Photo = typeof photos.$inferSelect;
export type Cleanup = typeof cleanups.$inferSelect;
export type Staging = typeof stagings.$inferSelect;
export type Twilight = typeof twilights.$inferSelect;
export type Video = typeof videos.$inferSelect;
