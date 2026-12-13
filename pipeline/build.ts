/** Reads every cached post and writes the two files the site serves. node pipeline/build.ts */
import fs from "node:fs";
import path from "node:path";
import { read, readPay, RULES_VERSION, type Finding } from "../lib/read.ts";
import { inUS } from "../lib/place.ts";
import { AUTH, DEGREES, judge, tally, unpack, type Packed } from "../lib/board.ts";
import { EXAMPLES } from "../lib/people.ts";

const CACHE = process.env.CACHE_DIR ?? ".cache";
const OUT = "public/data";
const { jobs, metros, fetched_at } = JSON.parse(fs.readFileSync(path.join(CACHE, "list.json"), "utf8"));
const details = new Map<string, any>();
for (const line of fs.readFileSync(path.join(CACHE, "details.jsonl"), "utf8").split("\n")) {
  if (!line) continue;
  try { const d = JSON.parse(line); details.set(d.id, d); } catch { /* torn line */ }
}

// Interleave companies' newest roles the way the board does: newest first.
const live = jobs.filter((j: any) => details.has(j.id));
live.sort((a: any, b: any) => String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")));

const index = <T,>() => { const m = new Map<T, number>(); return { of: (v: T) => { if (!m.has(v)) m.set(v, m.size); return m.get(v)!; }, list: () => [...m.keys()] }; };
const fns = index<string>(), places = index<string>(), quotes = index<string>();
const companies = new Map<string, number>();
const companyRows: Packed["companies"] = [];
const metroKeys = Object.keys(metros);
const inMetro = new Map<string, number>();
metroKeys.forEach((k, i) => metros[k].forEach((id: string) => inMetro.set(id, (inMetro.get(id) ?? 0) | (1 << i))));

const code = (f: Finding): (string | number)[] => {
  const v = f.kind === "auth" ? AUTH.indexOf(f.value) : f.kind === "degree" ? DEGREES.indexOf(f.value) : f.kind === "student" ? 1 : Math.floor(f.value);
  return [f.kind[0], v, quotes.of(f.quote)];
};

const p: Packed = { readAt: fetched_at, fns: [], metros: metroKeys, companies: companyRows, places: [], id: "", title: [], company: [], place: [], fn: [], metro: [], flags: [], pay: [], payText: [], day: [], findings: [] };
const now = Date.parse(fetched_at);
const said = { sponsorship: 0, restricted: 0, pay: 0, office: 0, years: 0, payOnlyInText: 0 };
const speedrun = { total: 0, sponsorship: 0, pay: 0, office: 0, years: 0 };
let agree = 0, compared = 0;
const FLOOR: Record<string, number> = { "no experience": 0, "under 1 yr": 0, "1 to 2 yrs": 1, "3 to 5 yrs": 3, "6 to 9 yrs": 6, "10 to 14 yrs": 10, "15+ yrs": 15 };
const LEVEL: Record<string, number> = { senior: 1, staff: 2, exec: 2 };
const BAND: Record<string, [number, number]> = { "1 to 2 yrs": [1, 2], "3 to 5 yrs": [3, 5], "6 to 9 yrs": [6, 9], "10 to 14 yrs": [10, 14], "15+ yrs": [15, 99] };

for (const j of live) {
  const d = details.get(j.id);
  const found = read(d.description_text ?? "");
  const name = j.company;
  if (!companies.has(name)) {
    companies.set(name, companyRows.length);
    companyRows.push([name, j.company_slug, j.tier === "speedrun" ? 0 : j.tier === "a16z" ? 1 : 2]);
  }
  const us = inUS(j.location);
  const payText = j.comp_max ? null : readPay(d.description_text ?? "");
  const label = d.labels?.min_experience;
  const usdAnnual = j.comp_max && (!j.comp_currency || j.comp_currency === "USD") && (!j.comp_period || j.comp_period === "year");
  p.id += j.id.slice(0, 8);
  p.title.push(j.title.trim().replace(/\s+/g, " "));
  p.company.push(companies.get(name)!);
  p.place.push(places.of(j.location ?? ""));
  p.fn.push(j.function ? fns.of(j.function) : -1);
  p.metro.push(inMetro.get(j.id) ?? 0);
  p.flags.push((us === null ? 0 : us ? 1 : 2) | (j.remote ? 4 : 0) | (/^on-?site$/i.test(j.workplace_type ?? "") && !j.remote ? 8 : 0) | (j.seniority === "intern" ? 16 : 0) | ((LEVEL[j.seniority] ?? 0) << 5) | (((FLOOR[label] ?? -1) + 1) << 7));
  p.pay.push(usdAnnual ? [Math.round((j.comp_min ?? j.comp_max) / 1000), Math.round(j.comp_max / 1000)] : 0);
  // A lone figure can be cut mid-number, so only show complete ranges.
  p.payText.push(payText === null ? 0 : /^[$£€].*[$£€]/.test(payText) ? payText.replace(/\.00\b/g, "").replace(/\s*(?:-|–|—|to|and)\s*/, "–") : "In the post");
  p.day.push(j.published_at ? Math.max(0, Math.floor((now - Date.parse(j.published_at)) / 864e5)) : -1);
  p.findings.push(found.flatMap(code));

  const sponsorship = found.some((f) => f.kind === "auth" && ["sponsors", "sponsor_maybe", "no_sponsor"].includes(f.value));
  const years = found.find((f) => f.kind === "years");
  const office = found.some((f) => f.kind === "office") || j.remote;
  if (sponsorship) said.sponsorship++;
  if (found.some((f) => f.kind === "auth" && ["us_person", "citizen", "clearance"].includes(f.value))) said.restricted++;
  if (j.comp_max || payText) said.pay++;
  if (payText) said.payOnlyInText++;
  if (office) said.office++;
  if (years) said.years++;
  if (j.tier === "speedrun") {
    speedrun.total++;
    if (sponsorship) speedrun.sponsorship++;
    if (j.comp_max || payText) speedrun.pay++;
    if (office) speedrun.office++;
    if (years) speedrun.years++;
  }
  if (years && BAND[label]) {
    compared++;
    if ((years.value as number) >= BAND[label][0] && (years.value as number) <= BAND[label][1]) agree++;
  }
}
p.fns = fns.list();
p.places = places.list();

const board = unpack(p);
const examples = Object.fromEntries(EXAMPLES.map((e) => [e.key, tally(board.roles.map((r) => judge(r, e.you, board)))]));
const summary = { readAt: fetched_at, rules: RULES_VERSION, total: live.length, companies: companyRows.length, said, speedrun, experienceCheck: { compared, agree }, examples };

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, "board.json"), JSON.stringify(p));
fs.writeFileSync(path.join(OUT, "quotes.json"), JSON.stringify(quotes.list()));
fs.writeFileSync("lib/summary.json", JSON.stringify(summary, null, 2) + "\n");
console.log(JSON.stringify(summary, null, 1));
