/**
 * Walks the public Speedrun jobs API and caches every live posting locally.
 *
 *   node pipeline/fetch.ts
 *
 * - Identifies itself with ?source= as the API's ground rules ask.
 * - Incremental: a description is only fetched the first time an id appears.
 * - Backs off on 429/5xx. Full text stays in the cache dir and is never
 *   committed or served; only short quotes and links leave this machine.
 */
import fs from "node:fs";
import path from "node:path";

const API = "https://speedrun-talent-network.com/api/v1";
const SOURCE = "fineprint";
const CACHE = process.env.CACHE_DIR ?? ".cache";
const CONCURRENCY = Number(process.env.CONCURRENCY ?? 6);
const LIST = path.join(CACHE, "list.json");
const DETAILS = path.join(CACHE, "details.jsonl");

fs.mkdirSync(CACHE, { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function get(url: string, tries = 6): Promise<any> {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: { "user-agent": "fineprint-pipeline/1.0" }, signal: AbortSignal.timeout(30_000) });
      if (res.ok) return await res.json();
      if (res.status === 404) return null;
      const wait = Number(res.headers.get("retry-after")) * 1000 || 2 ** i * 1500;
      console.warn(`${res.status} waiting ${wait}ms`);
      await sleep(wait);
    } catch (e) {
      console.warn(`${(e as Error).message}, retrying`);
      await sleep(2 ** i * 1000);
    }
  }
  throw new Error(`gave up on ${url}`);
}

async function walkSlice(params: Record<string, string>, jobs: Map<string, any>) {
  let cursor: string | null = null;
  let total = 0;
  let seen = 0;
  do {
    const u = new URL(`${API}/jobs`);
    for (const [k, v] of Object.entries({ sort: "new", source: SOURCE, ...params })) u.searchParams.set(k, v);
    if (cursor) u.searchParams.set("cursor", cursor);
    const page = await get(u.href);
    total = page.total;
    seen += page.jobs.length;
    for (const j of page.jobs) jobs.set(j.id, j);
    cursor = page.next_cursor;
  } while (cursor);
  return { total, seen };
}

/**
 * The API serves at most 201 pages (10,050 roles) per query, by cursor as well
 * as by page number. The whole board is larger than that, so walk it in slices
 * and check the sum against the total the API reports.
 */
async function walkList() {
  const jobs = new Map<string, any>();
  const head = await get(`${API}/jobs?source=${SOURCE}`);
  const tiers = head.facets.portfolio.map((f: any) => f.v);
  for (const portfolio of tiers) {
    const first = await get(`${API}/jobs?portfolio=${portfolio}&source=${SOURCE}`);
    const slices: Record<string, string>[] = first.total <= 10_000
      ? [{ portfolio }]
      : [...first.facets.fn.map((f: any) => ({ portfolio, fn: f.v })), { portfolio, lvl: "_" }, { portfolio }];
    for (const s of slices) {
      const r = await walkSlice(s, jobs);
      console.log(JSON.stringify(s), `${r.seen}/${r.total}`, `running ${jobs.size}/${head.total}`);
    }
  }
  // Ask the API which roles it files under each metro rather than re-deriving it
  // from free-text locations, so a place here means what it means on the board.
  const metros: Record<string, string[]> = {};
  for (const { v } of head.facets.metro) {
    const found = new Map<string, any>();
    await walkSlice({ metro: v }, found);
    metros[v] = [...found.keys()];
    for (const [id, j] of found) jobs.set(id, j);
  }
  // A truncated walk would silently shrink the board, so refuse it.
  if (jobs.size < head.total * 0.97) throw new Error(`walk returned ${jobs.size} of ${head.total}`);
  fs.writeFileSync(LIST, JSON.stringify({ fetched_at: new Date().toISOString(), total: head.total, metros, jobs: [...jobs.values()] }));
  return [...jobs.values()];
}

const jobs = process.env.SKIP_LIST ? JSON.parse(fs.readFileSync(LIST, "utf8")).jobs : await walkList();
const have = new Set<string>();
if (fs.existsSync(DETAILS)) {
  for (const line of fs.readFileSync(DETAILS, "utf8").split("\n")) {
    if (line) try { have.add(JSON.parse(line).id); } catch { /* torn last line from an interrupted run */ }
  }
}
// speedrun first, so a partial run is still useful for the roles that matter most
const rank: Record<string, number> = { speedrun: 0, a16z: 1 };
const todo = jobs.filter((j: any) => !have.has(j.id)).sort((a: any, b: any) => (rank[a.tier] ?? 2) - (rank[b.tier] ?? 2));
console.log(`${jobs.length} live, ${have.size} cached, ${todo.length} to fetch`);

const out = fs.createWriteStream(DETAILS, { flags: "a" });
let n = 0, i = 0, failed = 0;
await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
  while (i < todo.length) {
    const j = todo[i++];
    try {
      const d = await get(`${API}/jobs/${j.id}?source=${SOURCE}`);
      if (d?.job) out.write(JSON.stringify(d.job) + "\n");
    } catch { failed++; }
    if (++n % 500 === 0) console.log(`details ${n}/${todo.length}`);
  }
}));
out.end();
console.log(`done, ${failed} failed`);
