"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { unpack, type Board } from "@/lib/board.ts";
import { read, readPay, type Finding } from "@/lib/read.ts";
import { BASE, fetchPost } from "@/lib/site.ts";
import { AUTH_WORDS } from "@/lib/words.ts";
import { PostText } from "./PostText.tsx";

const REMOTE = /\b(?:fully remote|remote[- ]first|100% remote|work from anywhere|remote position|remote role)\b/i;

interface Answer { ask: string; said: string | null; add: string[] }

function answers(text: string, found: Finding[], payPosted: boolean, remote: boolean): Answer[] {
  const auth = found.filter((f): f is Extract<Finding, { kind: "auth" }> => f.kind === "auth");
  const visa = auth.find((f) => ["sponsors", "sponsor_maybe", "no_sponsor"].includes(f.value));
  const limit = auth.find((f) => !["sponsors", "sponsor_maybe", "no_sponsor"].includes(f.value));
  const office = found.find((f) => f.kind === "office");
  const years = found.find((f) => f.kind === "years");
  return [
    { ask: "Can you sponsor my visa?", said: visa ? AUTH_WORDS[visa.value] : limit ? AUTH_WORDS[limit.value] : null,
      add: ["We sponsor work visas for this role.", "We can’t sponsor visas for this role, but welcome anyone already authorized to work in the US."] },
    { ask: "What does it pay?", said: readPay(text) ?? (payPosted ? "Shown on the board" : null), add: ["Base salary is $X to $Y, plus equity."] },
    { ask: "How often am I in the office?", said: office ? `${office.value >= 5 ? "Every weekday" : `${Math.floor(office.value as number)} days a week`}` : remote || REMOTE.test(text) ? "Remote" : null,
      add: ["We’re in our [city] office N days a week.", "This role is fully remote within the US."] },
    { ask: "Do I have enough experience?", said: years ? (years.value === 0 ? "No minimum" : `${years.value}+ years`) : null,
      add: ["We’d expect about N years, but what you’ve built matters more.", "No minimum. Show us something you’ve made."] },
  ];
}

export function Check() {
  const [text, setText] = useState("");
  const [from, setFrom] = useState<{ pay: boolean; remote: boolean; name: string } | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "failed">("idle");
  const [copied, setCopied] = useState("");
  const run = useRef(0);

  useEffect(() => { fetch(`${BASE}/data/board.json`).then((r) => r.json()).then((p) => setBoard(unpack(p))).catch(() => {}); }, []);
  const speedrun = useMemo(() => board?.roles.filter((r) => board.companies[r.company][2] === 0)
    .map((r) => ({ id: r.id, name: `${board.companies[r.company][0]}: ${r.title}`, pay: !!r.pay, remote: r.remote })).sort((a, b) => a.name.localeCompare(b.name)) ?? [], [board]);

  const findings = useMemo(() => read(text), [text]);
  const list = useMemo(() => answers(text, findings, !!from?.pay, !!from?.remote), [text, findings, from]);
  const missing = list.filter((a) => !a.said).length;

  const pick = async (id: string) => {
    const role = speedrun.find((r) => r.id === id);
    if (!role) return;
    const mine = ++run.current;
    setState("loading");
    try {
      const post = await fetchPost(id);
      if (mine !== run.current) return;
      if (!post.description_text) throw new Error("closed");
      setText(post.description_text); setFrom({ pay: role.pay || !!post.comp_summary, remote: role.remote, name: role.name }); setState("idle");
    } catch { if (mine === run.current) setState("failed"); }
  };
  const copy = async (line: string) => { await navigator.clipboard.writeText(line); setCopied(line); setTimeout(() => setCopied(""), 2000); };

  return (
    <div className="check-body">
      <div className="check-in">
        <label htmlFor="post">Paste a job post</label>
        <textarea id="post" value={text} rows={text ? 10 : 12} placeholder="Paste the whole thing, boilerplate included." onChange={(e) => { run.current++; setText(e.target.value); setFrom(null); setState("idle"); }} />
        <div className="check-or">
          <label htmlFor="from">Or load one from the Speedrun board</label>
          <select id="from" value="" disabled={!speedrun.length} onChange={(e) => pick(e.target.value)}>
            <option value="">{speedrun.length ? `Choose from ${speedrun.length} roles` : "Loading roles"}</option>
            {speedrun.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <p className="soft" role="status">{state === "loading" ? "Loading the post…" : state === "failed" ? "That post didn’t load. It may have closed, so try another." : text ? (from ? from.name : "Read in your browser. Nothing is uploaded.") : "Read in your browser. Nothing is uploaded."}</p>
      </div>

      {text.trim().length > 80 && (
        <div className="check-out">
          <section aria-live="polite">
            <h2>{missing === 0 ? "It answers all four questions." : missing === 4 ? "It answers none of the four questions." : `It answers ${4 - missing} of the 4 questions candidates ask first.`}</h2>
            <ol className="answers">
              {list.map((a) => (
                <li key={a.ask} data-said={!!a.said || undefined}>
                  <h3>{a.ask}</h3>
                  {a.said ? <p><mark>{a.said}</mark></p> : (<>
                    <p>Not mentioned. You could add:</p>
                    <ul>{a.add.map((line) => <li key={line}><button onClick={() => copy(line)}><span>{line}</span><em>{copied === line ? "Copied" : "Copy"}</em></button></li>)}</ul>
                  </>)}
                </li>
              ))}
            </ol>
          </section>
          <section aria-label="The post, with its conditions highlighted"><PostText text={text} findings={findings} tone={() => "note"} /></section>
        </div>
      )}
    </div>
  );
}
