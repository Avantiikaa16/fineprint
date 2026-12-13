import assert from "node:assert/strict";
import { test } from "node:test";
import { AUTH, judge, tally, unsaid, type Board, type PackedFinding, type Role, type You } from "../lib/board.ts";
import { inUS } from "../lib/place.ts";

const board = { fns: ["engineering", "sales"], metros: ["sf", "nyc"], companies: [["Acme", "acme", 0]] } as unknown as Board;
const role = (r: Partial<Role> = {}): Role => ({ id: "00000000", title: "Engineer", company: 0, location: "SF", fn: 0, metros: 1, us: 1, remote: false, onsite: false, intern: false, floor: -1, level: 0, pay: null, payText: null, day: 0, findings: [], ...r });
const you: You = { fn: "engineering", place: "us", years: 2, education: "bachelor", status: "sponsor", days: 5 };
const auth = (v: (typeof AUTH)[number]): PackedFinding => ["a", AUTH.indexOf(v), 7];

test("a silent post never rules anyone out", () => assert.equal(judge(role(), you, board).reason, null));
test("an unknown location is not a cut", () => assert.equal(judge(role({ us: 0 }), you, board).reason, null));
test("who each restriction shuts out", () => {
  const out = (v: (typeof AUTH)[number], status: You["status"]) => judge(role({ findings: [auth(v)] }), { ...you, status }, board).reason !== null;
  assert.deepEqual(["no_sponsor", "us_person", "citizen", "clearance"].map((v) => out(v as never, "sponsor")), [true, true, true, true]);
  assert.deepEqual(["no_sponsor", "us_person", "citizen", "clearance"].map((v) => out(v as never, "resident")), [false, false, true, true]);
  assert.deepEqual(["no_sponsor", "us_person", "citizen", "clearance"].map((v) => out(v as never, "citizen")), [false, false, false, false]);
});
test("maybe is a question, not a cut", () => {
  const v = judge(role({ findings: [auth("us_person_maybe")] }), you, board);
  assert.equal(v.reason, null);
  assert.equal(v.ask, 7);
});
test("years count as fine print only when the board has no label", () => {
  const findings: PackedFinding[] = [["y", 5, 1]];
  assert.equal(judge(role({ findings }), you, board).fine, true);
  assert.equal(judge(role({ findings, floor: 3 }), you, board).fine, false);
});
test("metro and remote", () => {
  assert.equal(judge(role(), { ...you, place: "nyc" }, board).reason, "place");
  assert.equal(judge(role(), { ...you, place: "sf" }, board).reason, null);
  assert.equal(judge(role(), { ...you, place: "remote" }, board).reason, "place");
});
test("every role lands in exactly one bucket", () => {
  const t = tally([role(), role({ fn: 1 }), role({ findings: [auth("no_sponsor")] })].map((r) => judge(r, you, board)));
  assert.equal(t.open + t.byFilter + t.byFinePrint, 3);
  assert.equal(Object.values(t.reasons).reduce((a, b) => a + b), 2);
});
test("what a post leaves unsaid", () => {
  assert.deepEqual(unsaid(role(), you), ["sponsorship", "pay", "office", "years"]);
  assert.deepEqual(unsaid(role({ remote: true, pay: [1, 2], findings: [auth("sponsors"), ["y", 1, 0]] }), you), []);
});
test("locations", () => {
  for (const s of ["San Francisco", "Austin, TX", "US, CA, Santa Clara", "Remote (US)", "London | New York"]) assert.equal(inUS(s), true, s);
  for (const s of ["London, UK", "China, Shanghai", "Toronto, Canada", "Bangalore"]) assert.equal(inUS(s), false, s);
  for (const s of [null, "Remote", "2 Locations"]) assert.equal(inUS(s), null);
});
