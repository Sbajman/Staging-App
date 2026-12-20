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

- **Landing page** at `/` sells the product with sample before/after photos from the test listing. The app itself starts at `/houses`.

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
- **Stage a room:** on any interior photo, pick the room type and a style (modern,
  Scandinavian, mid-century, coastal, farmhouse, industrial, luxury), optionally add
  a note, and press Stage room. The app calls Cloudinary's image generation API
  (`/v2/generate/<cloud>/image_to_image`) with `flux-2-pro-edit` at the photo's exact
  aspect ratio (long edge capped at 2048 px), so the before/after lines up. Each run
  uses 10 image credits and takes 20 to 60 seconds. "Try another version" reruns it
  with a new seed. Works best on an empty room, so clean up first if needed.
- **Day to dusk:** on any exterior photo, pick Golden hour, Dusk or Night, choose
  whether windows and porch/garden lights glow, and press Change time of day. Same
  model and size handling as staging; the prompt changes only the sky and lighting.
  10 image credits per run.
- **Clean up a photo:** open any photo and pick what to remove (TV, bar stools,
  clutter, cars...) or type your own. Cloudinary's generative remove (`e_gen_remove`)
  makes a cleaned copy in 10 to 60 seconds, using 50 transformations per run. Compare
  it with the before/after slider, then add it to the house as its own photo (it keeps
  the room and links back to the original), download it, or discard it. The original
  photo is never changed.
- **Listing videos:** from a house, open **Listing videos**, pick 2 to 8 photos
  (staged and dusk versions are picked first), set the order, 3 to 5 seconds per
  photo, and whether photos fill the 9:16 screen (with a slow zoom or pan) or show
  whole on a blurred background. Optional text, such as the address, shows on the
  first photo. Cloudinary renders it with `e_zoompan` and `fl_splice` fades in one
  URL, and the app saves it as a video asset in `roomlight/houses/<id>/videos`.
  Output is 1080×1920 when every photo is at least 1200 px on its short side,
  otherwise 720×1280. Uses ordinary transformations, no image credits.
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
| `src/app/houses/[id]/photos/[photoId]/page.tsx` | One photo: cleanup tool and its results |
| `src/lib/staging.ts` | Staging prompt, output size, and the Cloudinary generation calls |
| `src/lib/twilight.ts` | Day-to-dusk prompt and job runner |
| `src/lib/cleanup.ts` | Runs a cleanup in the background and stores the result |
| `src/lib/cloudinary.ts` | Everything that talks to Cloudinary |
| `src/db/` | SQLite schema and connection |
