"use client";

import { useActionState } from "react";
import { startStaging, type StagingFormState } from "@/lib/actions";
import { rooms, stagingStyles, type Room } from "@/db/schema";
import { roomLabels, styleLabels } from "@/lib/labels";

type Props = { photoId: number; room: Room | null; enabled: boolean; creditsLeft: number | null };

export function StagingPanel({ photoId, room, enabled, creditsLeft }: Props) {
  const [state, action, pending] = useActionState<StagingFormState, FormData>(startStaging.bind(null, photoId), {});

  return (
    <form action={action} className="cleanup-panel" aria-labelledby="staging-title">
      <h2 id="staging-title">Stage this room</h2>
      <p className="hint">Works best on an empty room. Clear out furniture first with the cleanup tool below.</p>
      <div className="field">
        <label htmlFor="room">Room</label>
        <select id="room" name="room" className="select" defaultValue={room ?? "living-room"}>
          {rooms.map((r) => (
            <option key={r} value={r}>{roomLabels[r]}</option>
          ))}
        </select>
      </div>
      <fieldset>
        <legend>Style</legend>
        <div className="chips">
          {stagingStyles.map((s, i) => (
            <label key={s} className="chip">
              <input type="radio" name="style" value={s} defaultChecked={i === 0} />
              <span>{styleLabels[s]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="notes">Anything specific? <span className="hint">(optional)</span></label>
        <input id="notes" name="notes" className="input" maxLength={200} autoComplete="off" placeholder="e.g. a green velvet sofa, no rug" />
      </div>
      <div className="cleanup-actions">
        <button className="button" type="submit" disabled={pending || !enabled}>
          {pending ? "Starting…" : "Stage room"}
        </button>
        <span className="hint">
          Takes 20 to 60 seconds. Uses 10 image credits
          {creditsLeft !== null ? `; about ${creditsLeft} left this month.` : "."}
        </span>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </form>
  );
}
