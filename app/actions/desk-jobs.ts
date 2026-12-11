"use server";

import { revalidatePath } from "next/cache";
import { requireDeskUser } from "@/app/lib/desk/auth";
import { isDeskPreview } from "@/app/lib/desk/preview";
import { createDeskClient } from "@/app/lib/supabase/server";
import { COMMAND_LABEL, type JobCommand } from "@/app/lib/desk/types";

export type DeskActionState = { status: "idle" | "success" | "error"; message?: string };

const TICKER_RE = /^[A-Z][A-Z0-9.\-]{0,9}$/;
const OWNER_ONLY: JobCommand[] = ["publish"];
const SIMPLE_COMMANDS: JobCommand[] = ["find_idea", "start", "continue", "pause", "re_price", "publish"];

function cleanTicker(raw: FormDataEntryValue | null): string | null {
  const ticker = String(raw ?? "").trim().toUpperCase();
  return TICKER_RE.test(ticker) ? ticker : null;
}

/**
 * Puts one job on the queue. The desk runner on the owner's PC picks it up;
 * nothing runs on the website itself.
 */
async function queueJob(
  command: JobCommand,
  ticker: string | null,
  payload: Record<string, unknown> = {}
): Promise<DeskActionState> {
  const user = await requireDeskUser();

  const ownerOnly =
    OWNER_ONLY.includes(command) || (command === "gate_decision" && payload.gate === 4);
  if (ownerOnly && user.role !== "owner") {
    return { status: "error", message: "Only the owner can do this." };
  }

  const what = `${COMMAND_LABEL[command]}${ticker ? ` ${ticker}` : ""}`;

  if (isDeskPreview()) {
    return { status: "success", message: `Preview only: "${what}" was not sent to the desk.` };
  }

  const supabase = await createDeskClient();

  // One open job per ticker: the runner works a report one step at a time.
  if (ticker) {
    const { data: open } = await supabase
      .from("desk_jobs")
      .select("id")
      .eq("ticker", ticker)
      .in("status", ["queued", "running"])
      .limit(1);
    if (open && open.length > 0) {
      return { status: "error", message: `${ticker} already has a job waiting or running.` };
    }
  }

  const { error } = await supabase.from("desk_jobs").insert({
    ticker,
    command,
    payload,
    requested_by: user.id,
  });
  if (error) {
    return { status: "error", message: "Could not reach the desk queue. Try again." };
  }

  revalidatePath("/desk");
  if (ticker) revalidatePath(`/desk/${ticker}`);
  return { status: "success", message: `Queued: ${what}. It runs when the desk runner picks it up.` };
}

export async function requestCommand(
  _prev: DeskActionState,
  formData: FormData
): Promise<DeskActionState> {
  const command = String(formData.get("command") ?? "") as JobCommand;
  if (!SIMPLE_COMMANDS.includes(command)) {
    return { status: "error", message: "Unknown command." };
  }

  if (command === "find_idea") return queueJob("find_idea", null);

  const ticker = cleanTicker(formData.get("ticker"));
  if (!ticker) return { status: "error", message: "Enter a valid ticker, e.g. SFM." };
  return queueJob(command, ticker);
}

export async function decideGate(
  _prev: DeskActionState,
  formData: FormData
): Promise<DeskActionState> {
  const ticker = cleanTicker(formData.get("ticker"));
  const gate = Number(formData.get("gate"));
  const decision = String(formData.get("decision") ?? "");
  if (!ticker || ![1, 2, 3, 4].includes(gate) || !["approve", "deny"].includes(decision)) {
    return { status: "error", message: "Something is missing from this form. Reload and try again." };
  }

  const answers = String(formData.get("answers") ?? "").trim().slice(0, 4000);
  const fixes = String(formData.get("fixes") ?? "").trim().slice(0, 4000);
  if (decision === "deny" && !answers && !fixes) {
    return { status: "error", message: "Say why in Answers or Fixes, so the agent knows what to change." };
  }

  return queueJob("gate_decision", ticker, { gate, decision, answers, fixes });
}
