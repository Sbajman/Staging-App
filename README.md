# Roomlight

Upload a house's listing photos to Cloudinary, mark each one interior or exterior,
and browse them by room. This is the first slice of an AI virtual staging app;
no AI edits run yet.

## Run it

You need Node 22 or newer.

```sh
npm install
cp .env.example .env.local   # then paste your CLOUDINARY_URL into it
npm run dev
```

Open http://localhost:3000.

`CLOUDINARY_URL` is in the Cloudinary console under **Settings > API Keys**
("API environment variable"). It looks like `cloudinary://<key>:<secret>@<cloud_name>`.
Without it the app still opens, but uploads are switched off.

## What it does

- **Houses:** add a house with a name and optional address.
- **Upload:** drag in photos or pick them. Files go straight from the browser to
  Cloudinary (signed uploads into `roomlight/houses/<id>/originals`), so they never
  pass through the app server. The server checks Cloudinary's signature before saving.
- **Interior or exterior:** each photo has a one-click toggle. Interior photos get a
  room (living room, kitchen, bedroom...). Picking a room also marks it interior.
- **Automatic sorting:** after upload, the app asks Cloudinary's Analyze API
  (AI Vision tagging) whether the photo is inside or outside. That needs the
  AI Vision add-on on your Cloudinary account. Without it, photos land in
  "Not sorted" and you mark them by hand.
- **Gallery per room:** the left menu shows All, Not sorted, Exterior, Interior and
  each room that has photos. Each view has its own URL, e.g. `/houses/1?view=kitchen`.
- **Remove photo:** deletes the photo from Cloudinary and the house, after a confirm step.

## How it's built

- Next.js 16 (App Router, Cache Components), React 19, TypeScript
- Cloudinary Node SDK for signing, delivery URLs (`f_auto`, `q_auto`) and deletes
- SQLite in `data/roomlight.db` through Drizzle ORM. Tables are created on first run.
  To move to Postgres later, switch the Drizzle driver and generate migrations from
  `src/db/schema.ts` with drizzle-kit.
- Type: Figtree (SIL Open Font License, see `src/app/fonts/OFL.txt`). Layout and
  copy follow the Taste design and copywriting skills.

| Path | What's there |
| --- | --- |
| `src/app/page.tsx` | Houses list and the add-house form |
| `src/app/houses/[id]/page.tsx` | One house: uploader, room views, gallery |
| `src/app/api/houses/[id]/sign` | Signs a browser upload |
| `src/app/api/houses/[id]/photos` | Verifies and saves an upload, then tries to sort it |
| `src/lib/actions.ts` | Server actions: add house, set type, set room, remove photo |
| `src/lib/cloudinary.ts` | Everything that talks to Cloudinary |
| `src/db/` | SQLite schema and connection |
