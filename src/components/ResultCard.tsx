"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addResultToHouse, discardResult, retryJob, type JobKind } from "@/lib/actions";

type Props = {
  kind: JobKind;
  id: number;
  status: "processing" | "done" | "failed";
  error: string | null;
  title: string;
  workingText: string;
  beforeUrl: string;
  afterUrl: string | null;
  downloadUrl: string | null;
  width: number;
  height: number;
  savedHref: string | null;
  canRetry?: boolean;
};

export function ResultCard(p: Props) {
  const router = useRouter();
  const [split, setSplit] = useState(50);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  // Poll while Cloudinary works, then reload the page data.
  useEffect(() => {
    if (p.status !== "processing") return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/jobs/${p.kind}/${p.id}`, { cache: "no-store" }).catch(() => null);
      const j = r?.ok ? await r.json() : null;
      if (j && j.status !== "processing") {
        clearInterval(t);
        router.refresh();
      }
    }, 3000);
    return () => clearInterval(t);
  }, [p.kind, p.id, p.status, router]);

  const discard = () =>
    startTransition(async () => {
      const r = await discardResult(p.kind, p.id);
      if (r.error) setError(r.error);
    });
  const retry = () => startTransition(() => (p.kind === "cleanup" ? Promise.resolve() : retryJob(p.kind, p.id)));

  return (
    <article className="cleanup-result" aria-label={p.title}>
      <header>
        <h3>{p.title}</h3>
        {p.status === "processing" && <p className="hint" role="status">{p.workingText}</p>}
      </header>

      {p.status === "processing" && (
        <div className="compare working" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.beforeUrl} alt="" />
        </div>
      )}

      {p.status === "failed" && (
        <>
          <p className="form-error" role="alert">This didn&apos;t work: {p.error ?? "unknown error"}. Nothing was saved.</p>
          <div className="result-actions">
            {p.canRetry && (
              <button type="button" className="button secondary" disabled={pending} onClick={retry}>Try again</button>
            )}
            <button type="button" className="link-button" disabled={pending} onClick={discard}>Dismiss</button>
          </div>
        </>
      )}

      {p.status === "done" && p.afterUrl && (
        <>
          <div className="compare" style={{ aspectRatio: `${p.width} / ${p.height}` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.afterUrl} alt={`After: ${p.title}`} />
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
              <button type="button" className="button" disabled={pending} onClick={() => startTransition(() => addResultToHouse(p.kind, p.id))}>
                {pending ? "Working…" : "Add to house photos"}
              </button>
            )}
            {p.canRetry && (
              <button type="button" className="button secondary" disabled={pending} onClick={retry}>Try another version</button>
            )}
            {p.downloadUrl && <a className="link-button" href={p.downloadUrl}>Download</a>}
            {!p.savedHref && (
              <button type="button" className="link-button danger" disabled={pending} onClick={discard}>Discard</button>
            )}
          </div>
        </>
      )}
      {error && <p className="form-error" role="alert">{error}</p>}
    </article>
  );
}
