/** Shapes of the desk tables (see supabase/desk-02-runs.sql). */

export type ReportState =
  | "queued"
  | "running"
  | "at_gate"
  | "waiting_terminal"
  | "paused"
  | "failed"
  | "done";

export type DeskReport = {
  ticker: string;
  company: string | null;
  run_type: "live" | "dry";
  state: ReportState;
  step: string;
  step_label: string | null;
  pending_gate: number | null;
  rating: "Buy" | "Hold" | "Sell" | null;
  price_target: number | null;
  price: number | null;
  price_date: string | null;
  note: string | null;
  flag_count: number;
  started_by?: string | null;
  updated_at: string;
};

export type JobCommand =
  | "find_idea"
  | "start"
  | "continue"
  | "gate_decision"
  | "pause"
  | "re_price"
  | "publish"
  | "analyst_layer";

export type DeskJob = {
  id: number;
  ticker: string | null;
  command: JobCommand;
  payload: Record<string, unknown>;
  status: "queued" | "running" | "done" | "failed" | "cancelled";
  requested_at: string;
  result: string | null;
};

export type DeskGate = {
  id: number;
  ticker: string;
  gate: number;
  status: "pending" | "approved" | "denied";
  decision_asked: string;
  files: string[];
  flags: string[];
  analyst_items: string[];
  look_first: string | null;
  presented_at: string;
  decided_at: string | null;
  decided_by_name?: string | null;
  answers: string | null;
  fixes: string | null;
};

export type DeskEvent = {
  id: number;
  ticker: string | null;
  at: string;
  actor: string;
  kind: string;
  message: string;
};

/** The desk's steps in order, with the gate that closes each one (CN guide). */
export const DESK_STEPS: { step: string; label: string; gate?: number }[] = [
  { step: "1", label: "Idea and pitch", gate: 1 },
  { step: "2a", label: "Analyst at the terminal" },
  { step: "2b", label: "Data pack", gate: 2 },
  { step: "3", label: "Business, industry and competition" },
  { step: "4", label: "Financial model", gate: 3 },
  { step: "5", label: "Valuation" },
  { step: "6", label: "Thesis and bear case" },
  { step: "7", label: "Report draft and QA", gate: 4 },
];

export const STATE_LABEL: Record<ReportState, string> = {
  queued: "Queued",
  running: "Running",
  at_gate: "At a gate",
  waiting_terminal: "Waiting for terminal data",
  paused: "Paused",
  failed: "Stopped with an error",
  done: "Done",
};

export const COMMAND_LABEL: Record<JobCommand, string> = {
  find_idea: "Find an idea",
  start: "Start report",
  continue: "Continue",
  gate_decision: "Gate decision",
  pause: "Pause",
  re_price: "Re-price",
  publish: "Publish",
  analyst_layer: "Analyst layer",
};

/** What the analyst writes at Gate 4 (CN guide, "Gate 4: the analyst layer"). */
export type AnalystLayer = {
  rating: "Buy" | "Hold" | "Sell";
  target: number;
  differ: string;
  notes: string;
  verdict: string;
  settle: string;
};

export type AnalystLayerSubmission = AnalystLayer & { submitted_at: string; status: DeskJob["status"] };
