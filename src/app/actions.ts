"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { importWorkbook, type ImportResult } from "@/lib/excel";
import { TYPES, parseDay, type TxType } from "@/lib/format";
import { canHold } from "@/lib/defaults";
import { getMe, lockAdminMode, requireUser, unlockAdminMode } from "@/lib/auth";
import { ADMIN_NOTE, entryOwner, mayUse, type Me } from "@/lib/perm";

export type FormState = { error?: string; ok?: string } | undefined;

const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/,/g, "")) || 0;
const id = (v: FormDataEntryValue | null) => (v ? Number(v) || null : null);
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

function refresh() {
  revalidatePath("/", "layout");
}

// ---------- permissions

class NotAllowed extends Error {}

/** Settings, people, currency and imports: admin mode only. */
async function requireAdmin() {
  const me = await getMe();
  if (!me.admin) throw new NotAllowed("Unlock admin mode to change settings.");
  return me;
}

async function accountOwner(accountId: number | null) {
  if (!accountId) return null;
  return (await db.account.findUnique({ where: { id: accountId }, select: { ownerId: true } }))?.ownerId ?? null;
}

/** The account money comes from (or goes into, for income) must be your own, unless admin. */
async function checkFromAccount(me: Me, accountId: number | null): Promise<string | null> {
  if (me.admin || !accountId) return null;
  return (await accountOwner(accountId)) === me.memberId ? null : "You can only use your own accounts. Unlock admin mode to use someone else's.";
}

/** Existing entry: only its owner (or admin) may change it. */
async function checkEntry(me: Me, txId: number): Promise<string | null> {
  if (me.admin) return null;
  const t = await db.transaction.findUnique({ where: { id: txId }, select: { memberId: true, account: { select: { ownerId: true } } } });
  if (!t) return "That entry no longer exists.";
  return entryOwner(t) === me.memberId ? null : ADMIN_NOTE;
}

export async function unlockAdmin(_: FormState, fd: FormData): Promise<FormState> {
  const r = await unlockAdminMode(str(fd.get("password")));
  if (r === "unset") return { error: "No admin password yet. Set one on the computer with: npm run user:password (choose A)." };
  if (r === "wrong") {
    await new Promise((res) => setTimeout(res, 1500)); // slow down guessing
    return { error: "Wrong admin password." };
  }
  refresh();
  return { ok: "Admin mode on for 30 minutes" };
}

export async function lockAdmin() {
  await lockAdminMode();
  refresh();
}

// ---------- transactions

async function readTx(fd: FormData) {
  const type = str(fd.get("type")) as TxType;
  const amount = num(fd.get("amount"));
  const date = str(fd.get("date"));
  const accountId = id(fd.get("accountId"));
  const toAccountId = id(fd.get("toAccountId"));
  const categoryId = id(fd.get("categoryId"));
  let memberId = id(fd.get("memberId"));

  if (!TYPES.includes(type)) return { error: "Choose Money out, Money in or Transfer." };
  if (!(amount > 0)) return { error: "Enter an amount greater than 0." };
  if (type !== "TRANSFER" && !categoryId) return { error: "Choose a category." };
  if (!accountId) return { error: type === "INCOME" ? "Choose which account the money went into." : "Choose which account the money came from." };
  if (type === "TRANSFER" && (!toAccountId || toAccountId === accountId)) return { error: "Choose a different account to move the money to." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick a date." };

  const [account, toAccount] = await Promise.all([
    db.account.findUnique({ where: { id: accountId } }),
    toAccountId ? db.account.findUnique({ where: { id: toAccountId } }) : null,
  ]);
  if (!account) return { error: "That account no longer exists." };
  memberId ??= account.ownerId;
  if (!memberId) return { error: "Choose who it belongs to." };

  return {
    data: {
      type,
      amount: Math.round(amount * 100) / 100,
      date: parseDay(date),
      memberId,
      accountId,
      categoryId: type === "TRANSFER" ? null : categoryId,
      toAccountId: type === "TRANSFER" ? toAccountId : null,
      toMemberId: type === "TRANSFER" ? (toAccount?.ownerId ?? null) : null,
      description: str(fd.get("description")),
      payee: type === "TRANSFER" ? "" : str(fd.get("payee")),
      notes: str(fd.get("notes")),
    },
  };
}

/** Finds (or creates) an item under a group, used for interest paid/received. */
async function itemId(kind: "INCOME" | "EXPENSE", groupName: string, itemName: string) {
  let group = await db.category.findFirst({ where: { kind, parentId: null, name: groupName } });
  group ??= await db.category.create({ data: { kind, name: groupName, icon: kind === "INCOME" ? "📈" : "🏦", sortOrder: 90 } });
  if (!itemName) return group.id;
  const item =
    (await db.category.findFirst({ where: { parentId: group.id, name: itemName } })) ??
    (await db.category.create({ data: { kind, name: itemName, parentId: group.id, sortOrder: 90 } }));
  return item.id;
}

/** Optional bank transfer fee (ticked on the transfer form): a separate expense from the sending account. */
async function addBankFee(fd: FormData, t: { date: Date; memberId: number; accountId: number | null; toAccountId: number | null }) {
  if (fd.get("bankFee") !== "on" || !t.accountId) return 0;
  const fee = Math.round(num(fd.get("bankFeeAmount")) * 100) / 100;
  if (!(fee > 0)) return 0;
  const to = t.toAccountId ? await db.account.findUnique({ where: { id: t.toAccountId } }) : null;
  await db.transaction.create({
    data: {
      type: "EXPENSE",
      date: t.date,
      amount: fee,
      memberId: t.memberId,
      accountId: t.accountId,
      categoryId: await itemId("EXPENSE", "Bank charges", "Transfer fees"),
      description: `Transfer fee${to ? ` to ${to.name}${to.bankName ? ` (${to.bankName})` : ""}` : ""}`,
    },
  });
  return fee;
}

type Split = { categoryId: number; amount: number };
function readSplits(fd: FormData): Split[] {
  try {
    const raw = JSON.parse(str(fd.get("splits")) || "[]") as { categoryId: unknown; amount: unknown }[];
    return raw
      .map((r) => ({ categoryId: Number(r.categoryId), amount: Math.round(Number(r.amount) * 100) / 100 }))
      .filter((r) => r.categoryId > 0 && r.amount > 0);
  } catch {
    return [];
  }
}

export async function addTransaction(_: FormState, fd: FormData): Promise<FormState> {
  const me = await getMe();
  // A split bill: one payment spread across several items (e.g. a bulk grocery shop).
  const splits = fd.get("type") === "EXPENSE" ? readSplits(fd) : [];
  if (splits.length) {
    const total = Math.round(splits.reduce((a, x) => a + x.amount, 0) * 100) / 100;
    fd.set("amount", String(total));
    fd.set("categoryId", String(splits[0].categoryId));
  }

  const r = await readTx(fd);
  if ("error" in r) return { error: r.error };
  const denied = await checkFromAccount(me, r.data.accountId);
  if (denied) return { error: denied };

  if (splits.length) {
    const desc = r.data.description || "Split bill";
    await db.transaction.createMany({
      data: splits.map((x) => ({ ...r.data, categoryId: x.categoryId, amount: x.amount, description: desc })),
    });
    refresh();
    return { ok: `Saved bill of ${r.data.amount.toLocaleString("en-LK")} split into ${splits.length} items` };
  }

  // Loan / card payments and repayments can include an interest part, recorded separately.
  const interest = Math.round(num(fd.get("interest")) * 100) / 100;
  if (r.data.type === "TRANSFER" && interest > 0) {
    if (interest > r.data.amount) return { error: "The interest part can't be more than the total." };
    const [from, to] = await Promise.all([
      db.account.findUnique({ where: { id: r.data.accountId } }),
      db.account.findUnique({ where: { id: r.data.toAccountId! } }),
    ]);
    if (to?.type === "CREDIT")
      return { error: "For a credit card, enter the full payment with no interest part. Card interest is already in what the card owes." };
    const principal = Math.round((r.data.amount - interest) * 100) / 100;
    const base = { date: r.data.date, memberId: r.data.memberId, notes: r.data.notes };
    if (to?.type === "LOAN") {
      // paying a loan installment: interest is an expense from the paying account, the rest reduces the loan
      await db.transaction.create({
        data: {
          ...base,
          type: "EXPENSE",
          amount: interest,
          accountId: r.data.accountId,
          categoryId: await itemId("EXPENSE", "Loans & EMI", "Loan interest"),
          description: `Interest on ${to.name}`,
        },
      });
    } else if (from?.type === "LENT") {
      // repayment received: interest is income into the receiving account, the rest reduces what they owe
      await db.transaction.create({
        data: {
          ...base,
          type: "INCOME",
          amount: interest,
          accountId: r.data.toAccountId,
          memberId: r.data.toMemberId ?? r.data.memberId,
          categoryId: await itemId("INCOME", "Interest & investments", ""),
          description: `Interest from ${from.counterparty || from.name}`,
        },
      });
    }
    if (principal > 0) await db.transaction.create({ data: { ...r.data, amount: principal } });
    await addBankFee(fd, r.data);
    refresh();
    return { ok: `Saved ${r.data.amount.toLocaleString("en-LK")} (interest ${interest.toLocaleString("en-LK")})` };
  }

  await db.transaction.create({ data: r.data });
  const fee = r.data.type === "TRANSFER" ? await addBankFee(fd, r.data) : 0;
  refresh();
  const what = r.data.type === "INCOME" ? "income" : r.data.type === "EXPENSE" ? "expense" : "transfer";
  return { ok: `Saved ${what} of ${r.data.amount.toLocaleString("en-LK")}${fee ? ` + fee ${fee.toLocaleString("en-LK")}` : ""}` };
}

export async function updateTransaction(txId: number, _: FormState, fd: FormData): Promise<FormState> {
  const me = await getMe();
  const r = await readTx(fd);
  if ("error" in r) return { error: r.error };
  const denied = (await checkEntry(me, txId)) ?? (await checkFromAccount(me, r.data.accountId));
  if (denied) return { error: denied };
  await db.transaction.update({ where: { id: txId }, data: r.data });
  refresh();
  return { ok: "Changes saved" };
}

export async function deleteTransaction(txId: number) {
  const denied = await checkEntry(await getMe(), txId);
  if (denied) throw new NotAllowed(denied);
  await db.transaction.delete({ where: { id: txId } });
  refresh();
}

// ---------- categories (groups and items)

/** Quick-add an item under a group from the entry form. */
export async function quickAddItem(parentId: number, name: string) {
  await requireUser();
  const parent = await db.category.findUnique({ where: { id: parentId } });
  const clean = name.trim();
  if (!parent || !clean) return null;
  const existing = await db.category.findFirst({ where: { parentId, name: clean } });
  const item = existing ?? (await db.category.create({ data: { name: clean, kind: parent.kind, parentId, sortOrder: 99 } }));
  refresh();
  return { id: item.id, name: item.name, parentId };
}

export async function addGroup(fd: FormData) {
  await requireAdmin();
  const name = str(fd.get("name"));
  const kind = fd.get("kind") === "INCOME" ? "INCOME" : "EXPENSE";
  if (name) await db.category.create({ data: { name, kind, icon: str(fd.get("icon")) || "🏷️", budget: num(fd.get("budget")), sortOrder: 99 } });
  refresh();
}

export async function addItem(parentId: number, fd: FormData) {
  await requireAdmin();
  const name = str(fd.get("name"));
  if (name) await quickAddItem(parentId, name);
  refresh();
}

export async function updateCategory(catId: number, fd: FormData) {
  await requireAdmin();
  const name = str(fd.get("name"));
  const data: { name?: string; budget?: number; icon?: string } = {};
  if (name) data.name = name;
  if (fd.has("budget")) data.budget = num(fd.get("budget"));
  if (fd.has("icon")) data.icon = str(fd.get("icon"));
  await db.category.update({ where: { id: catId }, data });
  refresh();
}

export async function deleteCategory(catId: number) {
  await requireAdmin();
  const ids = [catId, ...(await db.category.findMany({ where: { parentId: catId }, select: { id: true } })).map((c) => c.id)];
  const used = await db.transaction.count({ where: { categoryId: { in: ids } } });
  if (!used) await db.category.delete({ where: { id: catId } });
  refresh();
}

// ---------- accounts

/**
 * Reads the account form. The user types what they see today:
 *  - cash / bank: the current balance
 *  - credit card: the limit and the available amount (owed = limit - available, stored as a negative balance)
 * `txEffect` is what existing entries already add to the balance, so the opening value is set to make today's
 * balance match what was typed.
 */
const ACCOUNT_KINDS = ["CASH", "BANK", "CREDIT", "FD", "LOAN", "LENT"];

function readAccount(fd: FormData, txEffect = 0) {
  const type = ACCOUNT_KINDS.includes(str(fd.get("type"))) ? str(fd.get("type")) : "CASH";
  const creditLimit = type === "CREDIT" ? num(fd.get("creditLimit")) : 0;
  const available = fd.get("available") === "" || fd.get("available") === null ? creditLimit : num(fd.get("available"));
  const principal = type === "LOAN" || type === "LENT" ? num(fd.get("principal")) : 0;
  const outstanding = fd.get("outstanding") === "" || fd.get("outstanding") === null ? principal : num(fd.get("outstanding"));
  // today's balance: negative while we owe (cards, loans taken), positive while owed to us (loans given)
  const today =
    type === "CREDIT" ? -(creditLimit - available) : type === "LOAN" ? -outstanding : type === "LENT" ? outstanding : num(fd.get("balance"));
  const bankName = type === "CASH" || type === "LENT" ? "" : str(fd.get("bankName"));
  const counterparty = type === "LENT" ? str(fd.get("counterparty")) : "";
  const dated = type === "FD" || type === "LOAN" || type === "LENT";
  const day = (k: string) => (/^\d{4}-\d{2}-\d{2}$/.test(str(fd.get(k))) ? parseDay(str(fd.get(k))) : null);
  const fallbackName = type === "LENT" ? (counterparty ? `Loan to ${counterparty}` : "") : type === "LOAN" && bankName ? `${bankName} loan` : bankName;
  return {
    data: {
      name: str(fd.get("name")) || fallbackName,
      type,
      bankName,
      counterparty,
      number: type === "CASH" || type === "LENT" ? "" : str(fd.get("number")).replace(/\s+/g, ""),
      ownerId: id(fd.get("ownerId")),
      opening: Math.round((today - txEffect) * 100) / 100,
      creditLimit,
      principal,
      installment: type === "LOAN" ? num(fd.get("installment")) : 0,
      interestRate: dated ? num(fd.get("interestRate")) : 0,
      startDate: dated ? day("startDate") : null,
      maturityDate: dated ? day("maturityDate") : null,
    },
    available,
    outstanding,
  };
}

function checkAccount(r: ReturnType<typeof readAccount>): string | null {
  const d = r.data;
  if (!d.name) return "Give the account a name, e.g. “BOC Savings” or “Sampath Visa”.";
  if (!d.ownerId) return "Choose whose account it is.";
  if (d.type === "CREDIT" && !(d.creditLimit > 0)) return "Enter the card’s credit limit.";
  if (d.type === "CREDIT" && (r.available < 0 || r.available > d.creditLimit)) return "Available amount must be between 0 and the limit.";
  if (["BANK", "CREDIT", "FD"].includes(d.type) && !d.bankName) return "Enter the bank name.";
  if (d.type === "LOAN" && !d.bankName) return "Enter who gave the loan (bank or person).";
  if (d.type === "LENT" && !d.counterparty) return "Enter who you gave the loan to.";
  if ((d.type === "LOAN" || d.type === "LENT") && r.outstanding > d.principal && d.principal > 0) return "Amount still to pay can't be more than the loan amount.";
  if (d.type === "FD" && d.startDate && d.maturityDate && d.maturityDate <= d.startDate) return "Maturity date must be after the start date.";
  return null;
}

async function ownerCanHold(ownerId: number | null) {
  const m = ownerId ? await db.member.findUnique({ where: { id: ownerId } }) : null;
  return !!m && canHold(m);
}

export async function addAccount(_: FormState, fd: FormData): Promise<FormState> {
  const me = await getMe();
  const r = readAccount(fd);
  const err = checkAccount(r);
  if (err) return { error: err };
  if (!mayUse(me, r.data.ownerId)) return { error: "You can only add accounts for yourself. Unlock admin mode to add one for someone else." };
  if (!(await ownerCanHold(r.data.ownerId))) return { error: "Accounts can only belong to Susil, Sahas or Manavi (not Family or Other)." };
  await db.account.create({ data: { ...r.data, sortOrder: { CASH: 0, BANK: 1, FD: 2, CREDIT: 3, LOAN: 4, LENT: 5 }[r.data.type] ?? 6 } });
  refresh();
  return { ok: `Added ${r.data.name}` };
}

export async function updateAccount(accId: number, _: FormState, fd: FormData): Promise<FormState> {
  const me = await getMe();
  if (!mayUse(me, await accountOwner(accId))) return { error: ADMIN_NOTE };
  const [sums, ins] = await Promise.all([
    db.transaction.groupBy({ by: ["type"], where: { accountId: accId }, _sum: { amount: true } }),
    db.transaction.aggregate({ where: { toAccountId: accId, type: "TRANSFER" }, _sum: { amount: true } }),
  ]);
  const s = (t: string) => sums.find((x) => x.type === t)?._sum.amount ?? 0;
  const txEffect = s("INCOME") - s("EXPENSE") - s("TRANSFER") + (ins._sum.amount ?? 0);
  const r = readAccount(fd, txEffect);
  const err = checkAccount(r);
  if (err) return { error: err };
  if (!(await ownerCanHold(r.data.ownerId))) return { error: "Accounts can only belong to Susil, Sahas or Manavi." };
  if (!mayUse(me, r.data.ownerId)) return { error: "Only admin mode can give an account to someone else." };
  await db.account.update({ where: { id: accId }, data: r.data });
  refresh();
  return { ok: "Saved" };
}

export async function removeAccount(accId: number) {
  if (!mayUse(await getMe(), await accountOwner(accId))) throw new NotAllowed(ADMIN_NOTE);
  const used = await db.transaction.count({ where: { OR: [{ accountId: accId }, { toAccountId: accId }] } });
  if (used) await db.account.update({ where: { id: accId }, data: { archived: true } });
  else await db.account.delete({ where: { id: accId } });
  refresh();
  redirect("/accounts");
}

// ---------- people & settings

export async function saveCurrency(fd: FormData) {
  await requireAdmin();
  const value = str(fd.get("currency")) || "LKR";
  await db.setting.upsert({ where: { key: "currency" }, create: { key: "currency", value }, update: { value } });
  refresh();
}

export async function addMember(fd: FormData) {
  await requireAdmin();
  const name = str(fd.get("name"));
  if (name) {
    const m = await db.member.upsert({ where: { name }, create: { name, sortOrder: 50 }, update: {} });
    if (canHold(m) && !(await db.account.count({ where: { ownerId: m.id } })))
      await db.account.create({ data: { name: "Cash", type: "CASH", ownerId: m.id } });
  }
  refresh();
}

export async function renameMember(memberId: number, fd: FormData) {
  await requireAdmin();
  const name = str(fd.get("name"));
  if (name) await db.member.update({ where: { id: memberId }, data: { name } });
  refresh();
}

export async function deleteMember(memberId: number) {
  await requireAdmin();
  const used = await db.transaction.count({ where: { OR: [{ memberId }, { toMemberId: memberId }] } });
  if (!used) {
    await db.account.deleteMany({ where: { ownerId: memberId } });
    await db.member.delete({ where: { id: memberId } });
  }
  refresh();
}

export async function importExcel(_: ImportResult | { error: string } | undefined, fd: FormData) {
  if (!(await getMe()).admin) return { error: "Unlock admin mode to import." };
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose an .xlsx file first." };
  try {
    const res = await importWorkbook(await file.arrayBuffer());
    refresh();
    return res;
  } catch {
    return { error: "That file couldn't be read. Use the Household Budget Tracker .xlsx." };
  }
}
