/**
 * The reader. Takes the text of a job post and returns the conditions in it
 * that decide whether a person can apply, each with the sentence it came from.
 *
 * Rules, not a model, on purpose:
 *   - every finding is a verbatim slice of the post, so it can be checked
 *   - the same post always reads the same way
 *   - reading 19,000 posts costs nothing and runs in a browser
 *
 * The reader prefers silence to a guess. A missed condition shows up as "the
 * post doesn't say"; a wrong one would hide a job from someone who needs it.
 */

export const RULES_VERSION = 1;

export type Auth =
  | "sponsors" // says it sponsors visas
  | "sponsor_maybe" // case by case, not guaranteed, some teams only
  | "no_sponsor" // says it will not sponsor
  | "us_person" // citizen, green card, refugee or asylee
  | "us_person_maybe" // same, or able to get an export licence; or "may be required"
  | "citizen" // US citizens only
  | "clearance" // needs a US security clearance, or eligibility for one
  | "clearance_maybe";

export type Finding =
  | { kind: "auth"; value: Auth; quote: string; at: number; to: number }
  | { kind: "years"; value: number; quote: string; at: number; to: number }
  | { kind: "office"; value: number; quote: string; at: number; to: number }
  | { kind: "degree"; value: "bachelor" | "master" | "phd"; quote: string; at: number; to: number }
  | { kind: "student"; value: true; quote: string; at: number; to: number };

interface Sentence {
  text: string;
  at: number;
  bullet: boolean;
  optional: boolean; // sits under a "nice to have" heading
}

const NUM: Record<string, number> = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12, fifteen: 15,
};
const toNum = (s: string) => NUM[s.toLowerCase()] ?? Number(s);

const OPTIONAL_HEADING = /nice[- ]to[- ]have|preferred|bonus|desired|pluses|\bplus\b|extra credit|even better|ideal|stand ?out|sets? you apart|not required|optional|good to have|great to have|helpful|icing/i;
const SOFT = /\bprefer|\bplus\b|\bbonus\b|\bdesir|\bideal|nice to have|not required|not a requirement|a strong asset|advantage/i;
const EEO = /regardless of|without regard|discriminat|on the basis of|equal[- ](employment[- ])?opportunit|all qualified applicants|\bEEO\b/i;

/** Split into sentences without breaking on "U.S." or "B.S.", keeping offsets into the original text. */
export function sentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  let optional = false;
  let offset = 0;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const lineAt = offset + raw.indexOf(line);
    offset += raw.length + 1;
    if (!line) continue;
    const bullet = /^[-•·*●▪–]\s/.test(line);
    // Some posts list requirements without bullets, so a short line only counts as a
    // heading if it doesn't read like a requirement itself.
    const heading = !bullet && line.length < 90 && (/:$/.test(line) || (!/[.!;,]$/.test(line) && !/\d|degree|bachelor|master|ph\.?d|clearance|ability to|experience (?:in|with)|\bMS\b|\bBS\b/i.test(line)));
    if (heading) optional = OPTIONAL_HEADING.test(line);
    const masked = line
      .replace(/\b(?:[A-Za-z]\.){2,}/g, (m) => m.replace(/\./g, "\u0001"))
      .replace(/\b(?:Inc|Ph|Dr|Mr|Ms|vs|etc|approx|No|Sec|St|incl)\./g, (m) => m.replace(/\./g, "\u0001"));
    let start = 0;
    const re = /[.!?]["”)]?\s+(?=["“(]?[A-Z0-9])/g;
    const push = (from: number, to: number) => {
      const slice = line.slice(from, to);
      const t = slice.trim();
      if (t) out.push({ text: t, at: lineAt + from + slice.indexOf(t), bullet: bullet && from === 0, optional });
    };
    for (let m; (m = re.exec(masked)); ) {
      push(start, m.index + m[0].length);
      start = m.index + m[0].length;
    }
    push(start, line.length);
  }
  return out;
}

/** Shorten a long sentence around the part that matters, on word boundaries. */
function trim(text: string, index: number, length: number, max = 260): string {
  const clean = (s: string) => s.replace(/^[-•·*●▪–]\s+/, "").trim();
  if (text.length <= max) return clean(text);
  const pad = Math.max(30, Math.floor((max - length) / 2));
  let from = Math.max(0, index - pad);
  let to = Math.min(text.length, index + length + pad);
  while (from > 0 && !/\s/.test(text[from - 1])) from--;
  while (to < text.length && !/\s/.test(text[to])) to++;
  return (from > 0 ? "… " : "") + clean(text.slice(from, to)) + (to < text.length ? " …" : "");
}

const US = "(?:U\\.?\\s?S\\.?(?:A\\.?)?|United States|American)";
const CITIZEN = new RegExp(`\\b${US}\\s+citizen(?:ship|s)?\\b`, "i");
const PERSON = new RegExp(`\\b${US}\\s*[-‐‑]?\\s*["“']?person(?:s|\\(s\\))?\\b`, "i");
const RESIDENT = /permanent residen|green[- ]card|protected individual|refugee|asylee/i;
const NO_RESIDENT = /(unable|not able|cannot|not)\b[^.]{0,30}(green[- ]card|permanent residen)/i;
const DEMAND = /\bmust\b|\brequire|\bonly\b|\bneed(?:s|ed)? to\b|\bmandatory\b|\bnecessary\b|\bhas to\b|\bhave to\b/i;
const HEDGE = /\bmay (?:also )?(?:be|need|require)|\bmight\b|\bdepending on\b|\bsome (?:roles|positions)\b|\bcertain (?:roles|positions)\b|\bif applicable\b|\bmay have to\b|\bcontingent\b/i;
const LICENCE = /(?:or|and\/or)\b[^.]{0,60}\b(?:eligible|eligibility|able|ability|otherwise|authoriz|qualif)[^.]{0,90}(?:obtain|receive|authoriz|comply|licen[sc]e|access)|export licen[sc]e|licen[sc]e exception/i;

const IMMIGRATION = /\bvisas?\b|H-?1B|\bOPT\b|\bCPT\b|immigration|work (?:permit|authori[sz]ation)|employment authori[sz]ation|authori[sz]ed to work|eligible to work|legally authori/i;
const NOT_IMMIGRATION = /clearance|event|conference|lunch|sponsored (?:medical|health|life|disability|401|plan|benefit)|executive sponsor|insurance|membership/i;
const NEG = "(?:unable|not able|cannot|can ?not|can['’]t|won['’]t|will not|do(?:es)? not|don['’]t|doesn['’]t|isn['’]t|aren['’]t|is not|are not|not (?:currently|presently)|not offering|no longer|not in a position|not)";
const NO_SPONSOR = [
  new RegExp(`\\b${NEG}\\b[^.;]{0,90}\\bsponsor(?:s|ing|ship)?\\b`, "i"),
  /\bsponsorship\b[^.;]{0,60}\b(?:not|unavailable|isn['’]t)\b(?! guarantee)/i,
  /\bwithout\b[^.;]{0,70}\bsponsorship\b/i,
  /\bno (?:visa |work |immigration |employment )*sponsorship\b/i,
  /\bneed visa sponsorship\b[^.;]{0,20}\bdo not apply/i,
  /\bmay not be able to employ\b.*\bsponsorship\b/i,
];
const YES_SPONSOR = [
  /\b(?:we|will|can|do|also|company|happy to|able to|open to|willing to)\b[^.;]{0,30}\bsponsor(?:ing)?\b[^.;]{0,50}\b(?:visas?|H-?1B|candidates|work permits?|green cards?|immigration)\b/i,
  /\b(?:offer|provide|provides|offers|support|supports)\b[^.;]{0,40}\b(?:visa|H-?1B|immigration)\b[^.;]{0,15}\bsponsorship\b/i,
  /\bvisa sponsorship\b[^.;]{0,40}\b(?:available|offered|provided|supported|yes)\b/i,
  /\bsponsorship available\b/i,
  /^[-•·*]\s*(?:H-?1B |O-?1 )?visa sponsorships?(?:\s*(?:&|and|\+)[^.]{0,40})?$/i,
];
const CASE_BY_CASE = /case[- ]by[- ]case|not guarante|cannot guarantee|can['’]t guarantee|may (?:be able to )?(?:consider|sponsor|offer|provide)|for (?:select|certain|exceptional)|roles outside of|where (?:we can|possible)|based on (?:the )?business need|some (?:roles|positions)/i;
const NON_US_SCOPE = /\b(?:in|for) (?:the )?(?:UK|United Kingdom|India|Canada|Australia|Germany|Singapore|Japan|EU|Europe|Ireland|Israel|UAE)\b/i;

const CLEARANCE = /\bclearances?\b/i;
const CLEARANCE_KIND = /security|secret|\bTS\b|SCI\b|\bDoD\b|\bDOE\b|government|\bSAR\b|\bSAP\b|polygraph|clearance (?:required|eligib)|(?:obtain|hold|maintain|active|current)[^.]{0,40}clearance/i;
const CLEARANCE_OTHER = /customs|medical clearance|permit|data clearance|FDA|regulatory clearance|510\(k\)|ground clearance|clearance network|flight clearance|rights clearance|airworth|clearance of/i;
const CLEARANCE_FOREIGN = /australia|\bNV-?[12]\b|AGSVA|\bUK\b|united kingdom|british|\bSC\b clearance|\bDV\b|canad|\bNATO\b|japan|german|\bBPSS\b/i;
const CLEARANCE_NEED = /\bmust\b|require|\bactive\b|\bcurrent\b|\bhold|\bpossess|\bcapable\b|eligib|\babilit(?:y|ies)\b|\bable\b|\bobtain|\bmaintain/i;

/** The part of a sentence between semicolons that contains a match. */
function clause(t: string, m: RegExpMatchArray): string {
  const at = m.index ?? 0;
  const from = t.lastIndexOf(";", at) + 1;
  const to = t.indexOf(";", at);
  return t.slice(from, to < 0 ? t.length : to);
}

function readAuth(all: Sentence[]): Finding[] {
  const best = new Map<Auth, Finding>();
  const add = (value: Auth, s: Sentence, m: RegExpMatchArray | null) => {
    if (best.has(value)) return;
    best.set(value, { kind: "auth", value, quote: trim(s.text, m?.index ?? 0, m?.[0].length ?? 0), at: s.at, to: s.at + s.text.length });
  };

  all.forEach((s, i) => {
    const t = s.text;
    if (EEO.test(t)) return;
    const next = all[i + 1]?.text ?? "";

    if (/sponsor/i.test(t) && !(NOT_IMMIGRATION.test(t) && !IMMIGRATION.test(t))) {
      const context = IMMIGRATION.test(t) || /sponsorship/i.test(t);
      const no = context && !/clearance|sponsorship for an export/i.test(t) && NO_SPONSOR.map((r) => t.match(r)).find(Boolean);
      const yes = IMMIGRATION.test(t) && YES_SPONSOR.map((r) => t.match(r)).find(Boolean);
      const foreign = NON_US_SCOPE.test(t) && !/\bU\.?S\.?(?:A\.?)?\b|United States|H-?1B/.test(t);
      if (foreign) { /* says nothing about the US */ }
      else if (context && IMMIGRATION.test(t + next) && CASE_BY_CASE.test(t)) add("sponsor_maybe", s, t.match(/sponsor\w*/i));
      else if (no && (IMMIGRATION.test(t) || /\b(?:future|employment|work|candidates|role|position)\b|^sponsorship\b/i.test(t))) add("no_sponsor", s, no);
      else if (yes) add("sponsors", s, yes);
    }

    const person = t.match(PERSON);
    const citizen = t.match(CITIZEN) ?? (RESIDENT.test(t) ? t.match(/\bcitizen(?:ship|s)?\b/i) : null);
    if ((person || citizen) && !/alien authorized to work/i.test(t)) {
      const m = (citizen ?? person)!;
      const demand = DEMAND.test(t) || /licen\w+ review/i.test(t) || (s.bullet && t.length < 110) || (t.length < 70 && /status|citizen/i.test(t));
      if (demand && !SOFT.test(clause(t, m)) && !s.optional) {
        const open = (LICENCE.test(t) || /licens\w+ review|license review/i.test(t)) && !NO_RESIDENT.test(t);
        const widened = person || (RESIDENT.test(t) && !NO_RESIDENT.test(t));
        if (open || HEDGE.test(clause(t, m))) add("us_person_maybe", s, (open && t.match(LICENCE)) || m);
        else if (widened) add("us_person", s, m);
        else add("citizen", s, m);
      }
    }

    const c = t.match(CLEARANCE);
    if (c && CLEARANCE_KIND.test(t) && !CLEARANCE_OTHER.test(t) && !CLEARANCE_FOREIGN.test(t)) {
      if (/don['’]t need|do not need|no clearance|not required|click here|how to get/i.test(t)) return;
      if (SOFT.test(clause(t, c)) || s.optional || /requirements?:$/i.test(t)) return;
      if (/experience (?:hiring|recruiting|working|with)|candidates with|process(?:es|ing)\b/i.test(t)) return;
      if (HEDGE.test(clause(t, c))) add("clearance_maybe", s, c);
      else if (CLEARANCE_NEED.test(t) || (s.bullet && t.length < 70)) add("clearance", s, c);
    }
  });

  // A hard condition makes its own hedged version redundant.
  if (best.has("us_person") || best.has("citizen") || best.has("clearance")) {
    best.delete("us_person_maybe");
    best.delete("clearance_maybe");
  }
  // A definition ("a U.S. person is a citizen, permanent resident…") can read as
  // citizens-only when split. If the post accepts US persons anywhere, trust that,
  // unless it turns green card holders away outright.
  if (best.has("us_person") && best.has("citizen") && !NO_RESIDENT.test(best.get("citizen")!.quote)) best.delete("citizen");
  if (best.has("sponsor_maybe")) { best.delete("no_sponsor"); best.delete("sponsors"); }
  if (best.has("no_sponsor")) best.delete("sponsors");
  return [...best.values()];
}

const N = "(\\d{1,2}(?:\\.5)?|one|two|three|four|five|six|seven|eight|nine|ten|twelve|fifteen)";
const YEARS = new RegExp(`\\b${N}\\s*\\+?\\s*(?:(?:-|–|—|to)\\s*${N}\\s*\\+?\\s*)?(?:\\(\\d+\\)\\s*)?(?:or more |plus )?\\+?\\s*(?:years?|yrs?)\\b`, "gi");
const EXPERIENCE = /experience|background|track record|hands[- ]on|\bworking\b|building|managing|leading|selling|designing|developing|proven|professional|in (?:a|an) |shipping|running|carrying|writing|career/i;
const NOT_EXPERIENCE = /years? old|or older|years? of age|age of|sabbatical|vest|next \w+ years?|(?:past|last|over the|every|after|within|for|than|these|first|in (?:just|under|only)) (?:the )?(?:past |last )?(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)[+]?[ -](?:to \d+ )?years?|year[- ]over|founded|anniversary|tenure|401|parental|warranty|residency in|lived in|clearance|up to \d+ years|year track record|substitute|\bwe have a\b|\blaunched\b/i;
const DEGREE_WORD = /bachelor|master['’]?s|\bB\.?S\.?c?\b|\bM\.?S\.?c?\b|\bB\.?A\.?\b|ph\.?\s?d|degree/i;

/** "5+ years in software, ideally at a startup" still requires the five years. */
function core(t: string): string {
  return t.replace(/\([^)]*\)/g, "").split(/[;—]|,\s*(?=ideally|preferably|with |including|preferred)/i)[0];
}

function readYears(all: Sentence[]): Finding | null {
  let top: Finding | null = null;
  let ladder: Finding | null = null;
  for (const s of all) {
    const t = s.text;
    if (/\bideally with\b/i.test(t)) continue;
    if (s.optional || SOFT.test(core(t)) || NOT_EXPERIENCE.test(t)) continue;
    const hits = [...t.matchAll(YEARS)];
    if (!hits.length) continue;
    const leads = new RegExp(`^(?:[-•·*]\\s*)?(?:a )?(?:minimum|at least|typically|\\d)`, "i").test(t);
    if (!EXPERIENCE.test(t) && !(s.bullet && leads)) continue;
    if (!s.bullet && !/\+|at least|minimum|experience|require/i.test(t)) continue;
    const values = hits.map((h) => toNum(h[1]));
    // "8 years with a Bachelor's, 5 with a Master's": the post accepts the lowest rung.
    // "a degree, or 12 years instead": the years are a way round, not a minimum.
    if (/(?:degree|bachelor)[^.]*\bor\b[^.]{0,20}\d+\+? years[^.]*\bequivalent/i.test(t)) continue;
    const between = values.length > 1 ? t.slice(hits[0].index! + hits[0][0].length, hits[1].index!) : "";
    const alternatives = values.length > 1 && (DEGREE_WORD.test(t) || (/\bor\b/i.test(between) && !/\b(?:including|and at least|with at least)\b/i.test(between)));
    const value = Math.floor(alternatives ? Math.min(...values) : values[0]);
    if (value < 0 || value > 25) continue;
    const f: Finding = { kind: "years", value, quote: trim(t, hits[0].index!, hits[0][0].length), at: s.at, to: s.at + s.text.length };
    // "Engineer II: 2+ years / Engineer III: 5+ years": one post, several levels.
    if (/^(?:[-•·*]\s*)?(?:[\w/ ]{0,40}\b(?:I{1,3}|IV|V|L\d|P\d|E\d|[1-6])|associate|junior|mid(?:[- ]level)?|senior|staff|principal|level \w+)\b[^.]{0,30}[:–-]\s/i.test(t) && !/^[-•·*]?\s*\d/.test(t)) {
      if (!ladder || value < (ladder.value as number)) ladder = f;
    } else if (!top || value > (top.value as number)) top = f;
  }
  return ladder ?? top;
}

const OFFICE = /\boffice\b|on-?site|in[- ]person|hybrid|\bHQ\b/i;
const DAYS = new RegExp(`\\b${N}\\s*\\+?\\s*(?:(?:-|–|—|to|or)\\s*${N}\\s*\\+?\\s*)?(?:full )?(?:x|days?|times)\\s*(?:/|a|per|each|in[- ]office|on-?site|in[- ]person|in (?:the|our) office)?\\s*\\/?\\s*(?:week|wk)?`, "gi");
const WEEKDAY = /\b(?:Mon|Tues?|Wed(?:nes)?|Thurs?|Fri)(?:days?)?\b/gi;
const FULL = /\b(?:fully|100%|entirely) (?:in[- ]person|on-?site|in[- ]office)\b|in[- ]person every day|\bfull[- ]time (?:and |, )?in[- ]person\b|(?:five|5) on-?site days|every day in (?:the|our) office|(?:five|5)[- ]days?[- ](?:a |per )?week[- ](?:in|on)/i;
const NOT_OFFICE_DAYS = /onboarding|vacation|\bPTO\b|paid time|holiday|lunch|contractor|support a range|travel/i;

function readOffice(all: Sentence[]): Finding | null {
  for (const s of all) {
    const t = s.text;
    if (!OFFICE.test(t) || s.optional) continue;
    const full = t.match(FULL);
    if (full && !/remote|unless|\d\s*(?:-|–|to)\s*5/i.test(t)) return { kind: "office", value: 5, quote: trim(t, full.index!, full[0].length), at: s.at, to: s.at + s.text.length };
    if (NOT_OFFICE_DAYS.test(t)) continue;
    for (const m of t.matchAll(DAYS)) {
      const weekly = /week|wk/i.test(t.slice(m.index!, m.index! + m[0].length + 12));
      const attached = /in[- ]office|on-?site|in[- ]person|in (?:the|our) office/i.test(m[0]);
      if (!weekly && !attached) continue;
      const after = t.slice(m.index!, m.index! + m[0].length + 40);
      const before = t.slice(Math.max(0, m.index! - 30), m.index!);
      if (/remote|from home|WFH/i.test(after) && !OFFICE.test(after.split(/remote|from home|WFH/i)[0])) continue;
      if (/remote(?:ly)?\s*$|up to\s*$/i.test(before)) continue;
      const value = toNum(m[1]);
      if (value >= 1 && value <= 7) return { kind: "office", value, quote: trim(t, m.index!, m[0].length), at: s.at, to: s.at + s.text.length };
    }
    const days = new Set([...t.split(/optional/i)[0].matchAll(WEEKDAY)].map((d) => d[0].slice(0, 3).toLowerCase()));
    if (days.size >= 2 && days.size <= 5 && /require|expect|in[- ]office|on-?site|in[- ]person/i.test(t) && !/through|lunch|[–-]\s*fri/i.test(t)) {
      return { kind: "office", value: days.size, quote: trim(t, t.search(WEEKDAY), 10), at: s.at, to: s.at + s.text.length };
    }
  }
  return null;
}

const STUDENT = /\b(?:currently |actively |be )?(?:enrolled|enrollment|pursuing|working toward?s?)\b[^.]{0,90}\b(?:degree|program|programme|university|college|ph\.?\s?d|master['’]?s|bachelor['’]?s|MBA|MS|BS)\b|\bmust be a[^.]{0,30}\bstudent\b|\bopen to students\b|\bfull-time student\b/i;
const DEGREE_OUT = /equivalent|or (?:related |relevant |comparable |similar )?(?:\w+ ){0,3}experience|in lieu|\bor\b[^.]{0,40}\byears\b|\d\+? years[^.]{0,60}\bor\b|not (?:a )?require|we don['’]t care|self[- ]taught|bootcamp|whether|no degree|demonstrated|pay\b|alternatively|welcome|all education|year of|degree in 20\d\d/i;

function readDegree(all: Sentence[]): Finding | null {
  for (const s of all) {
    const t = s.text;
    if (s.optional || SOFT.test(t) || !DEGREE_WORD.test(t) || DEGREE_OUT.test(t) || STUDENT.test(t)) continue;
    const m =
      t.match(/\bbachelor['’]?s?\b|\bundergraduate (?:degree|or)|\b(?:college|university|4-year|four-year) degree|\bB\.?S\.?c?\.?(?=[\s,/]|$)(?=[^.]{0,60}(?:degree|\bin\b|\/|or M))|\bB\.?A\.?\/B\.?S|\b(?:engineering|science|technical|STEM|relevant|related) degree\b|\bdegree in\b/i) ??
      t.match(/\bmaster['’]?s?\b(?= (?:degree|in|or|of))|\badvanced degree|\bM\.?S\.?c?\.?(?= (?:in|or|degree))/i) ??
      t.match(/\bPh\.?\s?D\.?(?= (?:in|required|degree|with)|[.,]|$)/i);
    if (!m) continue;
    // "B.S., M.S., or Ph.D." asks for the lowest one listed.
    if (/^(?:ph|m)/i.test(m[0]) && /\bB\.?\s?S\b|\bB\.?\s?A\b/.test(t)) continue;
    if (!s.bullet && !/require|must|minimum|education/i.test(t)) continue;
    const value = /^ph/i.test(m[0]) ? "phd" : /^m|^advanced/i.test(m[0]) ? "master" : /^degree/i.test(m[0]) && /advanced|master/i.test(t) && !/bachelor/i.test(t) ? "master" : "bachelor";
    return { kind: "degree", value, quote: trim(t, m.index!, m[0].length), at: s.at, to: s.at + s.text.length };
  }
  return null;
}

function readStudent(all: Sentence[]): Finding | null {
  for (const s of all) {
    const m = s.text.match(STUDENT);
    if (!m || s.optional || SOFT.test(s.text)) continue;
    if (/recent(?:ly)? grad|or (?:have )?(?:recently )?(?:completed|graduated|hold)|completed or|you are pursuing|tuition|reimburse|or equivalent (?:work |professional )?experience|support|mentor/i.test(s.text)) continue;
    if (!s.bullet && !/must|require|eligib|open to|currently|are enrolled/i.test(s.text)) continue;
    return { kind: "student", value: true, quote: trim(s.text, m.index!, m[0].length), at: s.at, to: s.at + s.text.length };
  }
  return null;
}

const AMOUNT = "[$£€]\\s?\\d{1,3}(?:,\\d{3}|\\.\\d{1,2}|\\s?[kK])*";
const PAY_RANGE = new RegExp(`${AMOUNT}\\s*(?:USD|CAD|GBP|EUR)?\\s*(?:/\\s?(?:yr|hr|year|hour))?\\s*(?:-|–|—|&mdash;|to|and)\\s*${AMOUNT}`);
const PAY_WORDS = new RegExp(`(?:salary|base pay|base compensation|compensation|hourly|pay rate|pay range|\\bOTE\\b)[^.\\n]{0,60}${AMOUNT}|${AMOUNT}\\s*(?:/|per|an)\\s*(?:hour|hr|year|yr|month)`, "i");

/** The pay a post states in its text, which the board's own pay field sometimes misses. */
export function readPay(text: string): string | null {
  for (const line of text.split("\n")) {
    if (/stipend|bonus of|raised|funding|valuation|\bARR\b|revenue|deals?\b|quota of|budget|referral|\b401/i.test(line) && !/salary|base pay|pay range|compensation/i.test(line)) continue;
    const m = line.match(PAY_RANGE) ?? line.match(PAY_WORDS);
    if (m) return m[0].replace("&mdash;", "–").trim();
  }
  return null;
}

export function read(text: string): Finding[] {
  const all = sentences(text.replace(/ /g, " "));
  const student = readStudent(all);
  return [
    ...readAuth(all),
    readYears(all),
    readOffice(all),
    student ? null : readDegree(all),
    student,
  ].filter((f): f is Finding => f !== null);
}
