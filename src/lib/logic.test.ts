import { test } from "node:test";
import assert from "node:assert/strict";
import { matchRule, suggestPattern } from "./categorise";
import { findTransferPairs } from "./transfers";
import { detectRecurring, monthlyEquivalent, nextOccurrence } from "./recurring";
import { fundProgress, monthsCovered } from "./funds";

const d = (s: string) => new Date(`${s}T12:00:00Z`);

test("longest matching rule wins", () => {
  const rules = [
    { pattern: "uber", categoryId: "transport" },
    { pattern: "uber eats", categoryId: "food" },
  ];
  assert.equal(matchRule("UBER EATS AUCKLAND", rules)?.categoryId, "food");
  assert.equal(matchRule("Uber *Trip", rules)?.categoryId, "transport");
  assert.equal(matchRule("Pak'n Save Albany", [{ pattern: "paknsave", categoryId: "g" }])?.categoryId, "g");
  assert.equal(matchRule("Library", rules), null);
  assert.equal(matchRule("ONE NZ · Mobile", [{ pattern: "mobil", categoryId: "fuel" }, { pattern: "one nz", categoryId: "phone" }])?.categoryId, "phone");
  assert.equal(matchRule("Current account fee", [{ pattern: "rent", categoryId: "rent" }]), null);
});

test("suggestPattern drops card numbers and place noise", () => {
  assert.equal(suggestPattern("COUNTDOWN PONSONBY 4835****1234"), "countdown ponsonby");
  assert.equal(suggestPattern("Netflix.com · 4835****"), "netflix.com");
});

test("transfers between own accounts are paired", () => {
  const pairs = findTransferPairs([
    { id: "a", accountId: "everyday", date: d("2026-12-01"), amount: -500 },
    { id: "b", accountId: "savings", date: d("2026-12-02"), amount: 500 },
    { id: "c", accountId: "everyday", date: d("2026-12-01"), amount: 500 },
    { id: "e", accountId: "savings", date: d("2026-12-20"), amount: 80 },
    { id: "f", accountId: "everyday", date: d("2026-12-01"), amount: -80 },
  ]);
  assert.deepEqual(pairs, [["a", "b"]]);
});

test("monthly bills and fortnightly pay are detected", () => {
  const txns = [
    ...["2026-08-15", "2026-09-15", "2026-10-15", "2026-11-16"].map((s) => ({
      date: d(s),
      description: "NETFLIX.COM 4835****",
      amount: -25.99,
    })),
    ...["2026-10-23", "2026-11-06", "2026-11-20", "2026-12-04", "2026-12-18"].map((s) => ({
      date: d(s),
      description: "ACME LTD · Salary",
      amount: 2400,
    })),
    { date: d("2026-12-01"), description: "Random shop", amount: -12 },
  ];
  const found = detectRecurring(txns, d("2026-12-20"));
  assert.equal(found.length, 2);
  const pay = found.find((r) => r.amount > 0)!;
  assert.equal(pay.frequency, "fortnightly");
  assert.equal(pay.nextDate.toISOString().slice(0, 10), "2027-01-01");
  const netflix = found.find((r) => r.amount < 0)!;
  assert.equal(netflix.frequency, "monthly");
  assert.equal(netflix.nextDate.toISOString().slice(0, 10), "2027-01-16");
  assert.equal(Math.round(monthlyEquivalent(pay)), 5200);
});

test("payments that stopped are not listed", () => {
  const txns = ["2026-03-01", "2026-04-01", "2026-05-01", "2026-06-01"].map((s) => ({
    date: d(s),
    description: "Old gym",
    amount: -60,
  }));
  assert.equal(detectRecurring(txns, d("2026-12-20")).length, 0);
});

test("month-end bills stay at month end", () => {
  assert.equal(nextOccurrence(d("2026-01-31"), "monthly", d("2026-02-01")).toISOString().slice(0, 10), "2026-02-28");
});

test("fund progress and monthly amount needed", () => {
  const p = fundProgress(
    { target: 6000, targetDate: d("2027-06-20"), monthlyContribution: 500 },
    3000,
    d("2026-12-20")
  );
  assert.equal(p.progress, 0.5);
  assert.equal(p.remaining, 3000);
  assert.equal(p.monthsLeft, 6);
  assert.equal(p.neededPerMonth, 500);
  assert.equal(p.projectedDate?.toISOString().slice(0, 7), "2027-06");
  assert.equal(monthsCovered(9000, 3000), 3);
  assert.equal(monthsCovered(100, 0), null);
});
