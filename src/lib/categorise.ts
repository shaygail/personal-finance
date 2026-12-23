/** Picks a category from the description using your rules. Longest match wins. */

export type RuleLike = { pattern: string; categoryId: string };

/** "Pak'n Save  #12" → "paknsave12" so small spelling differences still match. */
export function squash(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** "COUNTDOWN-PONSONBY*123" → " countdown ponsonby 123 " for whole-word matching. */
function words(s: string): string {
  return ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
}

/**
 * Whole words match first ("mobil" doesn't match "Mobile"). Longer patterns
 * (6+ letters) also match with spacing and punctuation ignored, so "paknsave"
 * finds "Pak'n Save". The longest match wins.
 */
export function matchRule<R extends RuleLike>(description: string, rules: R[]): R | null {
  const spaced = words(description);
  const text = squash(description);
  let best: R | null = null;
  let bestScore = 0;
  for (const r of rules) {
    const p = squash(r.pattern);
    if (p.length < 2) continue;
    const wholeWords = spaced.includes(words(r.pattern));
    const loose = p.length >= 6 && text.includes(p);
    if (!wholeWords && !loose) continue;
    const score = p.length * 2 + (wholeWords ? 1 : 0);
    if (score > bestScore) {
      best = r;
      bestScore = score;
    }
  }
  return best;
}

/**
 * A short, reusable pattern from a bank description, used when you tick
 * "always use this category": "COUNTDOWN PONSONBY 4835****" → "countdown ponsonby".
 */
export function suggestPattern(description: string): string {
  const first = description.split(/ · |\s{2,}/)[0] ?? description;
  const words = first
    .toLowerCase()
    .replace(/[*#]+\S*/g, " ")
    .split(/\s+/)
    .filter((w) => w && !/\d{3,}/.test(w) && !/^(eftpos|pos|visa|debit|card|nz|ltd|limited|auckland|wellington|christchurch)$/.test(w));
  return words.slice(0, 2).join(" ").trim() || first.toLowerCase().trim();
}

export type DefaultCategory = {
  name: string;
  kind: "income" | "expense" | "transfer";
  color: string;
  patterns?: string[];
};

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  { name: "Pay", kind: "income", color: "#5b9bdb", patterns: ["salary", "wages", "payroll"] },
  { name: "Interest", kind: "income", color: "#7fb0e0", patterns: ["interest", "credit interest"] },
  { name: "Other income", kind: "income", color: "#9cc3ea", patterns: ["ird refund", "tax refund"] },
  { name: "Rent / mortgage", kind: "expense", color: "#9a8fd0", patterns: ["rent", "mortgage", "home loan"] },
  { name: "Groceries", kind: "expense", color: "#7fb89a", patterns: ["countdown", "woolworths", "new world", "paknsave", "pak n save", "fresh choice", "four square", "supervalue", "farro"] },
  { name: "Eating out", kind: "expense", color: "#d9a46f", patterns: ["uber eats", "doordash", "mcdonalds", "kfc", "burger king", "subway", "dominos", "pizza hut", "starbucks", "cafe", "coffee", "sushi"] },
  { name: "Transport", kind: "expense", color: "#6fb7c4", patterns: ["z energy", "mobil", "gull", "waitomo", "bp 2go", "bp connect", "caltex", "at hop", "uber trip", "ubertrip", "metlink", "parking", "wilson parking", "nzta", "waka kotahi"] },
  { name: "Power & water", kind: "expense", color: "#cfc07a", patterns: ["mercury", "genesis", "contact energy", "meridian", "electric kiwi", "flick", "powershop", "watercare", "wellington water"] },
  { name: "Phone & internet", kind: "expense", color: "#8aa6c9", patterns: ["spark", "one nz", "2degrees", "vodafone", "skinny", "slingshot", "orcon", "bigpipe"] },
  { name: "Subscriptions", kind: "expense", color: "#b59ad6", patterns: ["netflix", "spotify", "disney", "neon", "apple com bill", "google storage", "youtube premium", "amazon prime", "chatgpt", "claude ai"] },
  { name: "Shopping", kind: "expense", color: "#d38fa8", patterns: ["the warehouse", "kmart", "farmers", "briscoes", "mitre 10", "bunnings", "noel leeming", "jb hi fi", "amazon", "temu", "shein"] },
  { name: "Health", kind: "expense", color: "#d98a7e", patterns: ["chemist warehouse", "unichem", "life pharmacy", "medical", "dental", "physio"] },
  { name: "Insurance", kind: "expense", color: "#9aa3ae", patterns: ["insurance", "aa insurance", "ami ", "tower", "southern cross"] },
  { name: "Entertainment", kind: "expense", color: "#c98fc0", patterns: ["event cinemas", "hoyts", "ticketek", "ticketmaster", "steam", "playstation"] },
  { name: "Travel", kind: "expense", color: "#6fc2b0", patterns: ["air new zealand", "air nz", "jetstar", "qantas", "booking com", "airbnb", "expedia", "agoda", "hotel"] },
  { name: "Gifts & donations", kind: "expense", color: "#d4a0c8" },
  { name: "Fees", kind: "expense", color: "#7e8792", patterns: ["account fee", "monthly fee", "overdrawn", "dishonour"] },
  { name: "Other spending", kind: "expense", color: "#a0a6ae" },
  { name: "Transfers", kind: "transfer", color: "#4a515a", patterns: ["transfer to", "transfer from", "internet xfr", "credit card payment", "online payment"] },
];
