import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getHouse, listPhotos } from "@/lib/data";
import { cloudinaryReady, imageUrl } from "@/lib/cloudinary";
import { rooms, type Photo, type Room } from "@/db/schema";
import { roomLabels, viewLabel, type View } from "@/lib/labels";
import { Uploader } from "@/components/Uploader";
import { PhotoControls } from "@/components/PhotoControls";
import { SetupNote } from "@/components/SetupNote";

export async function generateMetadata({ params }: PageProps<"/houses/[id]">): Promise<Metadata> {
  const { id } = await params;
  const house = await getHouse(Number(id));
  return { title: house?.name ?? "House" };
}

export default function HousePage(props: PageProps<"/houses/[id]">) {
  return (
    <main className="page">
      <Suspense fallback={<p className="empty-state">Loading photos…</p>}>
        <HouseWorkspace {...props} />
      </Suspense>
    </main>
  );
}

function matches(photo: Photo, view: View) {
  if (view === "all") return true;
  if (view === "unsorted") return !photo.kind;
  if (view === "exterior") return photo.kind === "exterior";
  if (view === "interior") return photo.kind === "interior";
  return photo.kind === "interior" && photo.room === view;
}

function parseView(raw: string | string[] | undefined): View {
  const v = Array.isArray(raw) ? raw[0] : raw;
  if (v === "unsorted" || v === "exterior" || v === "interior") return v;
  if (v && (rooms as readonly string[]).includes(v)) return v as Room;
  return "all";
}

async function HouseWorkspace({ params, searchParams }: PageProps<"/houses/[id]">) {
  const { id } = await params;
  const house = await getHouse(Number(id));
  if (!house) notFound();
  const view = parseView((await searchParams).view);
  const photos = await listPhotos(house.id);
  const ready = cloudinaryReady();

  const count = (v: View) => photos.filter((p) => matches(p, v)).length;
  const shown = photos.filter((p) => matches(p, view));
  const unsorted = count("unsorted");
  const interiorNoRoom = photos.filter((p) => p.kind === "interior" && !p.room).length;
  const roomViews = rooms.filter((r) => count(r) > 0);
  const href = (v: View) => (v === "all" ? `/houses/${house.id}` : `/houses/${house.id}?view=${v}`);

  const link = (v: View, label = viewLabel(v)) => (
    <Link key={v} href={href(v)} className="view-link" aria-current={view === v ? "page" : undefined}>
      <span>{label}</span>
      <span className="n">{count(v)}</span>
    </Link>
  );

  return (
    <>
      <h1 className="page-title">{house.name}</h1>
      <p className="lead">
        {house.address ? `${house.address} · ` : ""}
        {photos.length} {photos.length === 1 ? "photo" : "photos"}
        {unsorted > 0 && `, ${unsorted} not sorted yet`}
      </p>
      {!ready && <SetupNote />}

      <div className="workspace">
        <nav className="views" aria-label="Photo views">
          <h2>House</h2>
          {link("all")}
          {unsorted > 0 && link("unsorted")}
          {link("exterior")}
          {link("interior", "Interior")}
          {(roomViews.length > 0 || interiorNoRoom > 0) && <h2>Rooms</h2>}
          {roomViews.map((r) => link(r))}
          <h2>Share</h2>
          <Link href={`/houses/${house.id}/video`} className="view-link">
            <span>Listing videos</span>
          </Link>
        </nav>

        <div>
          <Uploader houseId={house.id} enabled={ready} />

          <div className="gallery-head">
            <h2>{viewLabel(view)}</h2>
            <p>
              {shown.length} {shown.length === 1 ? "photo" : "photos"}
              {view === "interior" && interiorNoRoom > 0 && `, ${interiorNoRoom} without a room`}
            </p>
          </div>

          {shown.length === 0 ? (
            <p className="empty-state">
              {photos.length === 0
                ? "No photos yet. Upload the listing photos for this house to get started."
                : view === "unsorted"
                  ? "Every photo is sorted."
                  : `No photos here yet. Mark photos as ${view === "exterior" ? "exterior" : view === "interior" ? "interior" : `interior and pick ${roomLabels[view as Room]}`} to see them here.`}
            </p>
          ) : (
            <ul className="gallery">
              {shown.map((p, i) => {
                const name = p.originalName ?? `Photo ${p.id}`;
                return (
                  <li key={p.id} className="photo">
                    <Link className="frame" href={`/houses/${house.id}/photos/${p.id}`}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={imageUrl(p.publicId, 800)}
                        srcSet={`${imageUrl(p.publicId, 480)} 480w, ${imageUrl(p.publicId, 800)} 800w, ${imageUrl(p.publicId, 1200)} 1200w`}
                        sizes="(max-width: 900px) 100vw, 22rem"
                        alt={`${name}${p.room ? `, ${roomLabels[p.room]}` : p.kind ? `, ${p.kind}` : ""}`}
                        width={p.width}
                        height={p.height}
                        loading={i < 6 ? "eager" : "lazy"}
                      />
                    </Link>
                    <div className="caption">
                      <span title={name}>{name}</span>
                      <Link href={`/houses/${house.id}/photos/${p.id}`}>Edit photo</Link>
                    </div>
                    <PhotoControls
                      photoId={p.id}
                      name={name}
                      kind={p.kind}
                      kindSource={p.kindSource}
                      room={p.room}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
