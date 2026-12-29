"use client";

import { useActionState } from "react";
import { submitAnalystLayer, type DeskActionState } from "@/app/actions/desk-jobs";
import type { AnalystLayer } from "@/app/lib/desk/types";

const initialState: DeskActionState = { status: "idle" };

/** Gate 4: the analyst's own view, added to the agent report word for word. */
export default function AnalystLayerForm({
  ticker,
  previous,
}: {
  ticker: string;
  previous: AnalystLayer | null;
}) {
  const [state, formAction, isPending] = useActionState(submitAnalystLayer, initialState);

  return (
    <form action={formAction} className="desk-gate__form desk-layer">
      <input type="hidden" name="ticker" value={ticker} />

      <div className="desk-layer__row">
        <div className="field">
          <label htmlFor="rating">Your rating</label>
          <select id="rating" name="rating" defaultValue={previous?.rating ?? ""} required>
            <option value="" disabled>
              Choose
            </option>
            <option>Buy</option>
            <option>Hold</option>
            <option>Sell</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="target">Your 12-month target ($)</label>
          <input
            id="target"
            name="target"
            inputMode="decimal"
            placeholder="42.50"
            defaultValue={previous?.target ?? ""}
            required
          />
        </div>
      </div>

      <div className="field">
        <label htmlFor="differ">Where we differ</label>
        <textarea
          id="differ"
          name="differ"
          rows={2}
          defaultValue={previous?.differ}
          placeholder="The one driver or input that explains the gap with the Agent Desk call. If you agree, write: Analyst concurs."
          required
        />
      </div>

      <div className="field">
        <label htmlFor="notes">
          Analyst Notes <span className="field__opt">(two to four per section)</span>
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={8}
          defaultValue={previous?.notes}
          placeholder={
            "One per line: section, tag, note.\n" +
            "Valuation · Challenge: The margin path assumes cost savings management hasn't committed to. Worth −$3 on the target.\n" +
            "Industry · Add: From the investor day, ..."
          }
        />
      </div>

      <h3 className="desk-gate__head">Analyst Review (section 9)</h3>
      <div className="field">
        <label htmlFor="verdict">Verdict</label>
        <textarea
          id="verdict"
          name="verdict"
          rows={5}
          defaultValue={previous?.verdict}
          placeholder="Your rating and target, with the reasoning in three to five sentences."
          required
        />
      </div>
      <div className="field">
        <label htmlFor="settle">What would settle it</label>
        <textarea
          id="settle"
          name="settle"
          rows={4}
          defaultValue={previous?.settle}
          placeholder="The signposts, with dates, that will show whether the agent view or yours is right."
          required
        />
      </div>
      <p className="desk-muted">
        The override log for the Analyst Review is filled in from the gate fixes. Your text goes
        into the report word for word; the owner then signs off Gate 4.
      </p>

      <div className="desk-gate__buttons">
        <button type="submit" className="button" disabled={isPending}>
          {isPending ? "Sending…" : previous ? "Send updated analyst layer" : "Send analyst layer"}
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
