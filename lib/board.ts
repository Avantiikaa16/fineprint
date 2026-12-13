/**
 * The board as the browser sees it, and the arithmetic of who it is open to.
 * Pure functions over plain data: no framework, no network.
 */
import type { Auth } from "./read.ts";

export const AUTH: Auth[] = ["sponsors", "sponsor_maybe", "no_sponsor", "us_person", "us_person_maybe", "citizen", "clearance", "clearance_maybe"];
export const DEGREES = ["bachelor", "master", "phd"] as const;

/** [what, value, index into quotes.json] — auth values index AUTH, degree values index DEGREES */
export type PackedFinding = [kind: "a" | "y" | "o" | "d" | "s", value: number, quote: number];

export interface Role {
  id: string; // first 8 hex of the job id, which the Speedrun API accepts
  title: string;
  company: number;
  location: string;
  fn: number; // index into fns, -1 when the board has not filed it
  metros: number; // bitmask over Board.metros
  us: 0 | 1 | 2; // 0 unknown, 1 US, 2 abroad
  remote: boolean;
  onsite: boolean; // the board lists it as on-site
  intern: boolean; // the board files it as an internship
  floor: number; // fewest years in the board's own experience label, -1 when it has none
  level: 0 | 1 | 2; // the board files it as senior (1), or as staff, director and up (2)
  pay: [number, number] | null; // posted annual USD, thousands
  payText: string | null; // pay stated in the text when the board's own pay field is empty
  day: number; // days before the board was read
  findings: PackedFinding[];
}

export interface Board {
  readAt: string;
  total: number;
  fns: string[];
  metros: string[];
  companies: [name: string, slug: string | null, tier: 0 | 1 | 2][]; // 0 speedrun, 1 a16z, 2 wider market
  roles: Role[];
}

export type Status = "citizen" | "resident" | "sponsor";
export type Education = "none" | "bachelor" | "master" | "phd" | "student";

export interface You {
  fn: string; // "" = any
  place: string; // "us" | "remote" | "any" | metro key
  years: number;
  education: Education;
  status: Status;
  days: number; // most days a week in an office
}

export type Reason = "field" | "place" | "years" | "level" | "intern" | "onsite" | "status" | "office" | "degree" | "student";

/** Cuts you can already make with the board's own filters, versus ones only the text of the post reveals. */
export const FILTERABLE: Reason[] = ["field", "place", "years", "level", "intern", "onsite"];
export const FINE_PRINT: Reason[] = ["status", "office", "degree", "student"];

export interface Verdict {
  reason: Reason | null; // null: nothing in the post rules you out
  quote: number; // sentence behind the reason, -1 when the cut came from a board field
  fine: boolean; // only the text of the post revealed it
  ask: number; // quote index of a condition that might matter: case-by-case sponsorship, possible licence
  yes: number; // quote index where the post says it sponsors
}

const OPEN: Verdict = { reason: null, quote: -1, fine: false, ask: -1, yes: -1 };
const RANK: Record<Education, number> = { none: 0, bachelor: 1, master: 2, phd: 3, student: 0 };

/** Which readings of a post shut out each status. */
const SHUTS: Record<Status, Auth[]> = {
  citizen: [],
  resident: ["citizen", "clearance"], // a US security clearance requires citizenship
  sponsor: ["citizen", "clearance", "us_person", "no_sponsor"],
};
const MAYBE: Record<Status, Auth[]> = {
  citizen: [],
  resident: ["clearance_maybe"],
  sponsor: ["us_person_maybe", "clearance_maybe", "sponsor_maybe"],
};

export function judge(role: Role, you: You, board: Board): Verdict {
  const cut = (reason: Reason, quote = -1, fine = FINE_PRINT.includes(reason)): Verdict => ({ ...OPEN, reason, quote, fine });

  if (you.fn && board.fns[role.fn] !== you.fn) return cut("field");

  if (you.place === "us" && role.us === 2) return cut("place");
  if (you.place === "remote" && (!role.remote || role.us === 2)) return cut("place");
  const metro = board.metros.indexOf(you.place);
  if (metro >= 0 && !(role.metros & (1 << metro))) return cut("place");

  let office: PackedFinding | null = null;
  let degree: PackedFinding | null = null;
  let student: PackedFinding | null = null;
  let years: PackedFinding | null = null;
  const auth: PackedFinding[] = [];
  for (const f of role.findings) {
    if (f[0] === "a") auth.push(f);
    else if (f[0] === "o") office = f;
    else if (f[0] === "d") degree = f;
    else if (f[0] === "s") student = f;
    else years = f;
  }

  // The board labels most posts with an experience band; where it has not, only the text says.
  if (years && years[1] > you.years) return cut("years", years[2], role.floor < 0);
  if (!years && role.floor > you.years) return cut("years");
  // Nobody with two years filters for staff roles, even when the post names no number.
  if (!years && (role.level === 2 ? you.years < 6 : role.level === 1 && you.years < 3)) return cut("level");

  if (role.intern && you.education !== "student") return cut("intern");
  if (you.days < 5 && role.onsite && !office) return cut("onsite");

  for (const value of SHUTS[you.status]) {
    const hit = auth.find((f) => AUTH[f[1]] === value);
    if (hit) return cut("status", hit[2]);
  }
  if (office && office[1] > you.days) return cut("office", office[2]);
  if (student && you.education !== "student") return cut("student", student[2]);
  if (degree && you.education !== "student" && degree[1] + 1 > RANK[you.education]) return cut("degree", degree[2]);

  const ask = auth.find((f) => MAYBE[you.status].includes(AUTH[f[1]]));
  const yes = you.status === "sponsor" ? auth.find((f) => AUTH[f[1]] === "sponsors") : undefined;
  return { ...OPEN, ask: ask ? ask[2] : -1, yes: yes ? yes[2] : -1 };
}

export interface Tally {
  open: number;
  byFilter: number; // ruled out by things the board can already filter on
  byFinePrint: number;
  reasons: Record<Reason, number>;
  sponsors: number; // open roles that say they sponsor
  ask: number;
}

export function tally(verdicts: Verdict[]): Tally {
  const reasons = Object.fromEntries([...FILTERABLE, ...FINE_PRINT].map((r) => [r, 0])) as Record<Reason, number>;
  const t: Tally = { open: 0, byFilter: 0, byFinePrint: 0, reasons, sponsors: 0, ask: 0 };
  for (const v of verdicts) {
    if (v.reason === null) {
      t.open++;
      if (v.yes >= 0) t.sponsors++;
      if (v.ask >= 0) t.ask++;
    } else {
      reasons[v.reason]++;
      if (v.fine) t.byFinePrint++;
      else t.byFilter++;
    }
  }
  return t;
}

/** What an open role still leaves unsaid, for this person. */
export function unsaid(role: Role, you: You): ("sponsorship" | "office" | "pay" | "years")[] {
  const has = (k: string) => role.findings.some((f) => f[0] === k);
  const out: ReturnType<typeof unsaid> = [];
  if (you.status === "sponsor" && !role.findings.some((f) => f[0] === "a" && ["sponsors", "no_sponsor", "sponsor_maybe"].includes(AUTH[f[1]]))) out.push("sponsorship");
  if (!role.pay && !role.payText) out.push("pay");
  if (!role.remote && !has("o")) out.push("office");
  if (!has("y")) out.push("years");
  return out;
}

// --- wire format: columnar, because 19,000 objects' worth of key names is most of the file ---

export interface Packed {
  readAt: string;
  fns: string[];
  metros: string[];
  companies: Board["companies"];
  places: string[];
  id: string; // 8 chars each, concatenated
  title: string[];
  company: number[];
  place: number[];
  fn: number[];
  metro: number[];
  flags: number[]; // us (2 bits) | remote | onsite | intern | level (2 bits) | floor + 1 (5 bits)
  pay: (0 | [number, number])[];
  payText: (0 | string)[];
  day: number[];
  findings: (string | number)[][]; // flattened triples
}

export function unpack(p: Packed): Board {
  const roles = p.title.map((title, i): Role => {
    const flat = p.findings[i];
    const findings: PackedFinding[] = [];
    for (let k = 0; k < flat.length; k += 3) findings.push([flat[k], flat[k + 1], flat[k + 2]] as PackedFinding);
    const g = p.flags[i];
    return {
      id: p.id.slice(i * 8, i * 8 + 8), title, company: p.company[i], location: p.places[p.place[i]], fn: p.fn[i], metros: p.metro[i],
      us: (g & 3) as Role["us"], remote: !!(g & 4), onsite: !!(g & 8), intern: !!(g & 16), level: ((g >> 5) & 3) as Role["level"], floor: ((g >> 7) & 31) - 1,
      pay: p.pay[i] || null, payText: p.payText[i] || null, day: p.day[i], findings,
    };
  });
  return { readAt: p.readAt, total: roles.length, fns: p.fns, metros: p.metros, companies: p.companies, roles };
}
