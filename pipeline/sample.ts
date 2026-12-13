/** A fixed random sample of readings for checking by eye. node pipeline/sample.ts > docs/audit-sample.tsv */
import fs from "node:fs";
import path from "node:path";
import { read } from "../lib/read.ts";
const QUOTA: Record<string, number> = { auth: 60, office: 25, degree: 20, student: 20, years: 25 };
let x = Number(process.argv[2] ?? 20261213);
const rand = () => ((x = (x * 48271) % 2147483647) / 2147483647);
const rows = fs.readFileSync(path.join(process.env.CACHE_DIR ?? ".cache", "details.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).sort((a, b) => a.id.localeCompare(b.id));
for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
const perCompany = new Map<string, number>();
console.log(["id", "company", "reading", "under heading", "quote"].join("\t"));
for (const r of rows) {
  const text: string = r.description_text ?? "";
  for (const f of read(text)) {
    const k = `${f.kind}${r.company}`;
    if (!QUOTA[f.kind] || (perCompany.get(k) ?? 0) >= 3) continue; // no more than three from any one template
    perCompany.set(k, (perCompany.get(k) ?? 0) + 1);
    QUOTA[f.kind]--;
    const heading = text.slice(0, f.at).split("\n").map((l) => l.trim()).filter((l) => l && !/^[-•·*]/.test(l) && l.length < 90).pop() ?? "";
    console.log([r.id.slice(0, 8), r.company, `${f.kind}:${f.value}`, heading.slice(0, 50), f.quote.replace(/\s+/g, " ")].join("\t"));
  }
}
