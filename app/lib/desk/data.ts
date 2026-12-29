import { createDeskClient } from "@/app/lib/supabase/server";
import {
  isDeskPreview,
  SAMPLE_EVENTS,
  SAMPLE_GATES,
  SAMPLE_JOBS,
  SAMPLE_REPORTS,
} from "./preview";
import type { AnalystLayerSubmission, DeskEvent, DeskGate, DeskJob, DeskReport } from "./types";

/**
 * All desk reads go through here. Queries run with the signed-in user's
 * session, so row-level security decides what comes back. In local
 * preview they return the sample data instead.
 */

export async function getReports(): Promise<DeskReport[]> {
  if (isDeskPreview()) return SAMPLE_REPORTS;
  const supabase = await createDeskClient();
  const { data } = await supabase
    .from("desk_reports")
    .select("*")
    .order("updated_at", { ascending: false });
  return (data ?? []) as DeskReport[];
}

export async function getReport(ticker: string): Promise<DeskReport | null> {
  if (isDeskPreview()) return SAMPLE_REPORTS.find((r) => r.ticker === ticker) ?? null;
  const supabase = await createDeskClient();
  const { data } = await supabase.from("desk_reports").select("*").eq("ticker", ticker).maybeSingle();
  return (data as DeskReport | null) ?? null;
}

export async function getGates(ticker: string): Promise<DeskGate[]> {
  if (isDeskPreview()) return SAMPLE_GATES.filter((g) => g.ticker === ticker);
  const supabase = await createDeskClient();
  const { data } = await supabase
    .from("desk_gates")
    .select("*")
    .eq("ticker", ticker)
    .order("presented_at", { ascending: false });
  return (data ?? []) as DeskGate[];
}

export async function getEvents(ticker?: string, limit = 15): Promise<DeskEvent[]> {
  if (isDeskPreview()) {
    const rows = ticker ? SAMPLE_EVENTS.filter((e) => e.ticker === ticker) : SAMPLE_EVENTS;
    return rows.slice(0, limit);
  }
  const supabase = await createDeskClient();
  let query = supabase.from("desk_events").select("*").order("at", { ascending: false }).limit(limit);
  if (ticker) query = query.eq("ticker", ticker);
  const { data } = await query;
  return (data ?? []) as DeskEvent[];
}

/** Jobs not yet finished (queued or running), newest first. */
export async function getOpenJobs(ticker?: string): Promise<DeskJob[]> {
  if (isDeskPreview()) {
    return SAMPLE_JOBS.filter(
      (j) => (j.status === "queued" || j.status === "running") && (!ticker || j.ticker === ticker)
    );
  }
  const supabase = await createDeskClient();
  let query = supabase
    .from("desk_jobs")
    .select("id, ticker, command, payload, status, requested_at, result")
    .in("status", ["queued", "running"])
    .order("requested_at", { ascending: false });
  if (ticker) query = query.eq("ticker", ticker);
  const { data } = await query;
  return (data ?? []) as DeskJob[];
}

/** The latest analyst layer sent for a report (not cancelled or failed), or null. */
export async function getAnalystLayer(ticker: string): Promise<AnalystLayerSubmission | null> {
  if (isDeskPreview()) return null;
  const supabase = await createDeskClient();
  const { data } = await supabase
    .from("desk_jobs")
    .select("payload, status, requested_at")
    .eq("ticker", ticker)
    .eq("command", "analyst_layer")
    .in("status", ["queued", "running", "done"])
    .order("requested_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  return {
    ...(data.payload as AnalystLayerSubmission),
    submitted_at: data.requested_at,
    status: data.status,
  };
}

/** Desk timestamps, shown in Eastern time (the desk's working hours). */
export function formatDeskTime(iso: string): string {
  return new Date(iso).toLocaleString("en-CA", {
    timeZone: "America/Toronto",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** "Nolan approved Gate 1" for people; the runner's own line for hand-offs. */
export function eventText(e: DeskEvent): string {
  return e.kind === "request" || e.kind === "gate" ? `${e.actor} ${e.message}` : e.message;
}
