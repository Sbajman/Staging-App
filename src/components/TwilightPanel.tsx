"use client";

import { useActionState } from "react";
import { startTwilight, type StagingFormState } from "@/lib/actions";
import { twilightLooks } from "@/db/schema";
import { lookLabels } from "@/lib/labels";

const LOOK_HINTS = {
  "golden-hour": "Warm low sun just before sunset",
  dusk: "Blue sky with an orange glow, lights on",
  night: "Dark sky, the house lit by its own lights",
} as const;

type Props = { photoId: number; enabled: boolean; creditsLeft: number | null };

export function TwilightPanel({ photoId, enabled, creditsLeft }: Props) {
  const [state, action, pending] = useActionState<StagingFormState, FormData>(startTwilight.bind(null, photoId), {});

  return (
    <form action={action} className="cleanup-panel" aria-labelledby="twilight-title">
      <h2 id="twilight-title">Turn day into dusk</h2>
      <fieldset>
        <legend>Time of day</legend>
        <div className="looks">
          {twilightLooks.map((l) => (
            <label key={l} className={`look look-${l}`}>
              <input type="radio" name="look" value={l} defaultChecked={l === "dusk"} />
              <span className="swatch" aria-hidden="true" />
              <span className="look-name">{lookLabels[l]}</span>
              <span className="look-hint">{LOOK_HINTS[l]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="check">
        <input type="checkbox" name="windows" defaultChecked />
        <span>Light up the windows</span>
      </label>
      <label className="check">
        <input type="checkbox" name="landscape" defaultChecked />
        <span>Turn on porch and garden lights</span>
      </label>
      <div className="field">
        <label htmlFor="twilight-notes">Anything specific? <span className="hint">(optional)</span></label>
        <input id="twilight-notes" name="notes" className="input" maxLength={200} autoComplete="off" placeholder="e.g. a few stars, pool lights on" />
      </div>
      <div className="cleanup-actions">
        <button className="button" type="submit" disabled={pending || !enabled}>
          {pending ? "Starting…" : "Change time of day"}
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
