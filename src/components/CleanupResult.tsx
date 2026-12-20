"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addCleanupToHouse, discardCleanup } from "@/lib/actions";

type Props = {
  id: number;
  status: "processing" | "done" | "failed";
  error: string | null;
  items: string[];
  beforeUrl: string;
  afterUrl: string | null;
  downloadUrl: string | null;
  width: number;
  height: number;
  savedHref: string | null;
};

export function CleanupResult(p: Props) {
  const router = useRouter();
  const [split, setSplit] = useState(50);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Poll while Cloudinary works, then reload the page data.
  useEffect(() => {
    if (p.status !== "processing") return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/cleanups/${p.id}`, { cache: "no-store" }).catch(() => null);
      const j = r?.ok ? await r.json() : null;
      if (j && j.status !== "processing") {
        clearInterval(t);
        router.refresh();
      }
    }, 3000);
    return () => clearInterval(t);
  }, [p.id, p.status, router]);

  const what = p.items.join(", ");

  return (
    <article className="cleanup-result" aria-label={`Removed: ${what}`}>
      <header>
        <h3>Removed: {what}</h3>
        {p.status === "processing" && <p className="hint" role="status">Cloudinary is working on it…</p>}
      </header>

      {p.status === "failed" && (
        <p className="form-error" role="alert">This cleanup didn&apos;t work: {p.error ?? "unknown error"}. Nothing was saved.</p>
      )}

      {p.status === "processing" && (
        <div className="compare working" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.beforeUrl} alt="" />
        </div>
      )}

      {p.status === "done" && p.afterUrl && (
        <>
          <div className="compare" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.afterUrl} alt={`After removing ${what}`} />
            <div className="before" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.beforeUrl} alt="Before" />
            </div>
            <div className="divider" style={{ left: `${split}%` }} aria-hidden="true" />
            <span className="tag left">Before</span>
            <span className="tag right">After</span>
          </div>
          <label className="slider">
            <span className="sr-only">Move the line to compare before and after</span>
            <input type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))} />
          </label>
          <div className="result-actions">
            {p.savedHref ? (
              <Link className="button secondary" href={p.savedHref}>Open in house photos</Link>
            ) : (
              <button
                type="button"
                className="button"
                disabled={pending}
                onClick={() => startTransition(() => addCleanupToHouse(p.id))}
              >
                {pending ? "Adding…" : "Add to house photos"}
              </button>
            )}
            {p.downloadUrl && <a className="link-button" href={p.downloadUrl}>Download</a>}
            {!p.savedHref && (
              <button
                type="button"
                className="link-button danger"
                disabled={pending}
                onClick={() =>
                  startTransition(async () => {
                    const r = await discardCleanup(p.id);
                    if (r.error) setError(r.error);
                  })
                }
              >
                Discard
              </button>
            )}
          </div>
        </>
      )}
      {p.status === "failed" && (
        <button type="button" className="link-button" onClick={() => startTransition(async () => { await discardCleanup(p.id); })}>
          Dismiss
        </button>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </article>
  );
}
