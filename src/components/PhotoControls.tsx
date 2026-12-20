"use client";

import { useOptimistic, useState, useTransition } from "react";
import { removePhoto, setPhotoKind, setPhotoRoom } from "@/lib/actions";
import { rooms, type PhotoKind, type Room } from "@/db/schema";
import { roomLabels } from "@/lib/labels";

type Props = {
  photoId: number;
  name: string;
  kind: PhotoKind | null;
  kindSource: "auto" | "manual" | null;
  room: Room | null;
};

export function PhotoControls({ photoId, name, kind, kindSource, room }: Props) {
  const [pending, startTransition] = useTransition();
  const [state, setOptimistic] = useOptimistic({ kind, room, kindSource });
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const chooseKind = (next: PhotoKind) =>
    startTransition(async () => {
      setOptimistic({ kind: next, room: next === "interior" ? state.room : null, kindSource: "manual" });
      await setPhotoKind(photoId, next);
    });

  const chooseRoom = (next: Room | null) =>
    startTransition(async () => {
      setOptimistic({ kind: next ? "interior" : state.kind, room: next, kindSource: "manual" });
      await setPhotoRoom(photoId, next);
    });

  return (
    <>
      <div className="controls">
        <div className="segmented" role="group" aria-label={`Inside or outside: ${name}`}>
          <button type="button" aria-pressed={state.kind === "interior"} onClick={() => chooseKind("interior")}>
            Interior
          </button>
          <button type="button" aria-pressed={state.kind === "exterior"} onClick={() => chooseKind("exterior")}>
            Exterior
          </button>
        </div>
        {state.kind === "interior" && (
          <select
            className="select"
            aria-label={`Room: ${name}`}
            value={state.room ?? ""}
            onChange={(e) => chooseRoom((e.target.value || null) as Room | null)}
          >
            <option value="">Pick a room</option>
            {rooms.map((r) => (
              <option key={r} value={r}>{roomLabels[r]}</option>
            ))}
          </select>
        )}
      </div>
      {!state.kind && <p className="unsorted-note">Mark this photo interior or exterior.</p>}
      {state.kind && state.kindSource === "auto" && (
        <p className="auto-note">Sorted automatically. Change it if it&apos;s wrong.</p>
      )}
      <div className="remove">
        {confirming ? (
          <>
            <button
              type="button"
              className="link-button danger"
              disabled={pending}
              onClick={() =>
                startTransition(async () => {
                  const res = await removePhoto(photoId);
                  if (res.error) { setError(res.error); setConfirming(false); }
                })
              }
            >
              {pending ? "Deleting…" : "Delete from Cloudinary"}
            </button>
            <button type="button" className="link-button" onClick={() => setConfirming(false)}>Keep photo</button>
          </>
        ) : (
          <button type="button" className="link-button" onClick={() => { setError(null); setConfirming(true); }}>
            Remove photo
          </button>
        )}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </>
  );
}
