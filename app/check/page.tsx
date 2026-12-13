import type { Metadata } from "next";
import { Check } from "@/components/Check.tsx";
import summary from "@/lib/summary.json";
import { n } from "@/lib/words.ts";

export const metadata: Metadata = { title: "Check a post", description: "Paste a job post and see what it leaves candidates guessing about." };

export default function CheckPage() {
  const s = summary.speedrun;
  return (
    <div className="check">
      <header className="check-head">
        <h1>Hiring? See what your post leaves out.</h1>
        <p className="lede">
          Candidates skip posts they can’t size up, or apply to ones they can’t take. Of the {n(s.total)} roles open at Speedrun companies, {n(s.pay)} show pay and {n(s.sponsorship)} say
          anything about visa sponsorship.
        </p>
      </header>
      <Check />
    </div>
  );
}
