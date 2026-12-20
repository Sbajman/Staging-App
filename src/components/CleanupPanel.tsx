"use client";

import { useActionState } from "react";
import { startCleanup, type CleanupFormState } from "@/lib/actions";

const INSIDE = ["TV", "Bar stools", "Clutter on counters", "Cables and cords", "Personal photos", "Toys", "Trash can", "Rug", "Small appliances", "Shoes"];
const OUTSIDE = ["Cars", "Trash bins", "Garden hose", "Garden tools", "Toys", "Signs", "Power lines", "Dead leaves"];

export function CleanupPanel({ photoId, exterior, enabled }: { photoId: number; exterior: boolean; enabled: boolean }) {
  const [state, action, pending] = useActionState<CleanupFormState, FormData>(startCleanup.bind(null, photoId), {});
  const options = exterior ? OUTSIDE : INSIDE;

  return (
    <form action={action} className="cleanup-panel" aria-labelledby="cleanup-title">
      <h2 id="cleanup-title">Remove things from this photo</h2>
      <fieldset>
        <legend>Pick what to remove</legend>
        <div className="chips">
          {options.map((o) => (
            <label key={o} className="chip">
              <input type="checkbox" name="item" value={o} />
              <span>{o}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="field">
        <label htmlFor="other">Something else?</label>
        <input id="other" name="other" className="input" placeholder="e.g. black floor lamp, fruit bowl" maxLength={200} autoComplete="off" />
        <span className="hint">Name each thing plainly. Separate several with commas. Up to 6 at a time.</span>
      </div>
      <label className="check">
        <input type="checkbox" name="shadows" defaultChecked />
        <span>Also remove their shadows and reflections</span>
      </label>
      <div className="cleanup-actions">
        <button className="button" type="submit" disabled={pending || !enabled}>
          {pending ? "Starting…" : "Remove items"}
        </button>
        <span className="hint">Takes 10 to 60 seconds. Uses 50 Cloudinary transformations.</span>
      </div>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </form>
  );
}
