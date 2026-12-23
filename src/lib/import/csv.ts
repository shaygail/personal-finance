/**
 * Reads bank statement CSV exports from NZ banks (ANZ, ASB, BNZ, Kiwibank,
 * Westpac, Co-operative, TSB) and most other "date, description, amount" files.
 */

export interface ParsedLine {
  /** YYYY-MM-DD */
  day: string;
  description: string;
  /** Negative = money out */
  amount: number;
  /** Same day + amount + description repeated in one file get 0, 1, 2... */
  fingerprint: string;
}

export interface ParseResult {
  lines: ParsedLine[];
  warnings: string[];
}

/** RFC 4180-ish: quoted fields, doubled quotes, commas and newlines inside quotes. */
export function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
      continue;
    }
    if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z]/g, "");

type Columns = {
  date: number;
  amount: number | null;
  debit: number | null;
  credit: number | null;
  /** In order of usefulness: payee first, then details */
  text: number[];
};

const TEXT_HEADERS = [
  "payee",
  "otherparty",
  "opname",
  "details",
  "description",
  "memodescription",
  "transactiondetails",
  "narrative",
  "merchant",
  "memo",
  "particulars",
  "tppart",
  "code",
  "reference",
  "tpref",
];

function findColumns(header: string[]): Columns | null {
  const h = header.map(norm);
  const find = (...names: string[]) => {
    for (const n of names) {
      const i = h.indexOf(n);
      if (i >= 0) return i;
    }
    return -1;
  };
  const date = find("date", "transactiondate", "processeddate", "posteddate", "dateprocessed");
  if (date < 0) return null;

  const amount = find("amount", "transactionamount", "amountnzd", "value");
  const debit = find("debit", "debitamount", "withdrawal", "withdrawals", "amountdebit", "moneyout", "paidout");
  const credit = find("credit", "creditamount", "deposit", "deposits", "amountcredit", "moneyin", "paidin");
  if (amount < 0 && debit < 0 && credit < 0) return null;

  const text: number[] = [];
  for (const name of TEXT_HEADERS) {
    const i = h.indexOf(name);
    if (i >= 0 && !text.includes(i)) text.push(i);
  }
  if (!text.length) {
    const type = find("type", "trantype", "transactiontype");
    if (type >= 0) text.push(type);
  }

  return {
    date,
    amount: amount >= 0 ? amount : null,
    debit: debit >= 0 ? debit : null,
    credit: credit >= 0 ? credit : null,
    text,
  };
}

/** "$1,234.50", "(12.00)", "12.00 DR", "-12" → number. Empty → null. */
export function parseAmount(raw: string | undefined): number | null {
  if (raw == null) return null;
  let s = raw.trim();
  if (!s) return null;
  let sign = 1;
  if (/^\(.*\)$/.test(s)) {
    sign = -1;
    s = s.slice(1, -1);
  }
  if (/\bDR$/i.test(s)) {
    sign = -1;
    s = s.replace(/\s*DR$/i, "");
  } else if (/\bCR$/i.test(s)) {
    s = s.replace(/\s*CR$/i, "");
  }
  s = s.replace(/[$,\s]|NZD/gi, "");
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? sign * n : null;
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

type DateParts = { a: number; b: number; y: number; iso: boolean };

function dateParts(raw: string): DateParts | null {
  const s = raw.trim().replace(/\s+\d{1,2}:\d{2}(:\d{2})?\s*(am|pm)?$/i, "");
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(s);
  if (m) return { y: +m[1], a: +m[3], b: +m[2], iso: true };
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s);
  if (m) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    return { y, a: +m[1], b: +m[2], iso: false };
  }
  m = /^(\d{1,2})[\s-]([A-Za-z]{3})[A-Za-z]*[\s-](\d{2,4})$/.exec(s);
  if (m && MONTHS[m[2].toLowerCase()]) {
    const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
    return { y, a: +m[1], b: MONTHS[m[2].toLowerCase()], iso: true };
  }
  return null;
}

function toDayKey(p: DateParts, monthFirst: boolean): string | null {
  const day = p.iso || !monthFirst ? p.a : p.b;
  const month = p.iso || !monthFirst ? p.b : p.a;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(Date.UTC(p.y, month - 1, day));
  if (d.getUTCDate() !== day) return null;
  return d.toISOString().slice(0, 10);
}

export function normaliseDescription(s: string): string {
  return s.toLowerCase().replace(/\s+/g, " ").trim();
}

export function parseStatementCsv(text: string): ParseResult {
  const rows = splitCsv(text);
  const warnings: string[] = [];

  let headerIndex = -1;
  let cols: Columns | null = null;
  for (let i = 0; i < Math.min(rows.length, 30); i++) {
    cols = findColumns(rows[i]);
    if (cols) {
      headerIndex = i;
      break;
    }
  }
  if (!cols) {
    return {
      lines: [],
      warnings: [
        "Couldn't find the column headings. The file needs a Date column and an Amount (or Debit / Credit) column.",
      ],
    };
  }

  const body = rows.slice(headerIndex + 1);
  const parts = body.map((r) => dateParts(r[cols!.date] ?? ""));
  // NZ banks write day/month. Only read month/day when a file can't be day/month.
  const monthFirst = parts.some((p) => p && !p.iso && p.b > 12);

  const seen = new Map<string, number>();
  const lines: ParsedLine[] = [];
  let skipped = 0;

  body.forEach((r, i) => {
    const p = parts[i];
    const day = p ? toDayKey(p, monthFirst) : null;

    let amount: number | null = null;
    if (cols!.amount != null) amount = parseAmount(r[cols!.amount]);
    if (amount == null && (cols!.debit != null || cols!.credit != null)) {
      const debit = cols!.debit != null ? parseAmount(r[cols!.debit]) : null;
      const credit = cols!.credit != null ? parseAmount(r[cols!.credit]) : null;
      if (debit != null || credit != null) {
        amount = (credit ?? 0) - Math.abs(debit ?? 0);
      }
    }

    if (!day || amount == null) {
      skipped++;
      return;
    }

    const pieces: string[] = [];
    for (const c of cols!.text) {
      const v = (r[c] ?? "").trim();
      if (v && !pieces.some((x) => x.toLowerCase() === v.toLowerCase())) pieces.push(v);
    }
    const description = pieces.join(" · ") || (amount < 0 ? "Payment" : "Deposit");

    const base = `${day}|${amount.toFixed(2)}|${normaliseDescription(description)}`;
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);

    lines.push({ day, description, amount: Math.round(amount * 100) / 100, fingerprint: `${base}|${n}` });
  });

  if (skipped) {
    warnings.push(`${skipped} row${skipped === 1 ? "" : "s"} had no date or amount and ${skipped === 1 ? "was" : "were"} left out.`);
  }
  if (!lines.length) warnings.push("No transactions found in this file.");

  return { lines, warnings };
}
