import { revalidatePath } from "next/cache";
import { getAllEntries } from "@/app/lib/content";
import { getQuote, isMarketOpen } from "@/app/lib/prices";
import { serviceClient } from "@/app/lib/supabase/service";

/**
 * Daily job: stores the latest close for every tracked call in `daily_closes`.
 * Vercel calls it on weekdays after the US close (see vercel.json) and sends
 * CRON_SECRET as a bearer token; anyone else gets a 401. Running it twice is
 * harmless, since each ticker has one row per day.
 */
export const dynamic = "force-dynamic";

/** The calendar date in New York, as YYYY-MM-DD. */
const newYorkDay = (d: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = serviceClient();
  if (!db) return Response.json({ error: "Supabase keys missing" }, { status: 500 });

  // A price from an open market is not a close. null = could not check.
  if ((await isMarketOpen()) !== false) {
    return Response.json({ error: "Market open or status unknown" }, { status: 503 });
  }

  const tickers = [
    ...new Set(
      getAllEntries("reports").flatMap((r) =>
        r.ticker && r.priceAtPublication !== undefined ? [r.ticker] : []
      )
    ),
  ];
  const quotes = await Promise.all(
    tickers.map(async (ticker) => ({ ticker, quote: await getQuote(ticker, { fresh: true }) }))
  );

  const rows = quotes.flatMap(({ ticker, quote }) =>
    quote
      ? [{ ticker, day: newYorkDay(quote.asOf), close: quote.price, source: "finnhub" }]
      : []
  );
  const missing = quotes.filter((q) => !q.quote).map((q) => q.ticker);

  if (rows.length) {
    const { error } = await db.from("daily_closes").upsert(rows);
    if (error) {
      console.error("daily_closes upsert failed:", error.message);
      return Response.json({ error: "Could not save prices" }, { status: 500 });
    }
    revalidatePath("/track-record");
  }

  if (missing.length) console.error("No quote for:", missing.join(", "));
  return Response.json({ saved: rows, missing }, { status: missing.length ? 502 : 200 });
}
