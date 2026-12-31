import type { EntryMeta } from "./content";
import { serviceClient } from "./supabase/service";

/**
 * Highest and lowest daily close since a report was published, for
 * /track-record. Reads the `daily_closes` table in Supabase, which the daily
 * job (app/api/cron/prices) adds to and scripts/import-closes.mjs backfills.
 *
 * Returns null (the page shows "—") if anything fails, or if the stored
 * history starts well after publication: a peak or low from only part of the
 * period would be misleading.
 */
export type PricePoint = { price: number; date: Date };

export type PriceRange = {
  high: PricePoint;
  low: PricePoint;
  /** First close at or beyond the price target, if there was one. */
  targetHit: Date | null;
};

// Allows for a long weekend between publication and the first stored close.
const MAX_START_GAP_DAYS = 5;
const DAY_MS = 24 * 60 * 60 * 1000;

export async function getPriceRange(call: EntryMeta): Promise<PriceRange | null> {
  const { ticker, date, priceTarget, priceAtPublication } = call;
  const db = serviceClient();
  if (!db || !ticker || !date) return null;

  const closes = () =>
    db
      .from("daily_closes")
      .select("day, close")
      .eq("ticker", ticker)
      .gte("day", date.toISOString().slice(0, 10));

  try {
    const isDownCall =
      priceTarget !== undefined &&
      priceAtPublication !== undefined &&
      priceTarget < priceAtPublication;

    const [first, high, low, hit] = await Promise.all([
      closes().order("day").limit(1),
      closes().order("close", { ascending: false }).order("day").limit(1),
      closes().order("close").order("day").limit(1),
      priceTarget === undefined
        ? null
        : (isDownCall
            ? closes().lte("close", priceTarget)
            : closes().gte("close", priceTarget)
          )
            .order("day")
            .limit(1),
    ]);

    if (first.error || high.error || low.error || hit?.error) return null;
    if (!first.data[0] || !high.data[0] || !low.data[0]) return null;

    const gap = new Date(first.data[0].day).getTime() - date.getTime();
    if (gap > MAX_START_GAP_DAYS * DAY_MS) return null;

    const point = (row: { day: string; close: number }): PricePoint => ({
      price: Number(row.close),
      date: new Date(row.day),
    });

    return {
      high: point(high.data[0]),
      low: point(low.data[0]),
      targetHit: hit?.data?.[0] ? new Date(hit.data[0].day) : null,
    };
  } catch {
    return null;
  }
}
