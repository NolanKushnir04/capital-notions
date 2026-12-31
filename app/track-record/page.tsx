import type { Metadata } from "next";
import CallCard from "@/app/components/CallCard";
import { formatDate, getAllEntries } from "@/app/lib/content";
import { getPriceRange } from "@/app/lib/price-range";
import { getQuote } from "@/app/lib/prices";
import { alternatesFor } from "@/app/lib/site";

// Rebuild at most hourly. Must stay a literal number (Next reads it at build time)
// and should match the price cache in lib/prices.ts; see the note there.
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Track Record",
  description:
    "Every Capital Notions research call, tracked from its reference price: rating, price target and return since publication.",
  alternates: alternatesFor("/track-record"),
};

export default async function TrackRecordPage() {
  // Every report with enough data to track.
  const calls = getAllEntries("reports").filter(
    (r) => r.ticker && r.priceAtPublication !== undefined
  );

  const rows = await Promise.all(
    calls.map(async (call) => {
      const [quote, range] = await Promise.all([
        getQuote(call.ticker!),
        getPriceRange(call),
      ]);
      return { call, quote, range };
    })
  );

  const quoteDates = rows.flatMap((r) => (r.quote ? [r.quote.asOf] : []));
  const asOf = quoteDates.length
    ? new Date(Math.max(...quoteDates.map((d) => d.getTime())))
    : null;
  const pricesMissing = rows.some((r) => !r.quote);

  return (
    <main className="page">
      <header className="page-header">
        <p className="eyebrow">Performance</p>
        <h1 className="page-title">Track Record</h1>
        <p className="page-intro">
          Every call we publish is tracked here from its reference price, the
          share price on the day the report was released, so you can judge our
          research on results.
        </p>
      </header>

      {rows.length === 0 ? (
        <p className="empty-state">Tracked calls will appear here.</p>
      ) : (
        <>
          <div className="calls">
            {rows.map(({ call, quote, range }) => (
              <CallCard
                key={call.slug}
                call={call}
                price={quote?.price ?? null}
                range={range}
              />
            ))}
          </div>

          <p className="table-note">
            {asOf ? (
              <>
                Prices as of {formatDate(asOf)} · Sources: Finnhub, Nasdaq. Refreshed hourly.
                {pricesMissing && " Some live prices are currently unavailable."}
              </>
            ) : (
              <>Live prices are currently unavailable.</>
            )}{" "}
            Peak and low are the highest and lowest daily closes since
            publication, or the current price if it is beyond them. They are only known in hindsight and are not returns
            anyone is assumed to have earned. Returns are price-only and exclude dividends. Past performance does
            not guarantee future results, and nothing here is investment advice.
          </p>
        </>
      )}
    </main>
  );
}
