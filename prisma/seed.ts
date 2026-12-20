/**
 * Sets up your login, the starting categories and your three funds.
 * Safe to run again: it only adds what's missing (and updates your password).
 *
 *   npm run db:seed              → your login, categories, funds
 *   SEED_DEMO=1 npm run db:seed  → also sample accounts and transactions to try things out
 */
import "dotenv/config";
import bcrypt from "bcryptjs";
import { db } from "../src/lib/db";
import { DEFAULT_CATEGORIES } from "../src/lib/categorise";
import { addLines } from "../src/lib/ingest";
import { addDays, dayKey, today } from "../src/lib/dates";

async function main() {
  const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
  const password = process.env.OWNER_PASSWORD;
  if (!email || !password) {
    throw new Error("Set OWNER_EMAIL and OWNER_PASSWORD (see .env.example) before seeding.");
  }
  const passwordHash = await bcrypt.hash(password, 10);
  await db.user.upsert({
    where: { email },
    create: { email, name: process.env.OWNER_NAME?.trim() || "Me", passwordHash },
    update: { passwordHash },
  });
  console.log(`Login ready: ${email}`);

  for (const [i, c] of DEFAULT_CATEGORIES.entries()) {
    const cat = await db.category.upsert({
      where: { name: c.name },
      create: { name: c.name, kind: c.kind, color: c.color, sortOrder: i },
      update: {},
    });
    for (const pattern of c.patterns ?? []) {
      await db.rule.upsert({ where: { pattern }, create: { pattern, categoryId: cat.id }, update: {} });
    }
  }
  console.log(`${DEFAULT_CATEGORIES.length} categories`);

  if ((await db.fund.count()) === 0) {
    await db.fund.createMany({
      data: [
        { name: "Emergency fund", kind: "emergency", color: "#dc2626", sortOrder: 0 },
        { name: "Travel fund", kind: "travel", color: "#0891b2", sortOrder: 1 },
        { name: "Savings", kind: "savings", color: "#059669", sortOrder: 2 },
      ],
    });
    console.log("Funds: Emergency fund, Travel fund, Savings");
  }

  if (process.env.SEED_DEMO === "1") await demo();
}

/** Six months of believable sample data. */
async function demo() {
  if (await db.account.count()) {
    console.log("Accounts already exist — skipping demo data.");
    return;
  }
  const everyday = await db.account.create({ data: { name: "Everyday", kind: "everyday", institution: "Demo bank", openingBalance: 1850 } });
  const savings = await db.account.create({ data: { name: "Online saver", kind: "savings", institution: "Demo bank", openingBalance: 4200 } });
  const card = await db.account.create({ data: { name: "Credit card", kind: "credit", institution: "Demo bank", openingBalance: 0 } });

  const end = today();
  const start = addDays(end, -182);
  const everydayLines: { date: Date; description: string; amount: number }[] = [];
  const savingsLines: typeof everydayLines = [];
  const cardLines: typeof everydayLines = [];
  let seed = 7;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

  for (let d = start; d <= end; d = addDays(d, 1)) {
    const dow = d.getUTCDay();
    const dom = d.getUTCDate();
    const daysFromStart = Math.round((+d - +start) / 86_400_000);
    if (daysFromStart % 14 === 4) everydayLines.push({ date: d, description: "ACME LTD · Salary", amount: 2640 });
    if (dow === 1) everydayLines.push({ date: d, description: "Rent · Harbour Property Mgmt", amount: -520 });
    if (dow === 6) everydayLines.push({ date: d, description: `COUNTDOWN ${["PONSONBY", "GREY LYNN"][Math.floor(rand() * 2)]}`, amount: -(95 + Math.round(rand() * 6000) / 100) });
    if (dow === 3 && rand() > 0.3) everydayLines.push({ date: d, description: "PAK'N SAVE MT ALBERT", amount: -(30 + Math.round(rand() * 3000) / 100) });
    if (rand() > 0.72) cardLines.push({ date: d, description: ["UBER EATS", "Starbucks Queen St", "SUSHI DAISUKI", "Burger King Newmarket"][Math.floor(rand() * 4)], amount: -(9 + Math.round(rand() * 3500) / 100) });
    if (dow === 2 && rand() > 0.4) everydayLines.push({ date: d, description: "Z ENERGY KINGSLAND", amount: -(55 + Math.round(rand() * 3000) / 100) });
    if (dom === 15) cardLines.push({ date: d, description: "NETFLIX.COM", amount: -25.99 });
    if (dom === 9) cardLines.push({ date: d, description: "SPOTIFY P2F3A", amount: -18.99 });
    if (dom === 20) everydayLines.push({ date: d, description: "ONE NZ · Mobile", amount: -65 });
    if (dom === 22) everydayLines.push({ date: d, description: "MERCURY ENERGY · Power", amount: -(120 + Math.round(rand() * 6000) / 100) });
    if (dom === 3) everydayLines.push({ date: d, description: "SOUTHERN CROSS · Health insurance", amount: -48.5 });
    if (dom === 18 && rand() > 0.4) cardLines.push({ date: d, description: ["KMART SYLVIA PARK", "THE WAREHOUSE", "BRISCOES"][Math.floor(rand() * 3)], amount: -(25 + Math.round(rand() * 9000) / 100) });
    if (daysFromStart % 14 === 5) {
      everydayLines.push({ date: d, description: "Transfer to Online saver", amount: -400 });
      savingsLines.push({ date: d, description: "Transfer from Everyday", amount: 400 });
    }
    if (dom === 28) {
      const owed = cardLines.filter((l) => l.date > addDays(d, -31) && l.date <= d).reduce((t, l) => t + l.amount, 0);
      if (owed < 0) {
        everydayLines.push({ date: d, description: "Credit card payment", amount: Math.round(owed * 100) / 100 });
        cardLines.push({ date: d, description: "Payment received - thank you", amount: -Math.round(owed * 100) / 100 });
      }
    }
    if (dom === 1) savingsLines.push({ date: d, description: "Credit interest", amount: Math.round(rand() * 1500) / 100 + 8 });
  }

  const fp = (l: { date: Date; amount: number; description: string }, i: number) => `${dayKey(l.date)}|${l.amount}|${l.description}|${i}`;
  await addLines(everyday.id, everydayLines.map((l, i) => ({ ...l, fingerprint: fp(l, i) })), "import");
  await addLines(savings.id, savingsLines.map((l, i) => ({ ...l, fingerprint: fp(l, i) })), "import");
  await addLines(card.id, cardLines.map((l, i) => ({ ...l, fingerprint: fp(l, i) })), "import");

  const funds = await db.fund.findMany();
  const emergency = funds.find((f) => f.kind === "emergency");
  const travel = funds.find((f) => f.kind === "travel");
  const saving = funds.find((f) => f.kind === "savings");
  if (emergency) await db.fund.update({ where: { id: emergency.id }, data: { accountId: savings.id, target: 12000, monthlyContribution: 800 } });
  if (travel) {
    await db.fund.update({ where: { id: travel.id }, data: { target: 4500, targetDate: addDays(end, 200), monthlyContribution: 400 } });
    await db.fundMovement.createMany({
      data: [
        { fundId: travel.id, date: addDays(end, -90), amount: 600, note: "Started saving for Japan" },
        { fundId: travel.id, date: addDays(end, -60), amount: 400 },
        { fundId: travel.id, date: addDays(end, -30), amount: 400 },
      ],
    });
  }
  if (saving) {
    await db.fund.update({ where: { id: saving.id }, data: { target: 20000, monthlyContribution: 300 } });
    await db.fundMovement.createMany({ data: [{ fundId: saving.id, date: addDays(end, -120), amount: 2500, note: "Opening amount" }] });
  }
  await db.category.updateMany({ where: { name: "Groceries" }, data: { monthlyBudget: 700 } });
  await db.category.updateMany({ where: { name: "Eating out" }, data: { monthlyBudget: 250 } });
  console.log(`Demo data: ${everydayLines.length + savingsLines.length + cardLines.length} transactions in 3 accounts`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
