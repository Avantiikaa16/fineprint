import type { You } from "./board.ts";

/** Example applicants. Invented people; the numbers they produce are real. */
export const EXAMPLES: { key: string; label: string; you: You }[] = [
  { key: "visa", label: "New-grad engineer on a student visa", you: { fn: "engineering", place: "us", years: 2, education: "master", status: "sponsor", days: 5 } },
  { key: "greencard", label: "Hardware engineer with a green card", you: { fn: "hardware_manufacturing", place: "us", years: 6, education: "bachelor", status: "resident", days: 5 } },
  { key: "parent", label: "Designer who can do two office days", you: { fn: "design", place: "us", years: 8, education: "bachelor", status: "citizen", days: 2 } },
  { key: "nodegree", label: "Seller without a degree", you: { fn: "sales", place: "us", years: 5, education: "none", status: "citizen", days: 5 } },
];
