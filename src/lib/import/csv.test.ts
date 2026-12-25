import { test } from "node:test";
import assert from "node:assert/strict";
import { parseAmount, parseStatementCsv, splitCsv } from "./csv";

test("splitCsv handles quotes, commas and blank lines", () => {
  const rows = splitCsv('a,"b, c","say ""hi"""\r\n\r\n1,2,3\n');
  assert.deepEqual(rows, [["a", "b, c", 'say "hi"'], ["1", "2", "3"]]);
});

test("parseAmount reads common bank formats", () => {
  assert.equal(parseAmount("$1,234.50"), 1234.5);
  assert.equal(parseAmount("(12.00)"), -12);
  assert.equal(parseAmount("12.00 DR"), -12);
  assert.equal(parseAmount("-7"), -7);
  assert.equal(parseAmount(""), null);
});

test("ANZ export: details, particulars, day/month dates", () => {
  const csv = [
    "Type,Details,Particulars,Code,Reference,Amount,Date,ForeignCurrencyAmount,ConversionCharge",
    "Eft-Pos,Countdown Ponsonby,4835****,,,-54.20,03/12/2026,,",
    "Salary,Acme Ltd,Salary,,,3200.00,05/12/2026,,",
  ].join("\n");
  const { lines, warnings } = parseStatementCsv(csv);
  assert.equal(warnings.length, 0);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].day, "2026-12-03");
  assert.equal(lines[0].amount, -54.2);
  assert.equal(lines[0].description, "Countdown Ponsonby · 4835****");
  assert.equal(lines[1].amount, 3200);
});

test("ASB export: preamble before the header, yyyy/mm/dd dates", () => {
  const csv = [
    "Created date / time : 20 December 2026",
    "Bank 12; Branch 3000; Account 0123456-50",
    "",
    "Date,Unique Id,Tran Type,Cheque Number,Payee,Memo,Amount",
    "2026/12/01,2026120101,D/C,,\"SPARK, NZ\",Broadband,-89.99",
  ].join("\n");
  const { lines } = parseStatementCsv(csv);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].day, "2026-12-01");
  assert.equal(lines[0].description, "SPARK, NZ · Broadband");
});

test("Debit and credit columns", () => {
  const csv = [
    "Date,Description,Debit,Credit,Balance",
    "1 Dec 2026,Rent,450.00,,1000",
    "2 Dec 2026,Refund,,20.00,1020",
  ].join("\n");
  const { lines } = parseStatementCsv(csv);
  assert.deepEqual(lines.map((l) => [l.day, l.amount]), [
    ["2026-12-01", -450],
    ["2026-12-02", 20],
  ]);
});

test("Identical lines on the same day get different fingerprints", () => {
  const csv = ["Date,Amount,Payee", "02/12/26,-5.50,Coffee", "02/12/26,-5.50,Coffee"].join("\n");
  const { lines } = parseStatementCsv(csv);
  assert.equal(lines.length, 2);
  assert.notEqual(lines[0].fingerprint, lines[1].fingerprint);
});

test("Month/day files are recognised when a day is over 12", () => {
  const csv = ["Date,Amount,Description", "12/25/2026,-10,Gift", "12/01/2026,-3,Bus"].join("\n");
  const { lines } = parseStatementCsv(csv);
  assert.equal(lines[0].day, "2026-12-25");
  assert.equal(lines[1].day, "2026-12-01");
});

test("A file without the right headings explains what's missing", () => {
  const { lines, warnings } = parseStatementCsv("foo,bar\n1,2");
  assert.equal(lines.length, 0);
  assert.match(warnings[0], /Date column/);
});
