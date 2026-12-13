import type { Auth } from "./read.ts";
import type { Education, Reason, Status } from "./board.ts";

export const FIELDS: [key: string, inSentence: string][] = [
  ["engineering", "software engineering"], ["hardware_manufacturing", "hardware and manufacturing"], ["research", "research"], ["data", "data"],
  ["product", "product"], ["design", "design"], ["growth", "growth"], ["marketing", "marketing"], ["sales", "sales"], ["customer", "customer success"],
  ["operations", "operations"], ["business_development", "business development"], ["strategy", "strategy"], ["finance", "finance"], ["legal", "legal"], ["people", "people and recruiting"], ["", "any field"],
];
export const PLACES: [string, string][] = [
  ["us", "anywhere in the US"], ["remote", "remotely"], ["sf", "in San Francisco"], ["sv", "in Silicon Valley"], ["nyc", "in New York"], ["la", "in Los Angeles"],
  ["oc", "in Orange County"], ["sea", "in Seattle"], ["aus", "in Austin"], ["dc", "in Washington DC"], ["bos", "in Boston"], ["chi", "in Chicago"],
  ["dal", "in Dallas"], ["atl", "in Atlanta"], ["sd", "in San Diego"], ["any", "anywhere in the world"],
];
export const YEARS: [string, string][] = [["0", "no experience yet"], ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15].map((n): [string, string] => [String(n), n === 1 ? "1 year of experience" : `${n} years of experience`]), ["25", "20+ years of experience"]];
export const EDUCATION: [Education, string][] = [["none", "no degree"], ["bachelor", "a bachelor’s"], ["master", "a master’s"], ["phd", "a PhD"], ["student", "a degree in progress"]];
export const STATUS: [Status, string][] = [["sponsor", "I’ll need visa sponsorship"], ["resident", "I have a green card"], ["citizen", "I’m a US citizen"]];
export const DAYS: [string, string][] = [["5", "five days"], ["4", "four days"], ["3", "three days"], ["2", "two days"], ["1", "one day"], ["0", "no days"]];

export const AUTH_WORDS: Record<Auth, string> = {
  sponsors: "Says it sponsors visas",
  sponsor_maybe: "Sponsors some people, not everyone",
  no_sponsor: "Won’t sponsor a visa",
  us_person: "Citizens, green card holders and refugees only",
  us_person_maybe: "May be restricted under export rules",
  citizen: "US citizens only",
  clearance: "Needs a US security clearance",
  clearance_maybe: "May need a US security clearance",
};
export const REASON_WORDS: Record<Reason, string> = {
  field: "A different field", place: "Somewhere else", years: "Wants more years than you have", level: "Senior or staff level", intern: "Internships", onsite: "Listed as on-site",
  status: "Work authorization", office: "Wants you in the office more often", degree: "Requires a degree you don’t have", student: "For enrolled students only",
};

export const n = (x: number) => x.toLocaleString("en-US");
export const ago = (d: number) => (d < 0 ? "" : d === 0 ? "today" : d === 1 ? "1 day ago" : d < 60 ? `${d} days ago` : `${Math.round(d / 30)} months ago`);
