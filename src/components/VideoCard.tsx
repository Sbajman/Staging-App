"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteVideo, retryVideo } from "@/lib/actions";

type Props = {
  id: number;
  status: "processing" | "done" | "failed";
  error: string | null;
  title: string;
  details: string;
  playUrl: string | null;
  posterUrl: string | null;
  downloadUrl: string | null;
};

export function VideoCard(p: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (p.status !== "processing") return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/jobs/video/${p.id}`, { cache: "no-store" }).catch(() => null);
      const j = r?.ok ? await r.json() : null;
      if (j && j.status !== "processing") {
        clearInterval(t);
        router.refresh();
      }
    }, 3000);
    return () => clearInterval(t);
  }, [p.id, p.status, router]);

  const remove = () =>
    startTransition(async () => {
      const r = await deleteVideo(p.id);
      if (r.error) setError(r.error);
    });

  return (
    <article className="video-card" aria-label={p.title}>
      {p.status === "done" && p.playUrl ? (
        <video className="video-frame" src={p.playUrl} poster={p.posterUrl ?? undefined} controls playsInline preload="metadata" />
      ) : (
        <div className={`video-frame placeholder${p.status === "processing" ? " working" : ""}`} aria-hidden="true" />
      )}
      <div className="video-info">
        <h3>{p.title}</h3>
        <p className="hint">{p.details}</p>
        {p.status === "processing" && <p className="hint" role="status">Making your video on Cloudinary…</p>}
        {p.status === "failed" && (
          <p className="form-error" role="alert">This didn&apos;t work: {p.error ?? "unknown error"}.</p>
        )}
        <div className="result-actions">
          {p.status === "done" && p.downloadUrl && (
            <a className="button" href={p.downloadUrl}>Download MP4</a>
          )}
          {p.status === "failed" && (
            <button type="button" className="button secondary" disabled={pending} onClick={() => startTransition(() => retryVideo(p.id))}>
              Try again
            </button>
          )}
          {p.status === "failed" && (
            <button type="button" className="link-button" disabled={pending} onClick={remove}>Dismiss</button>
          )}
          {p.status === "done" &&
            (confirming ? (
              <span className="confirm">
                Delete this video?{" "}
                <button type="button" className="link-button danger" disabled={pending} onClick={remove}>Delete</button>{" "}
                <button type="button" className="link-button" onClick={() => setConfirming(false)}>Keep</button>
              </span>
            ) : (
              <button type="button" className="link-button" onClick={() => setConfirming(true)}>
                Delete
              </button>
            ))}
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
    </article>
  );
}
