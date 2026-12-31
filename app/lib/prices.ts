/**
 * Live stock quotes from Finnhub (https://finnhub.io), cached for an hour.
 *
 * Keep this cache and the track record page's `revalidate` both short: they
 * stack (a page rebuild can reuse a stale cached price), so the worst-case
 * age is roughly the two added together.
 *
 * Needs FINNHUB_API_KEY in .env.local (and in Vercel's environment variables).
 * Without a key, or if anything goes wrong, getQuote returns null and pages
 * show "—" instead of breaking. The free plan covers US listings only.
 */
export type Quote = { price: number; asOf: Date };

const ONE_HOUR = 60 * 60;

/** `fresh` skips the hour-long cache (used by the daily job). */
export async function getQuote(
  ticker: string,
  { fresh = false }: { fresh?: boolean } = {}
): Promise<Quote | null> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return null;

  try {
    const res = await fetch(
      `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(ticker)}`,
      {
        headers: { "X-Finnhub-Token": key },
        ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: ONE_HOUR } }),
      }
    );
    if (!res.ok) return null;

    // c = current price, t = timestamp (seconds). Unknown symbols return c = 0.
    const data = (await res.json()) as { c?: number; t?: number };
    if (!data.c || !data.t) return null;

    return { price: data.c, asOf: new Date(data.t * 1000) };
  } catch {
    return null;
  }
}

/** Whether the US market is in its regular session; null if it can't be checked. */
export async function isMarketOpen(): Promise<boolean | null> {
  const key = process.env.FINNHUB_API_KEY;
  if (!key) return null;

  try {
    const res = await fetch("https://finnhub.io/api/v1/stock/market-status?exchange=US", {
      headers: { "X-Finnhub-Token": key },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { isOpen?: boolean };
    return data.isOpen ?? null;
  } catch {
    return null;
  }
}
