"use client";

import { useActionState } from "react";
import { requestCommand, type DeskActionState } from "@/app/actions/desk-jobs";

const initialState: DeskActionState = { status: "idle" };

type Props = {
  command: "find_idea" | "start" | "continue" | "pause" | "re_price" | "publish";
  label: string;
  /** Fixed ticker (report page). Leave out to show a ticker box (Start report). */
  ticker?: string;
  ghost?: boolean;
  disabled?: boolean;
};

export default function CommandForm({ command, label, ticker, ghost, disabled }: Props) {
  const [state, formAction, isPending] = useActionState(requestCommand, initialState);
  const askTicker = command !== "find_idea" && !ticker;

  return (
    <form action={formAction} className="desk-command">
      <input type="hidden" name="command" value={command} />
      {ticker && <input type="hidden" name="ticker" value={ticker} />}
      <div className="desk-command__row">
        {askTicker && (
          <input
            name="ticker"
            className="desk-command__ticker"
            placeholder="Ticker"
            aria-label="Ticker"
            required
            maxLength={10}
            autoComplete="off"
          />
        )}
        <button
          type="submit"
          className={`button${ghost ? " button--ghost" : ""}`}
          disabled={isPending || disabled}
        >
          {isPending ? "Sending…" : label}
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
