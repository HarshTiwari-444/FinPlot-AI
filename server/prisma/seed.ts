/* eslint-disable no-console */
// FinPilot AI — database seed.
// Creates the 10 system categories and a realistic demo account
// (demo@finpilot.ai / demo1234) with ~6 months of Indian financial data,
// budgets, and a saved dashboard layout. Re-running is safe (idempotent).

import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";
import {
  CATEGORY_DEFS,
  DEMO_EMAIL,
  DEMO_NAME,
  DEMO_PASSWORD,
} from "../src/utils/categories";
import { DEFAULT_DASHBOARD_LAYOUT } from "../src/utils/dashboard";

const prisma = new PrismaClient();

// ── Deterministic PRNG so the demo data is stable across seeds ───────────────
function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20260824);
const rint = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
const pick = <T>(arr: T[]): T => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;
const round2 = (n: number) => Math.round(n * 100) / 100;

type TxnSeed = {
  type: "INCOME" | "EXPENSE";
  category: string;
  amount: number;
  description: string;
  date: Date;
  paymentMethod: string;
};

const MERCHANTS = {
  foodDelivery: ["Swiggy", "Zomato", "Blinkit", "Zepto", "EatSure"],
  groceries: ["BigBasket", "DMart", "Reliance Fresh", "JioMart"],
  restaurants: ["Domino's", "McDonald's", "Haldiram's", "Chaayos", "Starbucks", "Barbeque Nation"],
  transport: ["Uber", "Ola", "Rapido", "Namma Metro"],
  shopping: ["Amazon", "Flipkart", "Myntra", "Ajio", "Croma", "Reliance Digital"],
  bills: ["Airtel Postpaid", "Jio Fiber", "ACT Fibernet", "BESCOM Electricity", "Tata Play"],
  entertainment: ["Netflix", "Spotify", "Amazon Prime", "Disney+ Hotstar", "PVR Cinemas", "BookMyShow"],
  health: ["Apollo Pharmacy", "PharmEasy", "1mg", "cult.fit"],
  education: ["Udemy", "Coursera", "Kindle Store"],
  investment: ["Zerodha", "Groww SIP", "Mutual Fund Dividend"],
};

function monthStart(base: Date, monthsAgo: number): Date {
  return new Date(base.getFullYear(), base.getMonth() - monthsAgo, 1);
}
function dayIn(monthDate: Date, day: number): Date {
  // clamp day to the month length and add a plausible time
  const last = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  const d = Math.min(day, last);
  return new Date(monthDate.getFullYear(), monthDate.getMonth(), d, rint(8, 21), rint(0, 59));
}

function buildTransactions(): TxnSeed[] {
  const txns: TxnSeed[] = [];
  const now = new Date();
  const MONTHS = 6; // current month + 5 previous

  for (let m = MONTHS - 1; m >= 0; m--) {
    const month = monthStart(now, m);
    const isCurrent = m === 0;
    // Only emit transactions up to "today" for the current (partial) month.
    const maxDay = isCurrent ? now.getDate() : 31;
    const emit = (t: TxnSeed) => {
      if (t.date <= now) txns.push(t);
    };

    // ── Income ───────────────────────────────────────────────
    emit({
      type: "INCOME",
      category: "Salary",
      amount: 65000,
      description: "Salary - Nexus Technologies Pvt Ltd",
      date: dayIn(month, 1),
      paymentMethod: "NetBanking",
    });
    if (chance(0.4)) {
      emit({
        type: "INCOME",
        category: "Investment",
        amount: rint(1500, 4800),
        description: pick(MERCHANTS.investment) + " returns",
        date: dayIn(month, rint(10, 20)),
        paymentMethod: "NetBanking",
      });
    }
    if (chance(0.3)) {
      emit({
        type: "INCOME",
        category: "Other",
        amount: rint(4000, 12000),
        description: "Freelance project payout",
        date: dayIn(month, rint(12, 26)),
        paymentMethod: "UPI",
      });
    }

    // ── Fixed monthly expenses ───────────────────────────────
    emit({ type: "EXPENSE", category: "Bills", amount: 15000, description: "Rent - Apartment (Koramangala)", date: dayIn(month, 2), paymentMethod: "NetBanking" });
    emit({ type: "EXPENSE", category: "Bills", amount: rint(900, 1600), description: "BESCOM Electricity", date: dayIn(month, 6), paymentMethod: "UPI" });
    emit({ type: "EXPENSE", category: "Bills", amount: 999, description: "Jio Fiber broadband", date: dayIn(month, 7), paymentMethod: "UPI" });
    emit({ type: "EXPENSE", category: "Bills", amount: rint(399, 799), description: pick(["Airtel Postpaid", "Tata Play"]), date: dayIn(month, 8), paymentMethod: "UPI" });

    // Investment SIP (money going out)
    emit({ type: "EXPENSE", category: "Investment", amount: pick([5000, 7500, 10000]), description: "Groww SIP - Index Fund", date: dayIn(month, 5), paymentMethod: "NetBanking" });

    // ── Food ─────────────────────────────────────────────────
    // Groceries (2x)
    for (let i = 0; i < 2; i++) {
      emit({ type: "EXPENSE", category: "Food", amount: rint(1400, 2600), description: pick(MERCHANTS.groceries) + " groceries", date: dayIn(month, rint(3, maxDay)), paymentMethod: pick(["UPI", "Card"]) });
    }
    // Food delivery — MORE this month to create a visible increase
    const deliveryCount = isCurrent ? rint(12, 15) : rint(7, 10);
    for (let i = 0; i < deliveryCount; i++) {
      emit({ type: "EXPENSE", category: "Food", amount: rint(220, 640), description: pick(MERCHANTS.foodDelivery) + " order", date: dayIn(month, rint(1, maxDay)), paymentMethod: "UPI" });
    }
    // Dining out
    const diningCount = isCurrent ? 3 : 2;
    for (let i = 0; i < diningCount; i++) {
      emit({ type: "EXPENSE", category: "Food", amount: rint(700, 1500), description: pick(MERCHANTS.restaurants) + " dine-in", date: dayIn(month, rint(4, maxDay)), paymentMethod: pick(["Card", "UPI"]) });
    }

    // ── Transport ────────────────────────────────────────────
    const rideCount = rint(5, 9);
    for (let i = 0; i < rideCount; i++) {
      emit({ type: "EXPENSE", category: "Transport", amount: rint(120, 420), description: pick(MERCHANTS.transport) + " ride", date: dayIn(month, rint(1, maxDay)), paymentMethod: "UPI" });
    }
    emit({ type: "EXPENSE", category: "Transport", amount: rint(1800, 2600), description: "Indian Oil fuel", date: dayIn(month, rint(8, maxDay)), paymentMethod: "Card" });

    // ── Shopping — MORE this month ───────────────────────────
    const shopCount = isCurrent ? rint(5, 6) : rint(2, 4);
    for (let i = 0; i < shopCount; i++) {
      emit({ type: "EXPENSE", category: "Shopping", amount: rint(700, 3800), description: pick(MERCHANTS.shopping) + " order", date: dayIn(month, rint(2, maxDay)), paymentMethod: pick(["Card", "UPI"]) });
    }

    // ── Entertainment ────────────────────────────────────────
    emit({ type: "EXPENSE", category: "Entertainment", amount: 649, description: "Netflix subscription", date: dayIn(month, 3), paymentMethod: "Card" });
    if (chance(0.7)) emit({ type: "EXPENSE", category: "Entertainment", amount: 119, description: "Spotify Premium", date: dayIn(month, 4), paymentMethod: "UPI" });
    if (chance(0.5)) emit({ type: "EXPENSE", category: "Entertainment", amount: rint(400, 1200), description: pick(["PVR Cinemas", "BookMyShow"]) + " tickets", date: dayIn(month, rint(9, maxDay)), paymentMethod: "Card" });

    // ── Health ───────────────────────────────────────────────
    emit({ type: "EXPENSE", category: "Health", amount: 1499, description: "cult.fit membership", date: dayIn(month, 5), paymentMethod: "UPI" });
    if (chance(0.6)) emit({ type: "EXPENSE", category: "Health", amount: rint(250, 900), description: pick(["Apollo Pharmacy", "PharmEasy", "1mg"]) + " purchase", date: dayIn(month, rint(6, maxDay)), paymentMethod: "UPI" });

    // ── Education ─────────────────────────────────────────────
    if (chance(0.45)) emit({ type: "EXPENSE", category: "Education", amount: rint(500, 1600), description: pick(MERCHANTS.education) + " course", date: dayIn(month, rint(10, maxDay)), paymentMethod: "Card" });

    // ── Misc ─────────────────────────────────────────────────
    if (chance(0.5)) emit({ type: "EXPENSE", category: "Other", amount: rint(300, 1500), description: pick(["Gift", "Donation", "Stationery", "Repairs"]), date: dayIn(month, rint(5, maxDay)), paymentMethod: pick(["UPI", "Cash"]) });
  }

  // ── Inject a clear ANOMALY in the current month ──────────────
  // Usual restaurant spend ~₹1,000; this is ~6x higher → triggers detection.
  const anomalyNow = new Date();
  txns.push({
    type: "EXPENSE",
    category: "Food",
    amount: 8000,
    description: "Team dinner - The Bombay Canteen",
    date: new Date(
  anomalyNow.getFullYear(),
  anomalyNow.getMonth(),
  Math.max(1, anomalyNow.getDate() - 1),
  21,
  15
),
    paymentMethod: "Card",
  });

  return txns.map((t) => ({ ...t, amount: round2(t.amount) }));
}

const DEMO_BUDGETS = [
  { category: "Food", amount: 8000 },
  { category: "Shopping", amount: 6000 },
  { category: "Transport", amount: 3000 },
  { category: "Bills", amount: 20000 },
  { category: "Entertainment", amount: 2000 },
  { category: "Health", amount: 2500 },
];

const DEFAULT_DASHBOARD_LAYOUT_JSON = JSON.stringify(DEFAULT_DASHBOARD_LAYOUT);

async function main() {
  console.log("🌱 Seeding FinPilot AI…");

  // 1) Categories (idempotent upsert)
  for (const c of CATEGORY_DEFS) {
    await prisma.category.upsert({
      where: { name: c.name },
      update: { icon: c.icon, color: c.color, type: c.type, sortOrder: c.sortOrder, isSystem: true },
      create: { name: c.name, icon: c.icon, color: c.color, type: c.type, sortOrder: c.sortOrder, isSystem: true },
    });
  }
  const categories = await prisma.category.findMany();
  const catId = new Map(categories.map((c) => [c.name, c.id]));
  console.log(`  ✓ ${categories.length} categories`);

  // 2) Demo user (idempotent)
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const demo = await prisma.user.upsert({
    where: { email: DEMO_EMAIL },
    update: { name: DEMO_NAME, passwordHash, isDemo: true },
    create: { email: DEMO_EMAIL, name: DEMO_NAME, passwordHash, isDemo: true, currency: "INR" },
  });

  // Reset demo user's financial data so re-seeding is clean
  await prisma.$transaction([
    prisma.transaction.deleteMany({ where: { userId: demo.id } }),
    prisma.budget.deleteMany({ where: { userId: demo.id } }),
    prisma.aIInsight.deleteMany({ where: { userId: demo.id } }),
    prisma.chatMessage.deleteMany({ where: { userId: demo.id } }),
  ]);

  // 3) Transactions
  const seeds = buildTransactions();
  await prisma.transaction.createMany({
    data: seeds.map((t) => ({
      userId: demo.id,
      categoryId: catId.get(t.category)!,
      type: t.type,
      amount: t.amount,
      description: t.description,
      date: t.date,
      paymentMethod: t.paymentMethod,
      isDemo: true,
    })),
  });
  console.log(`  ✓ ${seeds.length} demo transactions`);

  // 4) Budgets
  for (const b of DEMO_BUDGETS) {
    await prisma.budget.create({
      data: { userId: demo.id, categoryId: catId.get(b.category)!, amount: b.amount, period: "MONTHLY" },
    });
  }
  console.log(`  ✓ ${DEMO_BUDGETS.length} budgets`);

  // 5) Dashboard layout
  await prisma.dashboardPreference.upsert({
    where: { userId: demo.id },
    update: { layout: DEFAULT_DASHBOARD_LAYOUT_JSON },
    create: { userId: demo.id, layout: DEFAULT_DASHBOARD_LAYOUT_JSON },
  });
  console.log("  ✓ dashboard layout");

  const income = seeds.filter((t) => t.type === "INCOME").reduce((s, t) => s + t.amount, 0);
  const expense = seeds.filter((t) => t.type === "EXPENSE").reduce((s, t) => s + t.amount, 0);
  console.log("\n✅ Seed complete.");
  console.log(`   Demo login → ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  console.log(`   Lifetime income ₹${income.toLocaleString("en-IN")} · expense ₹${expense.toLocaleString("en-IN")} · balance ₹${(income - expense).toLocaleString("en-IN")}`);
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
