import type { DeskEvent, DeskGate, DeskJob, DeskReport } from "./types";
import type { DeskUser } from "./auth";

/**
 * Local preview: lets the owner see the desk pages on `npm run dev` before
 * Supabase is set up. Needs BOTH a development server and DESK_PREVIEW=1,
 * so it can never switch on in a production build or on Vercel.
 */
export function isDeskPreview(): boolean {
  return process.env.NODE_ENV === "development" && process.env.DESK_PREVIEW === "1";
}

export const PREVIEW_USER: DeskUser = {
  id: "preview",
  email: "preview@localhost",
  name: "Preview user",
  role: "owner",
};

// Sample data, taken from the desk's own status files (summaries only).
export const SAMPLE_REPORTS: DeskReport[] = [
  {
    ticker: "SFM",
    company: "Sprouts Farmers Market",
    run_type: "live",
    state: "paused",
    step: "2a",
    step_label: "Analyst at the terminal",
    pending_gate: null,
    rating: null,
    price_target: null,
    price: null,
    price_date: null,
    note: "Paused by the analyst. Next: terminal values file and transcript PDFs, then Continue.",
    flag_count: 0,
    updated_at: "2026-12-10T15:00:00Z",
  },
  {
    ticker: "SKYD",
    company: "Skydance Corporation",
    run_type: "dry",
    state: "at_gate",
    step: "7",
    step_label: "Report draft and QA",
    pending_gate: 4,
    rating: "Buy",
    price_target: 8.38,
    price: 6.2,
    price_date: "2026-11-22",
    note: "Dry run, public data only. Gate 4: the analyst writes the analyst layer.",
    flag_count: 1,
    updated_at: "2026-11-22T21:00:00Z",
  },
];

export const SAMPLE_GATES: DeskGate[] = [
  {
    id: 1,
    ticker: "SFM",
    gate: 1,
    status: "approved",
    decision_asked: "Approve, deny or rewrite the idea: Go on SFM (Consumer / retail).",
    files: ["SFM pitch (2026-12-02).md"],
    flags: [],
    analyst_items: [],
    look_first: null,
    presented_at: "2026-12-02T18:00:00Z",
    decided_at: "2026-12-02T20:00:00Z",
    decided_by_name: "Nolan",
    answers: null,
    fixes: null,
  },
  {
    id: 2,
    ticker: "SKYD",
    gate: 4,
    status: "pending",
    decision_asked:
      "Final draft ready (v3). Agent Desk call: Buy, $8.38 target vs $6.20 (+35%). Write the analyst layer, then approve for publishing.",
    files: ["SKYD report draft v3 (2026-11-22).md", "SKYD QA log v3 (2026-11-22).md"],
    flags: [
      "Bear agent: the top risks are valuation inputs the scenarios hold fixed. ERP 5.81% plus a capped interest shield gives $4.19 (Sell); the ERP break-even for Buy is about 4.9%.",
    ],
    analyst_items: [
      "QA: 16 pass, 2 open fails (placeholder data and the fixed disclosure, both by design in a dry run).",
      "Pricing date 22 Nov 2026: 18 days old. Re-price before release.",
    ],
    look_first: "The bear agent's ERP stress, since it flips the rating.",
    presented_at: "2026-11-22T21:00:00Z",
    decided_at: null,
    answers: null,
    fixes: null,
  },
];

export const SAMPLE_EVENTS: DeskEvent[] = [
  { id: 9, ticker: "SFM", at: "2026-12-10T15:00:00Z", actor: "Nolan", kind: "request", message: "paused the report" },
  { id: 8, ticker: "SFM", at: "2026-12-02T20:00:00Z", actor: "Nolan", kind: "gate", message: "approved Gate 1" },
  { id: 7, ticker: "SFM", at: "2026-12-02T18:00:00Z", actor: "Desk runner", kind: "handoff", message: "Idea agent: pitch v1 (Go). Gate 1 ready." },
  { id: 6, ticker: null, at: "2026-12-02T16:00:00Z", actor: "Desk runner", kind: "handoff", message: "Idea agent picked SFM from the screen (runners-up RSI, QNST, SANM)." },
  { id: 5, ticker: null, at: "2026-12-02T15:30:00Z", actor: "Nolan", kind: "request", message: "asked the desk to find an idea" },
  { id: 4, ticker: "SKYD", at: "2026-11-22T21:00:00Z", actor: "Desk runner", kind: "gate", message: "QA log v3: 16 pass, 2 fail. Gate 4 ready." },
  { id: 3, ticker: "SKYD", at: "2026-11-22T18:00:00Z", actor: "Desk runner", kind: "handoff", message: "Bear agent: risk matrix and bear case. 1 FLAG." },
];

export const SAMPLE_JOBS: DeskJob[] = [
  {
    id: 3,
    ticker: "SFM",
    command: "pause",
    payload: {},
    status: "done",
    requested_at: "2026-12-10T15:00:00Z",
    result: "Paused at step 2a.",
  },
];
