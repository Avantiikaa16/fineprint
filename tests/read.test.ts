import assert from "node:assert/strict";
import { test } from "node:test";
import { read, readPay, sentences } from "../lib/read.ts";

const got = (text: string) => read(text).map((f) => `${f.kind}:${f.value}`).sort().join(" ");
const cases: [string, string, string][] = [
  // Real wording from posts on the board.
  ["sponsors", "- Visa sponsorship: Yes, we sponsor visas.", "auth:sponsors"],
  ["bare benefit bullet", "- Visa sponsorships", "auth:sponsors"],
  ["won't sponsor", "We are unable to sponsor or take over sponsorship of employment visas for this position.", "auth:no_sponsor"],
  ["negation far from the verb", "Please note the Company may not be able to employ candidates who have United States work authorization related to certain U.S. visa categories, or support future H-1B sponsorship at this time.", "auth:no_sponsor"],
  ["case by case is neither yes nor no", "- Visa sponsorship: We sponsor visas on a case-by-case basis.", "auth:sponsor_maybe"],
  ["sponsorship of other things", "- Company-sponsored health insurance\n- Own event sponsorships\n- Build executive sponsorship", ""],
  ["another country's rule", "We are unable to offer visa sponsorship in the UK at this time.", ""],
  ["export rule, definitive", "Must be a U.S. Person due to required access to U.S. export controlled information or facilities", "auth:us_person"],
  ["export rule with a way through", "To conform to U.S. Government export regulations, applicant must be a U.S. citizen, lawful permanent resident, or eligible to obtain the required authorizations from the U.S. Department of State.", "auth:us_person_maybe"],
  ["hedge on one half only", "Must be a U.S. Person due to access to export controlled data; U.S. clearance eligibility may be required depending on program.", "auth:us_person"],
  ["citizens only", "- Must be a U.S. Citizen", "auth:citizen"],
  ["green cards turned away", "- US citizenship required by law; we are unable to consider green card holders or sponsor visas for this role", "auth:citizen auth:no_sponsor"],
  ["equal opportunity boilerplate", "We hire regardless of race, age, citizenship, or any other characteristic protected by law.", ""],
  ["clearance", "- Eligible to obtain and maintain an active U.S. Secret security clearance", "auth:clearance"],
  ["clearance preferred", "- Active TS clearance preferred", ""],
  ["clearance required, higher preferred", "- Active U.S. secret security clearance required; top secret preferred.", "auth:clearance"],
  ["customs clearance", "- Manage documents for smooth customs clearance", ""],
  ["foreign clearance", "- Eligible to obtain an Australian Government NV2 security clearance", ""],
  ["years", "- 5+ years of experience in backend engineering", "years:5"],
  ["preference after the number", "- 5+ years of experience building products, ideally in a fast-paced environment.", "years:5"],
  ["degree ladder takes the lowest rung", "- 8 years of experience with a Bachelor's, or 5 years with a Master's", "years:5"],
  ["nice to have section", "Nice to have\n- 10+ years of experience in robotics", ""],
  ["requirements listed without bullets stay under their heading", "Preferred qualifications:\nMS or PhD in Computer Science\nActive Secret clearance", ""],
  ["total and leadership years", "- 10+ years of experience in public accounting and/or SEC reporting, including at least 3 years in a leadership role", "years:10"],
  ["years instead of a degree", "- Bachelor's degree in supply chain, OR 12+ years of equivalent experience", ""],
  ["a range of office days", "Our team works in person 4–5 days per week in San Francisco.", "office:4"],
  ["export licence sponsorship is not visa sponsorship", "Any offer may be conditioned on your authorization to receive controlled technology without sponsorship for an export license.", ""],
  ["preferred after a list", "- 2+ years of shipping, receiving, or manufacturing experience preferred.", ""],
  ["lowest degree listed", "- A 2026 graduate with a B.S., M.S., or Ph.D. in Computer Science", ""],
  ["age and company history", "- 18 years or older\nWe have a 25+ year track record of innovation.\n- Sabbatical after 5 years", ""],
  ["office days", "We collaborate in person at our SF office four days a week.", "office:4"],
  ["named weekdays", "Employees are expected to be on-site Monday, Tuesday, and Thursday.", "office:3"],
  ["optional days don't count", "Roles are onsite Tuesday, Wednesday, and Thursday, with optional presence on Monday and Friday.", "office:3"],
  ["lunch is not attendance", "- Catered lunch in the office 5 days a week", ""],
  ["degree", "- Bachelor's degree in Mechanical Engineering", "degree:bachelor"],
  ["degree or equivalent", "- Bachelor's degree in Computer Science or equivalent experience", ""],
  ["students", "- Currently pursuing a Bachelor's or Master's degree in Computer Science", "student:true"],
];
for (const [name, text, want] of cases) test(name, () => assert.equal(got(text), want));

test("pay in the text", () => {
  assert.equal(readPay("Pay Range:\nLevel 1: $125,000.00 - $160,000.00"), "$125,000.00 - $160,000.00");
  assert.equal(readPay("The base salary for this role is $140k to $180k plus equity."), "$140k to $180k");
  assert.equal(readPay("We raised $40M to $50M.\n- Close deals of $150,000 to $300,000"), null);
});
test("offsets point at the sentence the quote came from", () => {
  const text = "About us\n\nWe build rockets. Must be a U.S. citizen.\n\n- 3+ years of experience in avionics";
  for (const f of read(text)) assert.ok(text.slice(f.at, f.to).includes(f.quote), `${f.kind} drifted`);
  assert.equal(read(text).length, 2);
});
test("U.S. does not end a sentence", () => assert.equal(sentences("Must be a U.S. Person. Apply now.").length, 2));
