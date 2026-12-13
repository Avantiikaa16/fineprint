import type { ReactNode } from "react";
import type { Finding } from "@/lib/read.ts";

/** A job post as written, with the sentences that carry conditions highlighted in place. */
export function PostText({ text, findings, tone }: { text: string; findings: Finding[]; tone: (f: Finding) => "stop" | "note" }) {
  const spans = findings
    .map((f) => ({ at: f.at, to: f.to, tone: tone(f), key: `${f.kind}-${f.value}` }))
    .sort((a, b) => a.at - b.at)
    .filter((s, i, all) => i === 0 || s.at >= all[i - 1].to);
  const out: ReactNode[] = [];
  let offset = 0;
  text.split("\n").forEach((line, n) => {
    const start = offset, end = offset + line.length;
    offset = end + 1;
    if (!line.trim()) return;
    const bits: ReactNode[] = [];
    let at = start;
    for (const s of spans) {
      if (s.to <= start || s.at >= end) continue;
      const a = Math.max(s.at, start), b = Math.min(s.to, end);
      if (a > at) bits.push(text.slice(at, a));
      bits.push(<mark key={s.key} id={`f-${s.key}`} data-tone={s.tone}>{text.slice(a, b)}</mark>);
      at = b;
    }
    if (at < end) bits.push(text.slice(at, end));
    const bullet = /^\s*[-•·*●▪–]\s/.test(line);
    const heading = !bullet && line.trim().length < 70 && !/[.!?,;]$/.test(line.trim());
    out.push(<p key={n} className={bullet ? "li" : heading ? "h" : undefined}>{bits}</p>);
  });
  return <div className="post">{out}</div>;
}
