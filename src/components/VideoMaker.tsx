"use client";

import { useActionState, useState } from "react";
import { startVideo, type VideoFormState } from "@/lib/actions";

export type PickablePhoto = { id: number; thumb: string; label: string; note: string | null };

type Props = {
  houseId: number;
  photos: PickablePhoto[];
  initial: number[];
  defaultTitle: string;
  enabled: boolean;
  maxPhotos: number;
};

export function VideoMaker({ houseId, photos, initial, defaultTitle, enabled, maxPhotos }: Props) {
  const [state, action, pending] = useActionState<VideoFormState, FormData>(startVideo.bind(null, houseId), {});
  const [order, setOrder] = useState<number[]>(initial);
  const [seconds, setSeconds] = useState(4);
  const byId = new Map(photos.map((p) => [p.id, p]));
  const full = order.length >= maxPhotos;

  const toggle = (id: number) =>
    setOrder((o) => (o.includes(id) ? o.filter((x) => x !== id) : o.length >= maxPhotos ? o : [...o, id]));
  const move = (i: number, by: -1 | 1) =>
    setOrder((o) => {
      const j = i + by;
      if (j < 0 || j >= o.length) return o;
      const next = [...o];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const total = order.length * seconds;

  return (
    <form action={action} className="video-maker" aria-labelledby="maker-title">
      <h2 id="maker-title">Make a listing video</h2>
      <p className="hint">
        A vertical video for Reels, TikTok and Shorts. Each photo gets a slow zoom or pan, with a fade between them.
      </p>

      <fieldset>
        <legend>
          Photos <span className="hint">({order.length} of up to {maxPhotos})</span>
        </legend>
        <ul className="pick-grid">
          {photos.map((p) => {
            const n = order.indexOf(p.id);
            const on = n >= 0;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  className="pick"
                  aria-pressed={on}
                  disabled={!on && full}
                  onClick={() => toggle(p.id)}
                  title={p.label}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.thumb} alt="" loading="lazy" />
                  {on && <span className="pick-n" aria-hidden="true">{n + 1}</span>}
                  <span className="pick-label">
                    {p.label}
                    {p.note && <span className="pick-note">{p.note}</span>}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {order.length > 0 && (
        <fieldset>
          <legend>Play order</legend>
          <ol className="play-order">
            {order.map((id, i) => {
              const p = byId.get(id);
              if (!p) return null;
              return (
                <li key={id}>
                  <input type="hidden" name="photo" value={id} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.thumb} alt="" />
                  <span className="name">
                    {p.label}
                    {p.note && <span className="pick-note"> · {p.note}</span>}
                  </span>
                  <span className="moves">
                    <button type="button" className="icon-button" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${p.label} earlier`}>↑</button>
                    <button type="button" className="icon-button" onClick={() => move(i, 1)} disabled={i === order.length - 1} aria-label={`Move ${p.label} later`}>↓</button>
                    <button type="button" className="link-button" onClick={() => toggle(id)}>Remove</button>
                  </span>
                </li>
              );
            })}
          </ol>
        </fieldset>
      )}

      <fieldset>
        <legend>Each photo shows for</legend>
        <div className="chips">
          {[3, 4, 5].map((s) => (
            <label key={s} className="chip">
              <input type="radio" name="seconds" value={s} checked={seconds === s} onChange={() => setSeconds(s)} />
              <span>{s} seconds</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Framing</legend>
        <div className="framing">
          <label className="frame-choice">
            <input type="radio" name="layout" value="fill" defaultChecked />
            <span className="frame-pic fill" aria-hidden="true"><span /></span>
            <span className="frame-name">Fill the screen</span>
            <span className="frame-hint">Crops the sides and pans across the room</span>
          </label>
          <label className="frame-choice">
            <input type="radio" name="layout" value="fit" />
            <span className="frame-pic fit" aria-hidden="true"><span /></span>
            <span className="frame-name">Show the whole photo</span>
            <span className="frame-hint">Full photo on a blurred background</span>
          </label>
        </div>
      </fieldset>

      <div className="field">
        <label htmlFor="video-title">Text on the first photo <span className="hint">(optional)</span></label>
        <input id="video-title" name="title" className="input" maxLength={48} defaultValue={defaultTitle} autoComplete="off" placeholder="e.g. 12 Maple Lane" />
      </div>

      <div className="cleanup-actions">
        <button className="button" type="submit" disabled={pending || !enabled || order.length < 2}>
          {pending ? "Starting…" : "Make video"}
        </button>
        <span className="hint">
          {order.length < 2 ? "Pick at least 2 photos." : `About ${total} seconds long. Takes up to a minute. Uses no image credits.`}
        </span>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </form>
  );
}
