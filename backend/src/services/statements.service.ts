import type {
  BillStatus,
  CurrencyCode,
  Division,
  DivisionEntry,
  ManualGroup,
  Statement,
  StatementCard,
  StatementsOverview,
  StatementsQuery,
  Transaction,
} from "@template/shared";

import { prisma } from "../lib/prisma.js";
import { daysBetween, todayUtc } from "../lib/schedule.js";
import { toTransaction, transactionInclude } from "./transactions.service.js";

const dateOf = (d: Date): string => d.toISOString().slice(0, 10);

type Cat = { id: string; parentId: string | null };
type Entry = DivisionEntry & { categoryId: string | null };

/** A split transaction contributes one entry per part, each in its own category. */
function entriesOf(tx: Transaction, sign: 1 | -1): Entry[] {
  if (tx.splits.length > 0) {
    return tx.splits.map((s) => ({
      transaction: tx,
      categoryId: s.categoryId,
      amount: sign * s.amount,
    }));
  }
  return [{ transaction: tx, categoryId: tx.categoryId, amount: sign * tx.amount }];
}

const strip = ({ transaction, amount }: Entry): DivisionEntry => ({ transaction, amount });
const sum = (entries: Entry[]): number => entries.reduce((total, e) => total + e.amount, 0);
const newest = (a: Entry, b: Entry): number => b.transaction.date.localeCompare(a.transaction.date);

/**
 * statement -> category -> subcategory -> transaction. Subcategories sit inside their parent;
 * transactions with no category form an "Uncategorised" division.
 */
export function buildDivisions(entries: Entry[], categories: Cat[]): Division[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const groups = new Map<string | null, { direct: Entry[]; sub: Map<string, Entry[]> }>();

  for (const entry of entries) {
    const category = entry.categoryId ? byId.get(entry.categoryId) : undefined;
    const topId = category ? (category.parentId ?? category.id) : null;
    const group = groups.get(topId) ?? { direct: [], sub: new Map<string, Entry[]>() };
    if (category?.parentId)
      group.sub.set(category.id, [...(group.sub.get(category.id) ?? []), entry]);
    else group.direct.push(entry);
    groups.set(topId, group);
  }

  return [...groups.entries()]
    .map(([categoryId, { direct, sub }]): Division => {
      const children = [...sub.entries()]
        .map(([childId, list]): Division => ({
          categoryId: childId,
          amount: sum(list),
          entries: [...list].sort(newest).map(strip),
          children: [],
        }))
        .sort((a, b) => b.amount - a.amount);
      return {
        categoryId,
        amount: sum(direct) + children.reduce((t, c) => t + c.amount, 0),
        entries: [...direct].sort(newest).map(strip),
        children,
      };
    })
    .sort((a, b) => b.amount - a.amount);
}

function statementStatus(statuses: string[]): BillStatus {
  if (statuses.every((s) => s === "PAID")) return "PAID";
  return statuses.includes("OVERDUE") ? "OVERDUE" : "UPCOMING";
}

export async function statementsOverview(
  userId: string,
  query: StatementsQuery,
): Promise<StatementsOverview> {
  const today = todayUtc();
  const [bills, categories, accounts] = await Promise.all([
    prisma.bill.findMany({
      where: { userId },
      include: {
        account: { select: { name: true, kind: true, currency: true, linkedAccountId: true } },
      },
      orderBy: { paymentDate: "desc" },
    }),
    prisma.category.findMany({ where: { userId }, select: { id: true, parentId: true } }),
    prisma.account.findMany({ where: { userId }, select: { id: true, name: true } }),
  ]);
  const bankName = new Map(accounts.map((a) => [a.id, a.name]));
  // The account that pays a bill: a card's linked bank, or the bank/cash account the bill sits on.
  const payerOf = (b: (typeof bills)[number]): string | null =>
    b.account.kind === "CREDIT_CARD" ? b.account.linkedAccountId : b.accountId;

  // Combine: same paying bank + same debit day + same currency = one statement.
  const grouped = new Map<string, typeof bills>();
  for (const bill of bills) {
    const bank = payerOf(bill) ?? `card:${bill.accountId}`;
    const key = `${bank}|${dateOf(bill.paymentDate)}|${bill.account.currency}`;
    grouped.set(key, [...(grouped.get(key) ?? []), bill]);
  }
  const chosen = [...grouped.entries()].slice(0, query.limit);
  const billIds = chosen.flatMap(([, list]) => list.map((b) => b.id));

  const [billTx, manualTx] = await Promise.all([
    prisma.transaction.findMany({
      where: { userId, billId: { in: billIds } },
      include: transactionInclude,
    }),
    manualTransactions(userId, query.manualMonths, today),
  ]);
  const byBill = new Map<string, Transaction[]>();
  for (const row of billTx) {
    if (row.billId) byBill.set(row.billId, [...(byBill.get(row.billId) ?? []), toTransaction(row)]);
  }

  const statements = chosen.map(([key, list]): Statement => {
    const first = list[0];
    if (!first) throw new Error("empty statement group");
    const daysUntil = daysBetween(today, dateOf(first.paymentDate));
    const cards = list.map((b): StatementCard => ({
      billId: b.id,
      accountId: b.accountId,
      accountName: b.name || b.account.name,
      totalAmount: b.totalAmount,
      // OVERDUE is derived from the date so it can't go stale.
      status: b.status === "PAID" ? "PAID" : daysUntil < 0 ? "OVERDUE" : "UPCOMING",
    }));
    const txs = list.flatMap((b) => byBill.get(b.id) ?? []);
    // Refunds (money in) reduce the statement, so divisions add up to the bill total.
    const entries = txs.flatMap((t) => entriesOf(t, t.direction === "IN" ? -1 : 1));
    return {
      key,
      bankAccountId: payerOf(first),
      bankName: payerOf(first) ? (bankName.get(payerOf(first) as string) ?? null) : null,
      currency: first.account.currency as CurrencyCode,
      paymentDate: dateOf(first.paymentDate),
      status: statementStatus(cards.map((c) => c.status)),
      daysUntil,
      total: list.reduce((t, b) => t + b.totalAmount, 0),
      transactionCount: txs.length,
      cards,
      divisions: buildDivisions(entries, categories),
    };
  });

  // Open statements first (soonest due), then history newest first.
  statements.sort((a, b) => {
    const aOpen = a.status !== "PAID";
    const bOpen = b.status !== "PAID";
    if (aOpen !== bOpen) return aOpen ? -1 : 1;
    return aOpen
      ? a.paymentDate.localeCompare(b.paymentDate)
      : b.paymentDate.localeCompare(a.paymentDate);
  });

  return { statements, manual: buildManual(manualTx, categories) };
}

async function manualTransactions(
  userId: string,
  months: number,
  today: string,
): Promise<Transaction[]> {
  if (months === 0) return [];
  const [y = 0, m = 0] = today.split("-").map(Number);
  const index = y * 12 + (m - 1) - (months - 1);
  const since = new Date(Date.UTC(Math.floor(index / 12), index % 12, 1));
  const rows = await prisma.transaction.findMany({
    where: { userId, billId: null, date: { gte: since } },
    include: transactionInclude,
    orderBy: { date: "desc" },
  });
  return rows.map(toTransaction);
}

function buildManual(txs: Transaction[], categories: Cat[]): ManualGroup[] {
  const groups = new Map<string, Transaction[]>();
  for (const tx of txs) {
    const key = `${tx.date.slice(0, 7)}|${tx.currency}`;
    groups.set(key, [...(groups.get(key) ?? []), tx]);
  }
  return [...groups.entries()]
    .map(([key, list]): ManualGroup => {
      const [month = "", currency = "JPY"] = key.split("|");
      const out = list.filter((t) => t.direction === "OUT");
      const received = list.filter((t) => t.direction === "IN");
      return {
        key,
        month,
        currency: currency as CurrencyCode,
        spent: out.reduce((t, x) => t + x.amount, 0),
        received: received.reduce((t, x) => t + x.amount, 0),
        transactionCount: list.length,
        divisions: buildDivisions(
          out.flatMap((t) => entriesOf(t, 1)),
          categories,
        ),
        income: received,
      };
    })
    .sort((a, b) => b.month.localeCompare(a.month) || a.currency.localeCompare(b.currency));
}
