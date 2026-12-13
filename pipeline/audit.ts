/** Print readings for eyeballing: node pipeline/audit.ts <kind[:value]> [n] [seed] */
import fs from "node:fs";
import path from "node:path";
import { read } from "../lib/read.ts";

const [spec = "auth", n = "30", seed = "1"] = process.argv.slice(2);
const [kind, value] = spec.split(":");
const rows = fs.readFileSync(path.join(process.env.CACHE_DIR ?? ".cache", "details.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
let x = Number(seed);
const rand = () => ((x = (x * 48271) % 2147483647) / 2147483647);
const counts: Record<string, number> = {};
const hits: string[] = [];
for (const r of rows) {
  for (const f of read(r.description_text ?? "")) {
    const key = `${f.kind}:${f.value}`;
    counts[key] = (counts[key] ?? 0) + 1;
    if (f.kind === kind && (!value || String(f.value) === value)) hits.push(`[${f.value}] ${r.company} | ${r.title.slice(0, 50)} | ${f.quote}`);
  }
}
if (seed === "1") console.log(rows.length, JSON.stringify(counts));
const seen = new Set<string>();
hits.sort(() => rand() - 0.5);
for (const h of hits) {
  const k = h.split(" | ")[2].slice(0, 70);
  if (seen.has(k)) continue;
  seen.add(k);
  console.log(h);
  if (seen.size >= Number(n)) break;
}
