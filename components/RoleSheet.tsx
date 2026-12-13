"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Board, type Role, type Verdict, type You, unsaid } from "@/lib/board.ts";
import { read, readPay, type Finding } from "@/lib/read.ts";
import { fetchPost, REPO, roleUrl, type LivePost } from "@/lib/site.ts";
import { AUTH_WORDS, REASON_WORDS } from "@/lib/words.ts";
import { PostText } from "./PostText.tsx";

const label = (f: Finding): string =>
  f.kind === "auth" ? AUTH_WORDS[f.value]
  : f.kind === "years" ? (f.value === 0 ? "Open to people with no experience" : `Asks for ${f.value}+ ${f.value === 1 ? "year" : "years"}`)
  : f.kind === "office" ? (f.value >= 5 ? "In the office every weekday" : `In the office ${Math.floor(f.value)} ${f.value < 2 ? "day" : "days"} a week`)
  : f.kind === "degree" ? `Requires a ${f.value === "phd" ? "PhD" : f.value + "’s"}`
  : "For enrolled students only";

const QUESTION = {
  sponsorship: "Is visa sponsorship available for this role, now or in the future?",
  office: "How many days a week would I be in the office?",
  pay: "What is the pay range?",
  years: "Is there a minimum number of years of experience?",
};
const SILENT = { sponsorship: "Whether it sponsors visas", office: "How many office days", pay: "What it pays", years: "How much experience it wants" };

export function RoleSheet({ board, role, you, verdict, onClose }: { board: Board; role: Role; you: You; verdict: Verdict; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [post, setPost] = useState<LivePost | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [copied, setCopied] = useState(false);
  const company = board.companies[role.company][0];

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    const ac = new AbortController();
    setFailed(false);
    fetchPost(role.id, ac.signal).then(setPost).catch((e) => { if (e.name !== "AbortError") setFailed(true); });
    return () => ac.abort();
  }, [role.id, attempt]);

  // Read the live text again rather than trusting last night's copy.
  const text = post?.description_text ?? "";
  const findings = useMemo(() => read(text), [text]);
  const pay = useMemo(() => readPay(text), [text]);
  const missing = unsaid(role, you).filter((m) => m !== "pay" || (!pay && !post?.comp_summary));
  const stops = (f: Finding) =>
    verdict.reason === "status" ? f.kind === "auth" && f.value !== "sponsors"
    : verdict.reason === "years" ? f.kind === "years" : verdict.reason === "office" ? f.kind === "office"
    : verdict.reason === "degree" ? f.kind === "degree" : verdict.reason === "student" ? f.kind === "student" : false;
  const message = `Hi ${company} team,\n\nI’m interested in the ${role.title} role. Before I apply, the post doesn’t mention a few things:\n\n${missing.map((m) => `- ${QUESTION[m]}`).join("\n")}\n\nThank you!`;
  const url = post?.url || roleUrl(role.id, role.title);

  return (
    <dialog ref={dialog} className="sheet" onClose={onClose} onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }} aria-labelledby="sheet-title">
      <div className="sheet-in">
        <header className="sheet-top">
          <div>
            <h2 id="sheet-title">{role.title}</h2>
            <p>{company}{role.location && ` · ${role.location}`}{role.pay ? ` · $${role.pay[0]}k to $${role.pay[1]}k` : role.payText && role.payText !== "In the post" ? ` · ${role.payText}` : ""}</p>
          </div>
          <button className="quiet" onClick={() => dialog.current?.close()}>Close</button>
        </header>

        <p className="verdict" data-open={verdict.reason === null || undefined}>
          {post?.status === "closed" ? "This role has closed since the board was last read."
            : verdict.reason === null ? (verdict.yes >= 0 ? "Open to you, and it says it sponsors visas." : "Nothing in this post rules you out.")
            : <>Ruled out: {verdict.reason === "status" ? "your work authorization." : REASON_WORDS[verdict.reason].toLowerCase() + "."}</>}
        </p>

        <div className="sheet-cols">
          <aside>
            <h3>What it says</h3>
            {findings.length > 0 ? (
              <ul className="says">
                {findings.map((f) => (
                  <li key={f.kind + f.value} data-stop={stops(f) || undefined}>
                    <button onClick={() => document.getElementById(`f-${f.kind}-${f.value}`)?.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })}>{label(f)}</button>
                  </li>
                ))}
              </ul>
            ) : <p className="soft">{post ? "No conditions we could find." : failed ? "Not available right now." : "Reading…"}</p>}

            {missing.length > 0 && (<>
              <h3>What it doesn’t say</h3>
              <ul className="silent">{missing.map((m) => <li key={m}>{SILENT[m]}</li>)}</ul>
              <button className="quiet" onClick={async () => { await navigator.clipboard.writeText(message); setCopied(true); setTimeout(() => setCopied(false), 2400); }}>
                {copied ? "Copied" : missing.length === 1 ? "Copy the question to send them" : "Copy the questions to send them"}
              </button>
            </>)}

            <a className="go" href={url} target="_blank" rel="noreferrer">View on Speedrun</a>
            <a className="soft" href={`${REPO}/issues/new?title=${encodeURIComponent(`Wrong reading: ${role.id}`)}&body=${encodeURIComponent(`${role.title} at ${company}\n${url}\n\nWhat Fineprint got wrong:\n`)}`} target="_blank" rel="noreferrer">Did we misread this?</a>
          </aside>
          <section aria-live="polite">
            {failed ? (
              <div className="empty"><p>Speedrun’s API didn’t answer, so the full post can’t be shown here.</p><button className="quiet" onClick={() => setAttempt((a) => a + 1)}>Try again</button></div>
            ) : !post ? (
              <div className="greek" aria-label="Loading the post">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ width: `${[96, 88, 93, 61, 0, 90, 97, 84, 42, 0, 95, 89, 92, 86, 98, 55][i]}%` }} />)}</div>
            ) : text ? (
              <PostText text={text} findings={findings} tone={(f) => (stops(f) ? "stop" : "note")} />
            ) : <div className="empty"><p>The full post is no longer available.</p></div>}
          </section>
        </div>
      </div>
    </dialog>
  );
}
