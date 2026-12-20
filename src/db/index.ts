import "server-only";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

const dbPath = path.resolve(/*turbopackIgnore: true*/ process.cwd(), process.env.DATABASE_PATH ?? "data/roomlight.db");
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

// One connection per server process. In dev, keep it across hot reloads.
const globalForDb = globalThis as unknown as { sqlite?: Database.Database };
const sqlite = globalForDb.sqlite ?? new Database(dbPath);
if (process.env.NODE_ENV !== "production") globalForDb.sqlite = sqlite;

sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");

// Small, idempotent schema setup so the MVP runs with no migration step.
// When we move to Postgres, switch to drizzle-kit migrations generated from schema.ts.
sqlite.exec(`
  CREATE TABLE IF NOT EXISTS houses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS photos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    house_id INTEGER NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    public_id TEXT NOT NULL UNIQUE,
    asset_id TEXT,
    width INTEGER NOT NULL,
    height INTEGER NOT NULL,
    format TEXT,
    bytes INTEGER,
    original_name TEXT,
    kind TEXT,
    kind_source TEXT,
    room TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS photos_house_idx ON photos(house_id);
  CREATE TABLE IF NOT EXISTS cleanups (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    items TEXT NOT NULL,
    remove_shadows INTEGER NOT NULL,
    status TEXT NOT NULL,
    error TEXT,
    result_public_id TEXT,
    width INTEGER,
    height INTEGER,
    saved_photo_id INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS cleanups_photo_idx ON cleanups(photo_id);
  CREATE TABLE IF NOT EXISTS stagings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    room TEXT NOT NULL,
    style TEXT NOT NULL,
    notes TEXT,
    model TEXT NOT NULL,
    seed INTEGER NOT NULL,
    status TEXT NOT NULL,
    error TEXT,
    task_id TEXT,
    result_public_id TEXT,
    width INTEGER,
    height INTEGER,
    credits_remaining INTEGER,
    saved_photo_id INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS stagings_photo_idx ON stagings(photo_id);
  CREATE TABLE IF NOT EXISTS twilights (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    photo_id INTEGER NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
    look TEXT NOT NULL,
    window_lights INTEGER NOT NULL,
    landscape_lights INTEGER NOT NULL,
    notes TEXT,
    model TEXT NOT NULL,
    seed INTEGER NOT NULL,
    status TEXT NOT NULL,
    error TEXT,
    task_id TEXT,
    result_public_id TEXT,
    width INTEGER,
    height INTEGER,
    credits_remaining INTEGER,
    saved_photo_id INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS twilights_photo_idx ON twilights(photo_id);
  CREATE TABLE IF NOT EXISTS videos (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    house_id INTEGER NOT NULL REFERENCES houses(id) ON DELETE CASCADE,
    photo_ids TEXT NOT NULL,
    seconds_per_photo INTEGER NOT NULL,
    layout TEXT NOT NULL,
    title TEXT,
    status TEXT NOT NULL,
    error TEXT,
    result_public_id TEXT,
    width INTEGER,
    height INTEGER,
    duration INTEGER,
    bytes INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS videos_house_idx ON videos(house_id);
`);

// Columns added after the first release. Add them to databases created earlier.
const photoColumns = sqlite.prepare("PRAGMA table_info(photos)").all() as { name: string }[];
if (!photoColumns.some((c) => c.name === "source_photo_id")) {
  sqlite.exec("ALTER TABLE photos ADD COLUMN source_photo_id INTEGER");
}

export const db = drizzle(sqlite, { schema });
export { schema };
