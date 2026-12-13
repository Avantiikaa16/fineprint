import { Reader } from "@/components/Reader.tsx";
import type { Tally } from "@/lib/board.ts";
import summary from "@/lib/summary.json";

export default function Home() {
  return <Reader total={summary.total} opening={summary.examples.visa as Tally} />;
}
