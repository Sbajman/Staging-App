import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getHouse, getPhoto, latestCredits, listCleanups, listStagings, listTwilights } from "@/lib/data";
import { cloudinaryReady, imageUrl, originalUrl } from "@/lib/cloudinary";
import { roomLabels, kindLabels, styleLabels, lookLabels } from "@/lib/labels";
import { CleanupPanel } from "@/components/CleanupPanel";
import { ResultCard } from "@/components/ResultCard";
import { StagingPanel } from "@/components/StagingPanel";
import { TwilightPanel } from "@/components/TwilightPanel";
import { PhotoControls } from "@/components/PhotoControls";

type Props = PageProps<"/houses/[id]/photos/[photoId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { photoId } = await params;
  const photo = await getPhoto(Number(photoId));
  return { title: photo?.originalName ?? "Photo" };
}

export default function PhotoPage(props: Props) {
  return (
    <main className="page">
      <Suspense fallback={<p className="empty-state">Loading photo…</p>}>
        <PhotoWorkspace {...props} />
      </Suspense>
    </main>
  );
}

async function PhotoWorkspace({ params }: Props) {
  const { id, photoId } = await params;
  const photo = await getPhoto(Number(photoId));
  if (!photo || photo.houseId !== Number(id)) notFound();
  const house = await getHouse(photo.houseId);
  if (!house) notFound();
  const cleanups = await listCleanups(photo.id);
  const stagings = await listStagings(photo.id);
  const twilights = await listTwilights(photo.id);
  const credits = await latestCredits();
  const ready = cloudinaryReady();
  const source = photo.sourcePhotoId ? await getPhoto(photo.sourcePhotoId) : null;
  const name = photo.originalName ?? `Photo ${photo.id}`;
  const where = photo.room ? roomLabels[photo.room] : photo.kind ? kindLabels[photo.kind] : "Not sorted";

  return (
    <>
      <p className="crumbs">
        <Link href="/">Houses</Link> / <Link href={`/houses/${house.id}`}>{house.name}</Link>
      </p>
      <h1 className="page-title">{name}</h1>
      <p className="lead">
        {where} · {photo.width} × {photo.height}
        {source && (
          <>
            {" · "}cleaned-up version of{" "}
            <Link href={`/houses/${house.id}/photos/${source.id}`}>{source.originalName ?? `Photo ${source.id}`}</Link>
          </>
        )}
      </p>

      <div className="photo-workspace">
        <div className="photo-main">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="photo-large"
            src={imageUrl(photo.publicId, 1600)}
            srcSet={`${imageUrl(photo.publicId, 1000)} 1000w, ${imageUrl(photo.publicId, 1600)} 1600w, ${imageUrl(photo.publicId, 2400)} 2400w`}
            sizes="(max-width: 1000px) 100vw, 60vw"
            alt={`${name}, ${where}`}
            width={photo.width}
            height={photo.height}
          />
          <div className="photo-main-controls">
            <PhotoControls photoId={photo.id} name={name} kind={photo.kind} kindSource={photo.kindSource} room={photo.room} />
            <a className="link-button" href={originalUrl(photo.publicId)}>Download original</a>
          </div>
        </div>

        <aside className="photo-tools">
          {photo.kind === "exterior" && (
            <TwilightPanel photoId={photo.id} enabled={ready} creditsLeft={credits?.n ?? null} />
          )}
          {photo.kind !== "exterior" && (
            <StagingPanel photoId={photo.id} room={photo.room} enabled={ready} creditsLeft={credits?.n ?? null} />
          )}
          <CleanupPanel photoId={photo.id} exterior={photo.kind === "exterior"} enabled={ready} />
        </aside>
      </div>

      {twilights.length > 0 && (
        <section className="cleanups" aria-labelledby="twilights-title">
          <h2 id="twilights-title">Dusk versions</h2>
          <div className="cleanup-list">
            {twilights.map((t) => (
              <ResultCard
                key={t.id}
                kind="twilight"
                id={t.id}
                status={t.status}
                error={t.error}
                title={[
                  lookLabels[t.look],
                  t.windowLights ? "windows lit" : null,
                  t.landscapeLights ? "outdoor lights on" : null,
                  t.notes,
                ].filter(Boolean).join(", ")}
                workingText="Changing the light. This takes 20 to 60 seconds…"
                beforeUrl={imageUrl(photo.publicId, 1400)}
                afterUrl={t.resultPublicId ? imageUrl(t.resultPublicId, 1400) : null}
                downloadUrl={t.resultPublicId ? originalUrl(t.resultPublicId) : null}
                width={t.width ?? photo.width}
                height={t.height ?? photo.height}
                savedHref={t.savedPhotoId ? `/houses/${house.id}/photos/${t.savedPhotoId}` : null}
                canRetry
              />
            ))}
          </div>
        </section>
      )}

      {stagings.length > 0 && (
        <section className="cleanups" aria-labelledby="stagings-title">
          <h2 id="stagings-title">Staged versions</h2>
          <div className="cleanup-list">
            {stagings.map((st) => (
              <ResultCard
                key={st.id}
                kind="staging"
                id={st.id}
                status={st.status}
                error={st.error}
                title={`${roomLabels[st.room]}, ${styleLabels[st.style]}${st.notes ? ` (${st.notes})` : ""}`}
                workingText="Staging the room. This takes 20 to 60 seconds…"
                beforeUrl={imageUrl(photo.publicId, 1400)}
                afterUrl={st.resultPublicId ? imageUrl(st.resultPublicId, 1400) : null}
                downloadUrl={st.resultPublicId ? originalUrl(st.resultPublicId) : null}
                width={st.width ?? photo.width}
                height={st.height ?? photo.height}
                savedHref={st.savedPhotoId ? `/houses/${house.id}/photos/${st.savedPhotoId}` : null}
                canRetry
              />
            ))}
          </div>
        </section>
      )}

      {cleanups.length > 0 && (
        <section className="cleanups" aria-labelledby="cleanups-title">
          <h2 id="cleanups-title">Cleaned-up versions</h2>
          <div className="cleanup-list">
            {cleanups.map((c) => (
              <ResultCard
                key={c.id}
                kind="cleanup"
                id={c.id}
                status={c.status}
                error={c.error}
                title={`Removed: ${c.items.join(", ")}`}
                workingText="Cloudinary is working on it…"
                beforeUrl={imageUrl(photo.publicId, 1400)}
                afterUrl={c.resultPublicId ? imageUrl(c.resultPublicId, 1400) : null}
                downloadUrl={c.resultPublicId ? originalUrl(c.resultPublicId) : null}
                width={c.width ?? photo.width}
                height={c.height ?? photo.height}
                savedHref={c.savedPhotoId ? `/houses/${house.id}/photos/${c.savedPhotoId}` : null}
              />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
