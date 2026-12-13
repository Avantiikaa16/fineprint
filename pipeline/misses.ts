/** Sentences that mention a topic in posts where the reader found nothing on it. node pipeline/misses.ts <kind> <regex> [n] */
import fs from "node:fs";
import path from "node:path";
import { read, sentences } from "../lib/read.ts";
const [kind, rx, n = "60"] = process.argv.slice(2);
const re = new RegExp(rx, "i");
const c = new Map<string, number>();
let posts = 0;
for (const l of fs.readFileSync(path.join(process.env.CACHE_DIR ?? ".cache", "details.jsonl"), "utf8").split("\n").filter(Boolean)) {
  const r = JSON.parse(l);
  const t = r.description_text ?? "";
  if (!re.test(t) || read(t).some((f) => f.kind === kind)) continue;
  posts++;
  for (const s of sentences(t)) if (re.test(s.text) && !/regardless of|without regard|discriminat|equal.{0,12}opportunit/i.test(s.text)) c.set(s.text.slice(0, 260), (c.get(s.text.slice(0, 260)) ?? 0) + 1);
}
console.log("posts", posts);
for (const [k, v] of [...c].sort((a, b) => b[1] - a[1]).slice(0, Number(n))) console.log(v, k);
