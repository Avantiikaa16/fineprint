"use client";
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { AUTH, judge, tally, unpack, type Board, type Tally, type Verdict, type You } from "@/lib/board.ts";
import { EXAMPLES } from "@/lib/people.ts";
import { BASE } from "@/lib/site.ts";
import { ago, AUTH_WORDS, DAYS, EDUCATION, FIELDS, n, PLACES, REASON_WORDS, STATUS, YEARS } from "@/lib/words.ts";
import { markOf, Page } from "./Page.tsx";
import { Pick } from "./Pick.tsx";
import { RoleSheet } from "./RoleSheet.tsx";

const SAVED = "fineprint:you";
const PAGE = 25;

/** Count from whatever is on screen to the new number, so the drop is felt. */
function useCount(target: number, ms: number) {
  const [value, set] = useState(target);
  const now = useRef(target);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden) { now.current = target; set(target); return; }
    const from = now.current, t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      now.current = Math.round(from + (target - from) * p);
      set(now.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return value;
}

type Beat = 0 | 1 | 2; // all roles, after the board's filters, after the fine print

export function Reader({ total, opening }: { total: number; opening: Tally }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [quotes, setQuotes] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [you, setYou] = useState<You>(EXAMPLES[0].you);
  const [example, setExample] = useState<string | null>(EXAMPLES[0].key);
  const [since, setSince] = useState<string | null>(null);
  const [beat, setBeat] = useState<Beat>(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [shared, setShared] = useState(false);

  const load = useCallback(() => {
    setFailed(false);
    const get = (f: string) => fetch(`${BASE}/data/${f}`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json(); });
    get("board.json").then((p) => {
      setBoard(unpack(p));
      get("quotes.json").then(setQuotes).catch(() => setQuotes([]));
    }).catch(() => setFailed(true));
  }, []);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(SAVED) ?? "null");
      if (s?.you && typeof s.you.years === "number") { setYou({ ...EXAMPLES[0].you, ...s.you }); setExample(null); setSince(s.readAt ?? null); }
    } catch { /* storage blocked or stale: start from the example */ }
    load();
  }, [load]);

  // Once "new since last time" has been worked out, this visit becomes the last time.
  useEffect(() => {
    if (!board || example) return;
    try { localStorage.setItem(SAVED, JSON.stringify({ you, readAt: board.readAt })); } catch { /* private mode */ }
  }, [board, you, example]);

  // The opening reads the board the way an applicant would: all of it, then filters, then the small print.
  useEffect(() => {
    if (!board) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setBeat(2); return; }
    const a = setTimeout(() => setBeat(1), 700), b = setTimeout(() => setBeat(2), 2600);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [board]);

  // Let the answer change on screen first; the board catches up a frame later.
  const settled = useDeferredValue(you);
  const verdicts = useMemo(() => board?.roles.map((r) => judge(r, settled, board)) ?? null, [board, settled]);
  const t = useMemo(() => (verdicts ? tally(verdicts) : opening), [verdicts, opening]);
  const marks = useMemo(() => {
    if (!verdicts) return null;
    return Uint8Array.from(verdicts, (v) => { const m = markOf(v); return beat === 0 ? 0 : beat === 1 ? (m === 1 ? 1 : 0) : m; });
  }, [verdicts, beat]);

  const filtered = t.open + t.byFinePrint;
  const count = useCount(beat === 0 ? total : beat === 1 ? filtered : t.open, beat === 2 ? 900 : 1300);

  const change = (patch: Partial<You>) => {
    const next = { ...you, ...patch };
    setYou(next); setExample(null); setBeat(2);
  };

  const sinceDays = since && board ? Math.floor((Date.parse(board.readAt) - Date.parse(since)) / 864e5) : 0;
  const fresh = verdicts && board && sinceDays > 0 ? verdicts.filter((v, i) => v.reason === null && board.roles[i].day >= 0 && board.roles[i].day < sinceDays).length : 0;

  const noteFor = (v: Verdict): string =>
    v.reason === null ? (v.yes >= 0 ? "Open, and it says it sponsors" : "Still open to you")
    : v.quote >= 0 && quotes?.[v.quote] ? `“${quotes[v.quote]}”` : REASON_WORDS[v.reason];

  const share = async () => {
    const url = window.location.origin + BASE + "/";
    const text = `There are ${n(total)} open roles on the a16z Speedrun board. ${n(t.open)} are open to me. How many are open to you?`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) { await navigator.share({ text, url }); return; }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setShared(true); setTimeout(() => setShared(false), 2400);
    } catch { /* dismissed */ }
  };

  return (
    <>
      <section className="hero">
        <h1>
          <span>{n(total)} open roles.</span>
          <span className="count" data-beat={beat}><b aria-hidden>{n(count)}</b><span className="vh">{n(t.open)}</span> {beat === 0 ? "to read." : beat === 1 ? "after filters." : "are open to you."}</span>
        </h1>
        <div className="hero-side">
          <p className="sentence">
            I work in <Pick label="Field" value={you.fn} options={FIELDS} onChange={(v) => change({ fn: v })} /> and want to work <Pick label="Place" value={you.place} options={PLACES} onChange={(v) => change({ place: v })} />.
            I have <Pick label="Years of experience" value={String(you.years)} options={YEARS} onChange={(v) => change({ years: Number(v) })} /> and <Pick label="Education" value={you.education} options={EDUCATION} onChange={(v) => change({ education: v as You["education"] })} />.{" "}
            <Pick label="Work authorization" value={you.status} options={STATUS} onChange={(v) => change({ status: v as You["status"] })} />, and I can be in an office <Pick label="Most office days a week" value={String(you.days)} options={DAYS} onChange={(v) => change({ days: Number(v) })} /> a week.
          </p>
          <p className="privacy">{example ? "This is an example. Change the underlined answers to yours; they never leave this page." : `${fresh > 0 ? `${n(fresh)} new since you were last here. ` : ""}Your answers are saved in this browser and never leave it.`}</p>
          <div className="examples" role="group" aria-label="Examples">
            {EXAMPLES.map((e) => (
              <button key={e.key} aria-pressed={example === e.key} onClick={() => { setYou(e.you); setExample(e.key); setBeat(2); }}>{e.label}</button>
            ))}
          </div>
        </div>
      </section>

      <section className="paper" aria-label="The whole board">
        <div className="key"><dl>
          <div data-k="1"><dt>{n(t.byFilter)}</dt><dd>ruled out by filters you already have</dd></div>
          <div data-k="2"><dt>{n(t.byFinePrint)}</dt><dd>ruled out only by a line in the post</dd></div>
          <div data-k="3"><dt>{n(t.open)}</dt><dd>still open to you</dd></div>
        </dl>
          <button className="quiet" onClick={share}>{shared ? "Copied" : "Share your number"}</button>
        </div>
        {failed ? (
          <div className="empty"><p>The board didn’t load.</p><button className="quiet" onClick={load}>Try again</button></div>
        ) : board && marks && verdicts ? (
          <Page board={board} marks={marks} speed={beat === 1 ? 1500 : 900} onPick={setPicked}
            caption={(i) => ({ title: board.roles[i].title, by: board.companies[board.roles[i].company][0], note: beat < 2 ? "" : noteFor(verdicts[i]), tone: beat < 2 ? 0 : markOf(verdicts[i]) })} />
        ) : <div className="page loading" aria-label="Loading the board" />}
      </section>

      {board && verdicts && <Lines board={board} verdicts={verdicts} quotes={quotes} t={t} onPick={setPicked} />}
      {board && verdicts && <OpenRoles key={JSON.stringify(settled)} board={board} verdicts={verdicts} t={t} you={settled} onPick={setPicked} freshDays={sinceDays} />}
      {board && verdicts && picked !== null && <RoleSheet key={picked} board={board} role={board.roles[picked]} you={settled} verdict={verdicts[picked]} onClose={() => setPicked(null)} />}
    </>
  );
}

interface Line { key: string; label: string; roles: number[]; quote: number; by: string }

/** The sentences that did the ruling out, largest group first. */
function Lines({ board, verdicts, quotes, t, onPick }: { board: Board; verdicts: Verdict[]; quotes: string[] | null; t: Tally; onPick: (i: number) => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const lines = useMemo(() => {
    type Group = Line & { seen: Map<number, number[]> };
    const groups = new Map<string, Group>();
    verdicts.forEach((v, i) => {
      if (!v.fine || v.reason === null) return;
      let key: string = v.reason, label = REASON_WORDS[v.reason];
      if (v.reason === "status") {
        const f = board.roles[i].findings.find((f) => f[0] === "a" && f[2] === v.quote)!;
        key = AUTH[f[1]]; label = AUTH_WORDS[AUTH[f[1]]];
      }
      const g: Group = groups.get(key) ?? { key, label, roles: [], quote: -1, by: "", seen: new Map() };
      g.roles.push(i);
      const same = g.seen.get(v.quote);
      if (same) same.push(i); else g.seen.set(v.quote, [i]);
      groups.set(key, g);
    });
    return [...groups.values()].map((g) => {
      // Show the wording applicants meet most often, as long as it is short enough to read at a glance.
      const best = [...g.seen].sort((a, b) => b[1].length - a[1].length).find(([q]) => !quotes || (quotes[q]?.length ?? 0) < 170) ?? [...g.seen][0];
      return { key: g.key, label: g.label, roles: g.roles, quote: best[0], by: board.companies[board.roles[best[1][0]].company][0] };
    }).sort((a, b) => b.roles.length - a.roles.length);
  }, [board, verdicts, quotes]);

  if (t.byFinePrint === 0) {
    return (
      <section className="lines">
        <h2>The fine print has nothing on you.</h2>
        <p className="lede">Every role your filters leave is one whose post doesn’t rule you out.</p>
      </section>
    );
  }
  const left = t.open + t.byFinePrint;
  return (
    <section className="lines">
      <h2>{n(t.byFinePrint)} of the {n(left)} roles your filters leave would still turn you down.</h2>
      <p className="lede">That’s {Math.max(1, Math.round((100 * t.byFinePrint) / left))}%, and each one says so somewhere in the post. These are the sentences.</p>
      <ol>
        {lines.map((l) => (
          <li key={l.key}>
            <button className="line" aria-expanded={open === l.key} onClick={() => setOpen(open === l.key ? null : l.key)}>
              <span className="line-n">{n(l.roles.length)}</span>
              <span className="line-l">{l.label}</span>
              <span className="line-q">{quotes?.[l.quote] ? <><q>{quotes[l.quote]}</q><cite>{l.by}</cite></> : <span className="greek one"><i /></span>}</span>
              <span className="line-x">{open === l.key ? "Hide" : "Show"}</span>
            </button>
            {open === l.key && (
              <ul className="cuts">
                {l.roles.slice(0, 40).map((i) => (
                  <li key={i}><button onClick={() => onPick(i)}><b>{board.roles[i].title}</b><span>{board.companies[board.roles[i].company][0]}</span></button></li>
                ))}
                {l.roles.length > 40 && <li className="soft">and {n(l.roles.length - 40)} more</li>}
              </ul>
            )}
          </li>
        ))}
      </ol>
    </section>
  );
}

function OpenRoles({ board, verdicts, t, you, onPick, freshDays }: { board: Board; verdicts: Verdict[]; t: Tally; you: You; onPick: (i: number) => void; freshDays: number }) {
  const [shown, setShown] = useState(PAGE);
  const [only, setOnly] = useState<"all" | "speedrun" | "yes">("all");
  const open = useMemo(() => {
    const ids = verdicts.flatMap((v, i) => (v.reason === null ? [i] : []));
    // Says yes first, then Speedrun companies, then newest. Each company gets two roles
    // before anyone gets a third, so a single large employer can't fill the screen.
    const score = (i: number) => (verdicts[i].yes >= 0 ? 0 : 2) + (board.companies[board.roles[i].company][2] === 0 ? 0 : 1);
    const dealt = new Map<string, number>();
    const round = new Map(ids.map((i) => {
      const k = `${score(i)}:${board.roles[i].company}`, r = dealt.get(k) ?? 0;
      dealt.set(k, r + 1);
      return [i, r];
    }));
    const extra = (i: number) => (round.get(i)! < 2 ? 0 : 1);
    return ids.sort((a, b) => extra(a) - extra(b) || score(a) - score(b) || round.get(a)! - round.get(b)! || a - b);
  }, [verdicts, board]);
  const speedrun = open.filter((i) => board.companies[board.roles[i].company][2] === 0);
  const list = only === "speedrun" ? speedrun : only === "yes" ? open.filter((i) => verdicts[i].yes >= 0) : open;
  const visa = you.status === "sponsor";

  if (open.length === 0) {
    return (
      <section className="open"><h2>Nothing left.</h2><p className="lede">Every post rules you out on at least one answer. Place and years of experience usually cut the most, so try loosening those first.</p></section>
    );
  }
  return (
    <section className="open">
      <h2>{n(t.open)} {t.open === 1 ? "role" : "roles"} left to spend your time on.</h2>
      <p className="lede">
        {visa ? <>{t.sponsors === 0 ? "None of them" : `Only ${n(t.sponsors)} of them`} {t.sponsors === 1 ? "says" : "say"} they sponsor visas. The rest don’t rule you out, but most never mention it, so ask before you write a cover letter.</>
          : <>Nothing in these posts rules you out. Open one to see what it asks for and what it leaves out.</>}
      </p>
      <div className="tabs" role="group" aria-label="Show">
        <button aria-pressed={only === "all"} onClick={() => { setOnly("all"); setShown(PAGE); }}>All {n(open.length)}</button>
        {speedrun.length > 0 && <button aria-pressed={only === "speedrun"} onClick={() => { setOnly("speedrun"); setShown(PAGE); }}>Speedrun companies {n(speedrun.length)}</button>}
        {visa && t.sponsors > 0 && <button aria-pressed={only === "yes"} onClick={() => { setOnly("yes"); setShown(PAGE); }}>Says it sponsors {n(t.sponsors)}</button>}
      </div>
      <ul className="roles">
        {list.slice(0, shown).map((i) => {
          const r = board.roles[i], v = verdicts[i], c = board.companies[r.company];
          return (
            <li key={i}>
              <button onClick={() => onPick(i)}>
                <b>{r.title}</b>
                <span className="r-c">{c[0]}{c[2] === 0 && <small>Speedrun</small>}</span>
                <span className="r-p">{r.location || "Location not given"}</span>
                <span className="r-m">{r.pay ? `$${r.pay[0]}k–$${r.pay[1]}k` : r.payText ?? <i>No pay given</i>}</span>
                <span className="r-s">{v.yes >= 0 ? <mark>Says it sponsors</mark> : v.ask >= 0 ? "Ask first" : visa ? <i>Doesn’t say</i> : <i>{ago(r.day)}</i>}{freshDays > 0 && r.day >= 0 && r.day < freshDays && " · New"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {shown < list.length && <button className="more" onClick={() => setShown((s) => s + 50)}>Show 50 more of {n(list.length - shown)}</button>}
    </section>
  );
}
