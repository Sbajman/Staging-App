import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getHouse, listPhotos, listVideos } from "@/lib/data";
import { cloudinaryReady, imageUrl, videoDownloadUrl, videoPlayUrl, videoPosterUrl } from "@/lib/cloudinary";
import { kindLabels, roomLabels } from "@/lib/labels";
import { MAX_PHOTOS } from "@/lib/video";
import type { Photo } from "@/db/schema";
import { SetupNote } from "@/components/SetupNote";
import { VideoMaker, type PickablePhoto } from "@/components/VideoMaker";
import { VideoCard } from "@/components/VideoCard";

type Props = PageProps<"/houses/[id]/video">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const house = await getHouse(Number(id));
  return { title: house ? `Listing video, ${house.name}` : "Listing video" };
}

export default function VideoPage(props: Props) {
  return (
    <main className="page">
      <Suspense fallback={<p className="empty-state">Loading…</p>}>
        <VideoWorkspace {...props} />
      </Suspense>
    </main>
  );
}

/** Edited versions carry a label such as "(staged, modern)" in their name. */
function editNote(p: Photo) {
  if (!p.sourcePhotoId) return null;
  const m = p.originalName?.match(/\(([^)]+)\)\s*$/);
  return m ? m[1] : "edited";
}

function where(p: Photo) {
  return p.room ? roomLabels[p.room] : p.kind ? kindLabels[p.kind] : "Not sorted";
}

/**
 * Starting selection: the outside first, then rooms. Where a photo has an
 * edited version (staged, dusk, cleaned up), use the newest edit instead.
 */
function suggested(photos: Photo[]) {
  const replaced = new Set(photos.map((p) => p.sourcePhotoId).filter(Boolean));
  const picks = photos.filter((p) => p.sourcePhotoId || !replaced.has(p.id));
  const edited = picks.filter((p) => p.sourcePhotoId);
  const pool = edited.length >= 2 ? edited : picks;
  const rank = (p: Photo) => (p.kind === "exterior" ? 0 : p.kind === "interior" ? 1 : 2);
  return [...pool]
    .sort((a, b) => rank(a) - rank(b) || a.id - b.id)
    .slice(0, Math.min(6, MAX_PHOTOS))
    .map((p) => p.id);
}

async function VideoWorkspace({ params }: Props) {
  const { id } = await params;
  const house = await getHouse(Number(id));
  if (!house) notFound();
  const photos = await listPhotos(house.id);
  const videos = await listVideos(house.id);
  const ready = cloudinaryReady();
  const byId = new Map(photos.map((p) => [p.id, p]));

  const pickable: PickablePhoto[] = photos.map((p) => ({
    id: p.id,
    thumb: imageUrl(p.publicId, 360),
    label: where(p),
    note: editNote(p),
  }));

  return (
    <>
      <p className="crumbs">
        <Link href="/houses">Houses</Link> / <Link href={`/houses/${house.id}`}>{house.name}</Link>
      </p>
      <h1 className="page-title">Listing videos</h1>
      <p className="lead">Short vertical videos made from this house&apos;s photos, ready to post.</p>
      {!ready && <SetupNote />}

      {photos.length < 2 ? (
        <p className="empty-state">
          Add at least 2 photos to this house first. <Link href={`/houses/${house.id}`}>Go to the photos</Link>
        </p>
      ) : (
        <div className="video-workspace">
          <VideoMaker
            houseId={house.id}
            photos={pickable}
            initial={suggested(photos)}
            defaultTitle={house.address ?? house.name}
            enabled={ready}
            maxPhotos={MAX_PHOTOS}
          />
          <section className="video-list" aria-labelledby="videos-title">
            <h2 id="videos-title">Your videos</h2>
            {videos.length === 0 ? (
              <p className="hint">Videos you make show up here.</p>
            ) : (
              videos.map((v) => {
                const rooms = v.photoIds.map((pid) => byId.get(pid)).filter((p): p is Photo => Boolean(p)).map(where);
                const secs = v.duration ?? v.photoIds.length * v.secondsPerPhoto;
                return (
                  <VideoCard
                    key={v.id}
                    id={v.id}
                    status={v.status}
                    error={v.error}
                    title={v.title ?? `Video ${v.id}`}
                    details={`${v.photoIds.length} photos · ${secs} seconds · ${v.layout === "fill" ? "fills the screen" : "whole photo"}${rooms.length ? ` · ${rooms.join(", ")}` : ""}`}
                    playUrl={v.resultPublicId ? videoPlayUrl(v.resultPublicId) : null}
                    posterUrl={v.resultPublicId ? videoPosterUrl(v.resultPublicId) : null}
                    downloadUrl={v.resultPublicId ? videoDownloadUrl(v.resultPublicId, `${house.name}-video-${v.id}`) : null}
                  />
                );
              })
            )}
          </section>
        </div>
      )}
    </>
  );
}
