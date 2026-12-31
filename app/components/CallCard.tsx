import Link from "next/link";
import { formatDate, type EntryMeta } from "@/app/lib/content";
import { money, pctFrom } from "@/app/lib/format";
import type { PriceRange } from "@/app/lib/price-range";

type MarkKind = "ref" | "now" | "end" | "target";

/** One marker, used on the bar and as the key beside each figure's label. */
function Mark({ kind, x }: { kind: MarkKind; x: string }) {
  switch (kind) {
    case "ref":
      return <line className="range__ref" x1={x} x2={x} y1="3" y2="21" />;
    case "end":
      return <line className="range__end" x1={x} x2={x} y1="7" y2="17" />;
    case "now":
      return <circle className="range__now" cx={x} cy="12" r="6" />;
    case "target":
      return <circle className="range__target" cx={x} cy="12" r="5" />;
  }
}

function Figure({
  label,
  mark,
  value,
  notes,
}: {
  label: string;
  mark: MarkKind;
  value: string;
  notes: (string | null | undefined)[];
}) {
  return (
    <div className="call__figure">
      <dt>
        <svg className="call__key" width="14" height="24" aria-hidden="true">
          <Mark kind={mark} x="50%" />
        </svg>
        {label}
      </dt>
      <dd>
        <span className="call__value">{value}</span>
        {notes.filter(Boolean).map((note) => (
          <span key={note} className="call__note">{note}</span>
        ))}
      </dd>
    </div>
  );
}

/** One tracked call: headline return, price range bar and the figures behind it. */
export default function CallCard({
  call,
  price,
  range,
}: {
  call: EntryMeta;
  price: number | null;
  range: PriceRange | null;
}) {
  const ref = call.priceAtPublication!;
  const target = call.priceTarget;

  // Stretch the range to include today's price, which can be newer than the last close.
  const high = range ? Math.max(range.high.price, price ?? 0) : null;
  const low = range ? Math.min(range.low.price, price ?? Infinity) : null;

  // On a call for the price to fall, the low is the good outcome.
  const isDownCall =
    target !== undefined ? target < ref : call.rating?.toLowerCase() === "sell";
  const best = isDownCall ? low : high;

  // How far the best price got from the reference price to the target.
  let progress: string | null = null;
  if (target !== undefined && target !== ref && best !== null) {
    const share = (best - ref) / (target - ref);
    if (share >= 1) {
      progress = range?.targetHit
        ? `Hit ${formatDate(range.targetHit, "short")}`
        : "Target hit";
    } else {
      progress = `${Math.floor(Math.max(0, share) * 100)}% of the way at best`;
    }
  }

  const points = [ref, target, price, high, low].filter(
    (n): n is number => typeof n === "number"
  );
  const min = Math.min(...points);
  const span = Math.max(...points) - min || 1;
  // Keep a 2% margin so end markers are not cut off.
  const pos = (n: number) => 2 + ((n - min) / span) * 96;
  const x = (n: number) => `${pos(n)}%`;

  const peakFigure = (
    <Figure
      key="peak"
      label="Peak"
      mark="end"
      value={high !== null ? money(high) : "—"}
      notes={
        range && high !== null
          ? [pctFrom(high, ref), high === range.high.price ? formatDate(range.high.date, "short") : "Today"]
          : []
      }
    />
  );
  const lowFigure = (
    <Figure
      key="low"
      label="Low"
      mark="end"
      value={low !== null ? money(low) : "—"}
      notes={
        range && low !== null
          ? [pctFrom(low, ref), low === range.low.price ? formatDate(range.low.date, "short") : "Today"]
          : []
      }
    />
  );

  const summary = [
    `${call.ticker} published at ${money(ref)}`,
    low !== null && `low ${money(low)}`,
    high !== null && `peak ${money(high)}`,
    price !== null && `now ${money(price)}`,
    target !== undefined && `target ${money(target)}`,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <article className="call">
      <div className="call__head">
        <div>
          <p className="call__meta">
            <span className="call__ticker">{call.ticker}</span>
            {call.exchange && <span>{call.exchange}</span>}
            {call.rating && (
              <span className={`rating rating--${call.rating.toLowerCase()}`}>
                {call.rating}
              </span>
            )}
          </p>
          <h2 className="call__title">
            <Link href={`/reports/${call.slug}`}>{call.title}</Link>
          </h2>
        </div>
        <p className="call__return">
          <span className="call__return-value">
            {price !== null ? pctFrom(price, ref) : "—"}
          </span>
          <span className="call__return-label">Return since publication</span>
        </p>
      </div>

      <svg className="range" width="100%" height="24" role="img" aria-label={summary}>
        <line className="range__axis" x1="2%" x2="98%" y1="12" y2="12" />
        {low !== null && high !== null && (
          <>
            <rect
              className="range__bar"
              x={x(low)}
              y="9"
              width={`${pos(high) - pos(low)}%`}
              height="6"
            />
            <Mark kind="end" x={x(low)} />
            <Mark kind="end" x={x(high)} />
          </>
        )}
        <Mark kind="ref" x={x(ref)} />
        {target !== undefined && <Mark kind="target" x={x(target)} />}
        {price !== null && <Mark kind="now" x={x(price)} />}
      </svg>

      <dl className="call__figures">
        <Figure
          label="Published"
          mark="ref"
          value={money(ref)}
          notes={[formatDate(call.date, "short")]}
        />
        <Figure
          label="Now"
          mark="now"
          value={price !== null ? money(price) : "—"}
          notes={price !== null ? [pctFrom(price, ref)] : []}
        />
        {isDownCall ? [lowFigure, peakFigure] : [peakFigure, lowFigure]}
        <Figure
          label="Target"
          mark="target"
          value={target !== undefined ? money(target) : "—"}
          notes={[
            progress,
            target !== undefined && price !== null
              ? `${pctFrom(target, price)} from today`
              : null,
          ]}
        />
      </dl>
    </article>
  );
}
