"use client";

import { useActionState } from "react";
import { decideGate, type DeskActionState } from "@/app/actions/desk-jobs";

const initialState: DeskActionState = { status: "idle" };

export default function GateDecisionForm({ ticker, gate }: { ticker: string; gate: number }) {
  const [state, formAction, isPending] = useActionState(decideGate, initialState);

  return (
    <form action={formAction} className="desk-gate__form">
      <input type="hidden" name="ticker" value={ticker} />
      <input type="hidden" name="gate" value={gate} />

      <div className="field">
        <label htmlFor="answers">
          Answers <span className="field__opt">(optional)</span>
        </label>
        <textarea
          id="answers"
          name="answers"
          rows={3}
          placeholder="Answers to the items above, numbered to match."
        />
      </div>
      <div className="field">
        <label htmlFor="fixes">
          Fixes <span className="field__opt">(optional)</span>
        </label>
        <textarea
          id="fixes"
          name="fixes"
          rows={3}
          placeholder="Errors to correct. These go in the override log."
        />
      </div>

      <div className="desk-gate__buttons">
        <button type="submit" name="decision" value="approve" className="button" disabled={isPending}>
          {isPending ? "Sending…" : `Approve Gate ${gate}`}
        </button>
        <button
          type="submit"
          name="decision"
          value="deny"
          className="button button--ghost"
          disabled={isPending}
        >
          Deny and send back
        </button>
      </div>
      {state.message && (
        <p
          className={`form-message form-message--${state.status === "error" ? "error" : "success"}`}
          role="status"
        >
          {state.message}
        </p>
      )}
    </form>
  );
}
