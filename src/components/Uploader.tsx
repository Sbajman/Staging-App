"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Item = {
  key: string;
  name: string;
  progress: number;
  status: "waiting" | "uploading" | "saving" | "done" | "error";
  error?: string;
};

type Signed = { cloudName: string; apiKey: string; timestamp: number; signature: string; folder: string };

const CONCURRENCY = 3;

function uploadToCloudinary(file: File, s: Signed, onProgress: (p: number) => void) {
  return new Promise<Record<string, unknown>>((resolve, reject) => {
    const body = new FormData();
    body.append("file", file);
    body.append("api_key", s.apiKey);
    body.append("timestamp", String(s.timestamp));
    body.append("signature", s.signature);
    body.append("folder", s.folder);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${s.cloudName}/image/upload`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      let json: Record<string, unknown> = {};
      try { json = JSON.parse(xhr.responseText); } catch {}
      if (xhr.status >= 200 && xhr.status < 300) resolve(json);
      else reject(new Error((json.error as { message?: string })?.message ?? `Cloudinary said ${xhr.status}`));
    };
    xhr.onerror = () => reject(new Error("Network error. Check your connection."));
    xhr.send(body);
  });
}

export function Uploader({ houseId, enabled }: { houseId: number; enabled: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [dragging, setDragging] = useState(false);

  const update = (key: string, patch: Partial<Item>) =>
    setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));

  const uploadOne = useCallback(
    async (file: File, key: string) => {
      try {
        update(key, { status: "uploading" });
        const signRes = await fetch(`/api/houses/${houseId}/sign`, { method: "POST" });
        const signed = await signRes.json();
        if (!signRes.ok) throw new Error(signed.error ?? "Couldn't start the upload");
        const result = await uploadToCloudinary(file, signed, (p) => update(key, { progress: p }));
        update(key, { status: "saving", progress: 1 });
        const saveRes = await fetch(`/api/houses/${houseId}/photos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...result, original_filename: file.name }),
        });
        if (!saveRes.ok) throw new Error((await saveRes.json()).error ?? "Couldn't save the photo");
        update(key, { status: "done" });
        router.refresh();
      } catch (e) {
        update(key, { status: "error", error: e instanceof Error ? e.message : "Upload failed" });
      }
    },
    [houseId, router],
  );

  const start = useCallback(
    async (files: File[]) => {
      const images = files.filter((f) => f.type.startsWith("image/"));
      if (images.length === 0) return;
      const queued = images.map((f) => ({ file: f, key: `${Date.now()}-${Math.random()}-${f.name}` }));
      setItems((list) => [
        ...list.filter((it) => it.status !== "done"),
        ...queued.map(({ file, key }) => ({ key, name: file.name, progress: 0, status: "waiting" as const })),
      ]);
      let next = 0;
      const worker = async () => {
        while (next < queued.length) {
          const q = queued[next++];
          await uploadOne(q.file, q.key);
        }
      };
      await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queued.length) }, worker));
    },
    [uploadOne],
  );

  const done = items.filter((i) => i.status === "done").length;
  const failed = items.filter((i) => i.status === "error").length;
  const busy = items.some((i) => i.status === "waiting" || i.status === "uploading" || i.status === "saving");

  return (
    <section aria-label="Upload photos">
      <div
        className={`uploader${dragging ? " dragging" : ""}`}
        onDragOver={(e) => { e.preventDefault(); if (enabled) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (enabled) start(Array.from(e.dataTransfer.files));
        }}
      >
        <button className="button" type="button" disabled={!enabled} onClick={() => inputRef.current?.click()}>
          Upload photos
        </button>
        <p>
          {enabled
            ? "Or drop JPG, PNG or WebP files here. Up to 10 MB each on your current Cloudinary plan."
            : "Connect Cloudinary to turn on uploads."}
        </p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic"
          multiple
          hidden
          onChange={(e) => {
            start(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>
      {items.length > 0 && (
        <>
          <p className="sr-only" aria-live="polite">
            {busy ? "Uploading photos." : `${done} uploaded${failed ? `, ${failed} failed` : ""}.`}
          </p>
          <ul className="upload-list">
            {items.map((it) => (
              <li key={it.key}>
                <span className="name" title={it.name}>{it.name}</span>
                <progress max={1} value={it.status === "waiting" ? 0 : it.progress} aria-label={`${it.name} upload progress`} />
                <span className={`status${it.status === "error" ? " error" : ""}`}>
                  {it.status === "waiting" && "Waiting"}
                  {it.status === "uploading" && `${Math.round(it.progress * 100)}%`}
                  {it.status === "saving" && "Sorting…"}
                  {it.status === "done" && "Added"}
                  {it.status === "error" && `Not uploaded: ${it.error}`}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
