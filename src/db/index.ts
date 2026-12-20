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
`);

export const db = drizzle(sqlite, { schema });
export { schema };
