import Link from "next/link";
import { requireDeskUser } from "@/app/lib/desk/auth";
import { signOut } from "@/app/actions/desk-auth";
import { eventText, formatDeskTime, getEvents, getOpenJobs, getReports } from "@/app/lib/desk/data";
import { isDeskPreview } from "@/app/lib/desk/preview";
import { COMMAND_LABEL, STATE_LABEL } from "@/app/lib/desk/types";
import CommandForm from "@/app/components/desk/CommandForm";

// Per-user page: never cache.
export const dynamic = "force-dynamic";

export default async function DeskHomePage() {
  const user = await requireDeskUser();
  const [reports, events, jobs] = await Promise.all([getReports(), getEvents(), getOpenJobs()]);

  return (
    <main className="page">
      {isDeskPreview() && (
        <p className="desk-preview">Local preview: sample data, no login, nothing is sent.</p>
      )}

      <header className="page-header desk-header">
        <div>
          <p className="eyebrow">Agent Desk</p>
          <h1 className="page-title">Reports in progress</h1>
        </div>
        <form action={signOut} className="desk-header__account">
          <span className="desk-header__user">
            {user.name}
            {user.role === "owner" ? " · Owner" : ""}
          </span>
          {!isDeskPreview() && (
            <button type="submit" className="button button--ghost">
              Sign out
            </button>
          )}
        </form>
      </header>

      <section className="desk-start">
        <div className="desk-start__item">
          <h2 className="desk-start__title">Find an idea</h2>
          <p className="desk-start__text">
            The idea agent screens the S&amp;P 400 and 600, picks a name and writes the pitch for Gate 1.
          </p>
          <CommandForm command="find_idea" label="Find an idea" />
        </div>
        <div className="desk-start__item">
          <h2 className="desk-start__title">Start a report</h2>
          <p className="desk-start__text">
            Name a ticker. The desk checks CN coverage, sets up the folder and writes the pitch.
          </p>
          <CommandForm command="start" label="Start report" />
        </div>
      </section>

      <section className="desk-section">
        <div className="section-head">
          <h2 className="section-head__title">Reports</h2>
        </div>
        {reports.length === 0 ? (
          <p className="desk-empty">No reports yet. Start one above.</p>
        ) : (
          <div className="desk-table-wrap">
            <table className="desk-table">
              <thead>
                <tr>
                  <th>Ticker</th>
                  <th>Step</th>
                  <th>Status</th>
                  <th>Agent Desk call</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((r) => (
                  <tr key={r.ticker}>
                    <td>
                      <Link href={`/desk/${r.ticker}`} className="desk-table__ticker">
                        {r.ticker}
                      </Link>
                      <span className="desk-table__company">
                        {r.company}
                        {r.run_type === "dry" ? " · dry run" : ""}
                      </span>
                    </td>
                    <td>
                      {r.step} <span className="desk-muted">{r.step_label}</span>
                    </td>
                    <td>
                      <span className={`desk-state desk-state--${r.state}`}>
                        {r.state === "at_gate" && r.pending_gate
                          ? `Gate ${r.pending_gate} waiting`
                          : STATE_LABEL[r.state]}
                      </span>
                      {r.flag_count > 0 && (
                        <span className="desk-flag-count">
                          {r.flag_count} FLAG{r.flag_count > 1 ? "s" : ""}
                        </span>
                      )}
                    </td>
                    <td>
                      {r.rating ? (
                        <>
                          <span className={`desk-rating desk-rating--${r.rating.toLowerCase()}`}>
                            {r.rating}
                          </span>{" "}
                          ${r.price_target?.toFixed(2)}
                        </>
                      ) : (
                        <span className="desk-muted">—</span>
                      )}
                    </td>
                    <td className="desk-muted">{formatDeskTime(r.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="desk-columns">
        <section className="desk-section">
          <div className="section-head">
            <h2 className="section-head__title">Queue</h2>
          </div>
          {jobs.length === 0 ? (
            <p className="desk-empty">
              Nothing waiting. Jobs run when the desk runner on the owner&rsquo;s PC is on.
            </p>
          ) : (
            <ul className="desk-log">
              {jobs.map((j) => (
                <li key={j.id}>
                  <span className="desk-log__time">{formatDeskTime(j.requested_at)}</span>
                  {COMMAND_LABEL[j.command]} {j.ticker ?? ""} · {j.status}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="desk-section">
          <div className="section-head">
            <h2 className="section-head__title">Recent activity</h2>
          </div>
          {events.length === 0 ? (
            <p className="desk-empty">No activity yet.</p>
          ) : (
            <ul className="desk-log">
              {events.map((e) => (
                <li key={e.id}>
                  <span className="desk-log__time">{formatDeskTime(e.at)}</span>
                  {e.ticker && <strong>{e.ticker} </strong>}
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
