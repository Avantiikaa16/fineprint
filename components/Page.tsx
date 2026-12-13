"use client";
/**
 * The page: every open role set as one word of fine print. Canvas, because it
 * is 19,000 marks that all change at once. Everything it shows is also
 * available as text in the sections below it.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Board, Verdict } from "@/lib/board.ts";

export type Mark = 0 | 1 | 2 | 3; // unread, ruled out by a filter, ruled out by the fine print, open
export const markOf = (v: Verdict): Mark => (v.reason === null ? 3 : v.fine ? 2 : 1);

interface Layout { x: Float32Array; y: Float32Array; w: Float32Array; line: Int32Array; starts: number[]; height: number; bar: number; pitch: number; cols: number; colW: number; gutter: number; perCol: number }

function layout(board: Board, width: number): Layout {
  const cols = width < 560 ? 2 : width < 1000 ? 3 : 5;
  const gutter = width < 560 ? 16 : 28;
  const colW = (width - gutter * (cols - 1)) / cols;
  const target = width < 560 ? 520 : width < 1000 ? 480 : 430;
  const pitch = 3, bar = width < 560 ? 1.6 : 1.8, gap = width < 560 ? 1.4 : 2.2;
  const len = board.roles.map((r) => Math.min(70, Math.max(8, r.title.length)));
  const lines = Math.floor(target / pitch) * cols;
  const unit = Math.max(0.04, ((lines * colW * 0.955) / board.roles.length - gap) / (len.reduce((a, b) => a + b, 0) / len.length));
  const N = len.length;
  const x = new Float32Array(N), y = new Float32Array(N), w = new Float32Array(N), line = new Int32Array(N);
  const starts = [0];
  let cx = 0, ln = 0;
  for (let i = 0; i < N; i++) {
    w[i] = Math.max(1, len[i] * unit);
    if (cx + w[i] > colW) { cx = 0; ln++; starts.push(i); }
    x[i] = cx; line[i] = ln; cx += w[i] + gap;
  }
  const perCol = Math.ceil((ln + 1) / cols);
  for (let i = 0; i < N; i++) {
    x[i] += Math.floor(line[i] / perCol) * (colW + gutter);
    y[i] = (line[i] % perCol) * pitch;
  }
  return { x, y, w, line, starts, height: perCol * pitch, bar, pitch, cols, colW, gutter, perCol };
}

const INK = "#16171b", PALE = "#dcdee3", RED = "#e23b2a", YELLOW = "#ffe83d";

export function Page({ board, marks, speed, onPick, caption }: {
  board: Board; marks: Uint8Array; speed: number; onPick: (i: number) => void; caption: (i: number) => { title: string; by: string; note: string; tone: Mark };
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<Uint8Array>(new Uint8Array(board.roles.length));
  const [width, setWidth] = useState(0);
  const [lens, setLens] = useState<{ i: number; px: number; py: number } | null>(null);
  const L = useMemo(() => (width ? layout(board, width) : null), [board, width]);

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(Math.floor(e.contentRect.width)));
    ro.observe(wrap.current!);
    return () => ro.disconnect();
  }, []);

  const draw = useCallback((state: Uint8Array, scan = -1) => {
    const c = canvas.current;
    if (!c || !L) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (c.width !== Math.round(width * dpr) || c.height !== Math.round((L.height + 4) * dpr)) {
      c.width = Math.round(width * dpr);
      c.height = Math.round((L.height + 4) * dpr);
    }
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 2 * dpr);
    g.clearRect(0, -2, width, L.height + 4);
    const N = state.length;
    g.fillStyle = YELLOW;
    for (let i = 0; i < N; i++) if (state[i] === 3) g.fillRect(L.x[i] - 1.6, L.y[i] - 1.4, L.w[i] + 3.2, L.bar + 2.8);
    const pass = (mark: number, color: string) => {
      g.fillStyle = color;
      for (let i = 0; i < N; i++) if (state[i] === mark) g.fillRect(L.x[i], L.y[i], L.w[i], L.bar);
    };
    pass(1, PALE); pass(0, INK); pass(2, RED); pass(3, INK);
    if (scan >= 0 && scan < 1) {
      g.fillStyle = INK;
      for (let k = 0; k < L.cols; k++) g.fillRect(k * (L.colW + L.gutter), scan * L.height, L.colW, 1);
    }
  }, [L, width]);

  useEffect(() => {
    if (!L) return;
    const from = shown.current.slice();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let changed = false;
    for (let i = 0; i < from.length; i++) if (from[i] !== marks[i]) { changed = true; break; }
    if (still || !changed || document.hidden) { shown.current = marks.slice(); draw(shown.current); return; }
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / speed);
      const edge = p * L.height;
      for (let i = 0; i < from.length; i++) if (L.y[i] <= edge) shown.current[i] = marks[i];
      if (p >= 1) shown.current = marks.slice();
      draw(shown.current, p);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [marks, L, draw, speed]);

  const find = (e: React.PointerEvent | React.MouseEvent): { i: number; px: number; py: number } | null => {
    if (!L) return null;
    const r = canvas.current!.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const col = Math.min(L.cols - 1, Math.max(0, Math.floor(px / (L.colW + L.gutter))));
    const ln = Math.min(L.starts.length - 1, col * L.perCol + Math.min(L.perCol - 1, Math.max(0, Math.floor(py / L.pitch))));
    const end = L.starts[ln + 1] ?? board.roles.length;
    let best = L.starts[ln], d = Infinity;
    for (let i = L.starts[ln]; i < end; i++) {
      const k = Math.abs(L.x[i] + L.w[i] / 2 - px);
      if (k < d) { d = k; best = i; }
    }
    // A finger or a fast mouse rarely lands on a 2px mark: prefer a nearby open role.
    if (marks[best] !== 3) {
      let near = 81;
      for (let o = -3; o <= 3; o++) {
        const q = ln + o;
        if (q < 0 || q >= L.starts.length || Math.floor(q / L.perCol) !== col) continue;
        for (let i = L.starts[q]; i < (L.starts[q + 1] ?? board.roles.length); i++) {
          if (marks[i] !== 3) continue;
          const dist = (L.x[i] + L.w[i] / 2 - px) ** 2 + (L.y[i] - py) ** 2;
          if (dist < near) { near = dist; best = i; }
        }
      }
    }
    return { i: best, px, py };
  };

  const cap = lens && caption(lens.i);
  const rows = useMemo(() => {
    if (!lens || !L) return [];
    const ln = L.line[lens.i];
    const at = L.x[lens.i] + L.w[lens.i] / 2;
    return [-4, -3, -2, -1, 0, 1, 2, 3, 4].map((o) => {
      const q = ln + o;
      if (q < 0 || q >= L.starts.length || Math.floor(q / L.perCol) !== Math.floor(ln / L.perCol)) return null;
      const s = L.starts[q], e = (L.starts[q + 1] ?? board.roles.length) - 1;
      let mid = s;
      for (let i = s; i <= e; i++) if (L.x[i] <= at) mid = i;
      if (o === 0) mid = lens.i;
      return { o, before: [mid - 2, mid - 1].filter((i) => i >= s), mid, after: [mid + 1, mid + 2].filter((i) => i <= e) };
    });
  }, [lens, L, board]);

  return (
    <div className="page" ref={wrap} style={{ minHeight: L?.height }}>
      <canvas
        ref={canvas}
        style={{ width: "100%", height: L ? L.height + 4 : undefined }}
        role="img"
        aria-label="Every open role drawn as a line of small print. Roles you are ruled out of are struck back; the ones still open to you are highlighted. The same information is listed below."
        onPointerMove={(e) => setLens(find(e))}
        onPointerDown={(e) => setLens(find(e))}
        onPointerLeave={() => setLens(null)}
        onPointerCancel={() => setLens(null)}
        onClick={(e) => { const f = find(e); if (f) { setLens(null); onPick(f.i); } }}
      />
      {lens && cap && (
        <div className="lens" aria-hidden style={{ left: Math.min(Math.max(lens.px, 104), width - 104), top: lens.py }}>
          <div className="glass">
            {rows.map((r, k) => (
              <div className="glass-line" key={k}>
                {r && (<>
                  <span className="glass-before">{r.before.map((i) => <i key={i} data-mark={marks[i]}>{board.roles[i].title}</i>)}</span>
                  <i data-mark={marks[r.mid]} data-focus={r.o === 0 || undefined}>{board.roles[r.mid].title}</i>
                  <span className="glass-after">{r.after.map((i) => <i key={i} data-mark={marks[i]}>{board.roles[i].title}</i>)}</span>
                </>)}
              </div>
            ))}
          </div>
          <div className="lens-caption" data-tone={cap.tone}>
            <b>{cap.title}</b><span>{cap.by}</span><em>{cap.note}</em>
          </div>
        </div>
      )}
    </div>
  );
}
