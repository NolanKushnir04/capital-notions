import Link from "next/link";
import { notFound } from "next/navigation";
import { requireDeskUser } from "@/app/lib/desk/auth";
import {
  eventText,
  formatDeskTime,
  getAnalystLayer,
  getEvents,
  getGates,
  getOpenJobs,
  getReport,
} from "@/app/lib/desk/data";
import { isDeskPreview } from "@/app/lib/desk/preview";
import { COMMAND_LABEL, DESK_STEPS, STATE_LABEL } from "@/app/lib/desk/types";
import CommandForm from "@/app/components/desk/CommandForm";
import GateDecisionForm from "@/app/components/desk/GateDecisionForm";
import AnalystLayerForm from "@/app/components/desk/AnalystLayerForm";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ ticker: string }> };

export async function generateMetadata({ params }: Props) {
  const { ticker } = await params;
  return { title: `${ticker.toUpperCase()} · Agent Desk` };
}

export default async function DeskReportPage({ params }: Props) {
  const user = await requireDeskUser();
  const ticker = (await params).ticker.toUpperCase();

  const report = await getReport(ticker);
  if (!report) notFound();

  const [gates, events, jobs, layer] = await Promise.all([
    getGates(ticker),
    getEvents(ticker, 30),
    getOpenJobs(ticker),
    getAnalystLayer(ticker),
  ]);

  const pendingGate = gates.find((g) => g.status === "pending");
  const pastGates = gates.filter((g) => g.status !== "pending");
  const currentIndex = DESK_STEPS.findIndex((s) => s.step === report.step);
  const isOwner = user.role === "owner";
  // Gate 4: the analyst who started the report writes the layer; the owner signs off.
  const canWriteLayer = isOwner || (!!report.started_by && report.started_by === user.id);
  const busy = jobs.length > 0 || report.state === "running" || report.state === "queued";
  const gate4Done = gates.some((g) => g.gate === 4 && g.status === "approved");
  const upside =
    report.price && report.price_target ? (report.price_target / report.price - 1) * 100 : null;

  return (
    <main className="page">
      {isDeskPreview() && (
        <p className="desk-preview">Local preview: sample data, no login, nothing is sent.</p>
      )}

      <p className="desk-back">
        <Link href="/desk">← All reports</Link>
      </p>

      <header className="page-header desk-header">
        <div>
          <p className="eyebrow">
            Agent Desk{report.run_type === "dry" ? " · dry run" : ""}
          </p>
          <h1 className="page-title">
            {report.ticker}
            {report.company && <span className="desk-title__company"> {report.company}</span>}
          </h1>
        </div>
        <span className={`desk-state desk-state--${report.state}`}>
          {report.state === "at_gate" && report.pending_gate
            ? `Gate ${report.pending_gate} waiting`
            : STATE_LABEL[report.state]}
        </span>
      </header>

      {report.note && <p className="page-intro">{report.note}</p>}

      <dl className="desk-facts">
        <div>
          <dt>Step</dt>
          <dd>
            {report.step} · {report.step_label}
          </dd>
        </div>
        <div>
          <dt>Agent Desk call</dt>
          <dd>
            {report.rating ? (
              <>
                <span className={`desk-rating desk-rating--${report.rating.toLowerCase()}`}>
                  {report.rating}
                </span>{" "}
                ${report.price_target?.toFixed(2)}
              </>
            ) : (
              "Not yet"
            )}
          </dd>
        </div>
        <div>
          <dt>Price</dt>
          <dd>
            {report.price ? `$${report.price.toFixed(2)}` : "—"}
            {upside !== null && (
              <span className="desk-muted">
                {" "}
                ({upside >= 0 ? "+" : ""}
                {upside.toFixed(0)}%)
              </span>
            )}
          </dd>
        </div>
        <div>
          <dt>Pricing date</dt>
          <dd>{report.price_date ?? "—"}</dd>
        </div>
      </dl>

      <ol className="desk-steps" aria-label="Desk steps">
        {DESK_STEPS.map((s, i) => {
          const status = i < currentIndex ? "done" : i === currentIndex ? "current" : "todo";
          return (
            <li key={s.step} className={`desk-steps__item desk-steps__item--${status}`}>
              <span className="desk-steps__num">{s.step}</span>
              <span className="desk-steps__label">{s.label}</span>
              {s.gate && <span className="desk-steps__gate">Gate {s.gate}</span>}
            </li>
          );
        })}
      </ol>

      {pendingGate && (
        <section className="desk-gate">
          <p className="eyebrow">Gate {pendingGate.gate} · waiting for a decision</p>
          <p className="desk-gate__decision">{pendingGate.decision_asked}</p>

          {pendingGate.files.length > 0 && (
            <>
              <h3 className="desk-gate__head">Files</h3>
              <ul className="desk-gate__list desk-gate__list--files">
                {pendingGate.files.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </>
          )}

          <h3 className="desk-gate__head">FLAGs</h3>
          {pendingGate.flags.length > 0 ? (
            <ul className="desk-gate__list">
              {pendingGate.flags.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          ) : (
            <p className="desk-muted">None.</p>
          )}

          {pendingGate.analyst_items.length > 0 && (
            <>
              <h3 className="desk-gate__head">For the analyst</h3>
              <ol className="desk-gate__list">
                {pendingGate.analyst_items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ol>
            </>
          )}

          {pendingGate.look_first && (
            <p className="desk-gate__look">
              <strong>Look at first:</strong> {pendingGate.look_first}
            </p>
          )}

          {pendingGate.gate === 4 && (
            <>
              <h3 className="desk-gate__head">Analyst layer</h3>
              <p className="desk-muted">
                {layer
                  ? `Sent ${formatDeskTime(layer.submitted_at)}${
                      layer.status === "done" ? ", now in the report." : ", being added to the report."
                    }`
                  : "Not written yet. The analyst who started this report writes it."}
              </p>
              {canWriteLayer ? (
                <AnalystLayerForm ticker={report.ticker} previous={layer} />
              ) : (
                layer && (
                  <dl className="desk-layer__view">
                    <dt>Rating and target</dt>
                    <dd>
                      {layer.rating} · ${layer.target.toFixed(2)}
                    </dd>
                    <dt>Where we differ</dt>
                    <dd>{layer.differ}</dd>
                    {layer.notes && (
                      <>
                        <dt>Analyst Notes</dt>
                        <dd>{layer.notes}</dd>
                      </>
                    )}
                    <dt>Verdict</dt>
                    <dd>{layer.verdict}</dd>
                    <dt>What would settle it</dt>
                    <dd>{layer.settle}</dd>
                  </dl>
                )
              )}
              <h3 className="desk-gate__head">Owner sign-off</h3>
            </>
          )}

          {pendingGate.gate === 4 && !isOwner ? (
            <p className="desk-muted">The owner approves Gate 4 once the analyst layer is in the report.</p>
          ) : (
            <>
              {pendingGate.gate === 4 && !layer && (
                <p className="desk-muted">
                  No analyst layer yet. Approving now finishes the report without one.
                </p>
              )}
              <GateDecisionForm ticker={report.ticker} gate={pendingGate.gate} />
            </>
          )}
        </section>
      )}

      <section className="desk-section">
        <div className="section-head">
          <h2 className="section-head__title">Actions</h2>
        </div>
        <div className="desk-actions">
          <CommandForm command="continue" label="Continue" ticker={report.ticker} ghost disabled={busy} />
          <CommandForm command="pause" label="Pause" ticker={report.ticker} ghost disabled={report.state === "paused"} />
          <CommandForm command="re_price" label="Re-price" ticker={report.ticker} ghost disabled={busy} />
          {isOwner && (
            <CommandForm
              command="publish"
              label="Publish"
              ticker={report.ticker}
              ghost
              disabled={!gate4Done || busy}
            />
          )}
        </div>
        {jobs.length > 0 && (
          <p className="desk-muted">
            Waiting: {jobs.map((j) => `${COMMAND_LABEL[j.command]} (${j.status})`).join(", ")}
          </p>
        )}
        {isOwner && !gate4Done && (
          <p className="desk-muted">Publish unlocks after Gate 4 is approved.</p>
        )}
      </section>

      <div className="desk-columns">
        <section className="desk-section">
          <div className="section-head">
            <h2 className="section-head__title">Gate history</h2>
          </div>
          {pastGates.length === 0 ? (
            <p className="desk-empty">No gates decided yet.</p>
          ) : (
            <ul className="desk-log">
              {pastGates.map((g) => (
                <li key={g.id}>
                  <span className="desk-log__time">
                    {g.decided_at ? formatDeskTime(g.decided_at) : ""}
                  </span>
                  Gate {g.gate} {g.status}
                  {g.decided_by_name ? ` by ${g.decided_by_name}` : ""}
                  {g.fixes ? ` · fixes: ${g.fixes}` : ""}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="desk-section">
          <div className="section-head">
            <h2 className="section-head__title">Activity</h2>
          </div>
          {events.length === 0 ? (
            <p className="desk-empty">No activity yet.</p>
          ) : (
            <ul className="desk-log">
              {events.map((e) => (
                <li key={e.id}>
                  <span className="desk-log__time">{formatDeskTime(e.at)}</span>
                  {eventText(e)}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
