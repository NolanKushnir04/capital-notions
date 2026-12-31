/**
 * One-time backfill of daily closes for a tracked report, from a CSV file.
 *
 *   node --env-file=.env.local scripts/import-closes.mjs CMPS "C:/path/CMPS.csv"
 *   ...add --write to save. Without it, this only checks the file.
 *
 * The CSV needs a "Date" column (YYYY-MM-DD or MM/DD/YYYY) and a "Close" or
 * "Close/Last" column. Rows before the publication date are ignored.
 * Keep the CSV out of this repo: the repo is public.
 */
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const write = args.includes("--write");
const [ticker, file] = args.filter((a) => a !== "--write");
const fail = (msg) => {
  console.error(msg);
  process.exit(1);
};
if (!ticker || !file) fail("Usage: import-closes.mjs TICKER file.csv [--write]");

const dir = path.join(process.cwd(), "content", "reports");
const report = fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".md"))
  .map((f) => matter(fs.readFileSync(path.join(dir, f), "utf8")).data)
  .filter((d) => d.ticker === ticker)
  .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
if (!report) fail(`No report found for ${ticker}.`);
const published = new Date(report.date).toISOString().slice(0, 10);

// Splits one CSV line, allowing quoted cells such as "1,234.50".
const cells = (line) =>
  [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => (m[2] ?? m[1]).trim());

const lines = fs.readFileSync(file, "utf8").replace(/^\uFEFF/, "").split(/\r?\n/).filter((l) => l.trim());
const header = cells(lines[0]).map((h) => h.toLowerCase());
const dateCol = header.indexOf("date");
const closeCol = header.findIndex((h) => h === "close" || h === "close/last");
if (dateCol < 0 || closeCol < 0) fail(`Need Date and Close columns. Found: ${header.join(", ")}`);

const byDay = new Map();
for (const [i, line] of lines.slice(1).entries()) {
  const c = cells(line);
  const us = c[dateCol].match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const day = us ? `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}` : c[dateCol];
  const close = Number(c[closeCol]?.replace(/[$,]/g, ""));
  const parsed = new Date(day);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || isNaN(parsed) || !(close > 0)) fail(`Row ${i + 2} is not readable: ${line}`);
  if ([0, 6].includes(parsed.getUTCDay())) fail(`Row ${i + 2} is a weekend (${day}). Are the dates day-first?`);
  if (byDay.has(day)) fail(`${day} appears twice.`);
  if (day >= published) byDay.set(day, close);
}

const rows = [...byDay].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, close]) => ({ ticker, day, close, source: "import" }));
if (!rows.length) fail(`No rows on or after publication (${published}).`);

const high = rows.reduce((a, b) => (b.close > a.close ? b : a));
const low = rows.reduce((a, b) => (b.close < a.close ? b : a));
console.log(`${ticker}: published ${published} at ${report.priceAtPublication}`);
console.log(`${rows.length} closes, ${rows[0].day} to ${rows.at(-1).day}`);
console.log(`Peak ${high.close} on ${high.day}; low ${low.close} on ${low.day}`);
console.log(`First close: ${rows[0].close} (compare with the reference price)`);

const days = (a, b) => (new Date(b) - new Date(a)) / 86400000;
if (days(published, rows[0].day) > 5) console.warn("WARNING: history starts more than 5 days after publication, so the site will not show it.");
rows.slice(1).forEach((r, i) => {
  if (days(rows[i].day, r.day) > 4) console.warn(`WARNING: gap between ${rows[i].day} and ${r.day}.`);
  if (Math.abs(r.close / rows[i].close - 1) > 0.4) console.warn(`WARNING: large move on ${r.day} (${rows[i].close} to ${r.close}). Check for a stock split.`);
});

if (!write) {
  console.log("Check only, nothing saved. Add --write to save.");
} else {
  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
  const { error } = await db.from("daily_closes").upsert(rows);
  if (error) fail(`Not saved: ${error.message}`);
  console.log(`Saved ${rows.length} rows.`);
}
