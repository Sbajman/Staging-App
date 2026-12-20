"use client";

import { useActionState } from "react";
import { createHouse, type FormState } from "@/lib/actions";

export function NewHouseForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createHouse, {});
  return (
    <form action={action} className="new-house" aria-label="Add a house">
      <div className="field">
        <label htmlFor="name">House name</label>
        <input id="name" name="name" className="input" required maxLength={120} placeholder="14 Alder Lane" autoComplete="off" />
      </div>
      <div className="field">
        <label htmlFor="address">Full address <span className="hint">(optional)</span></label>
        <input id="address" name="address" className="input" placeholder="14 Alder Lane, Portland, OR 97202" autoComplete="off" />
      </div>
      <button className="button" type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add house"}
      </button>
      {state.error && <p className="form-error" role="alert">{state.error}</p>}
    </form>
  );
}
