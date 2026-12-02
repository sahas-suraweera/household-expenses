"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { importWorkbook, type ImportResult } from "@/lib/excel";
import { TYPES, monthKey, parseDay, type TxType } from "@/lib/format";

export type FormState = { error?: string; ok?: string } | undefined;

const num = (v: FormDataEntryValue | null) => Number(String(v ?? "").replace(/,/g, "")) || 0;
const id = (v: FormDataEntryValue | null) => (v ? Number(v) || null : null);
const str = (v: FormDataEntryValue | null) => String(v ?? "").trim();

function refresh() {
  revalidatePath("/", "layout");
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
      notes: str(fd.get("notes")),
    },
  };
}

export async function addTransaction(_: FormState, fd: FormData): Promise<FormState> {
  const r = await readTx(fd);
  if ("error" in r) return { error: r.error };
  await db.transaction.create({ data: r.data });
  refresh();
  const what = r.data.type === "INCOME" ? "income" : r.data.type === "EXPENSE" ? "expense" : "transfer";
  return { ok: `Saved ${what} of ${r.data.amount.toLocaleString("en-LK")}` };
}

export async function updateTransaction(txId: number, _: FormState, fd: FormData): Promise<FormState> {
  const r = await readTx(fd);
  if ("error" in r) return { error: r.error };
  await db.transaction.update({ where: { id: txId }, data: r.data });
  refresh();
  redirect(`/transactions?m=${monthKey(r.data.date)}`);
}

export async function deleteTransaction(txId: number) {
  await db.transaction.delete({ where: { id: txId } });
  refresh();
}

// ---------- categories (groups and items)

/** Quick-add an item under a group from the entry form. */
export async function quickAddItem(parentId: number, name: string) {
  const parent = await db.category.findUnique({ where: { id: parentId } });
  const clean = name.trim();
  if (!parent || !clean) return null;
  const existing = await db.category.findFirst({ where: { parentId, name: clean } });
  const item = existing ?? (await db.category.create({ data: { name: clean, kind: parent.kind, parentId, sortOrder: 99 } }));
  refresh();
  return { id: item.id, name: item.name, parentId };
}

export async function addGroup(fd: FormData) {
  const name = str(fd.get("name"));
  const kind = fd.get("kind") === "INCOME" ? "INCOME" : "EXPENSE";
  if (name) await db.category.create({ data: { name, kind, icon: str(fd.get("icon")) || "🏷️", budget: num(fd.get("budget")), sortOrder: 99 } });
  refresh();
}

export async function addItem(parentId: number, fd: FormData) {
  const name = str(fd.get("name"));
  if (name) await quickAddItem(parentId, name);
  refresh();
}

export async function updateCategory(catId: number, fd: FormData) {
  const name = str(fd.get("name"));
  const data: { name?: string; budget?: number; icon?: string } = {};
  if (name) data.name = name;
  if (fd.has("budget")) data.budget = num(fd.get("budget"));
  if (fd.has("icon")) data.icon = str(fd.get("icon"));
  await db.category.update({ where: { id: catId }, data });
  refresh();
}

export async function deleteCategory(catId: number) {
  const ids = [catId, ...(await db.category.findMany({ where: { parentId: catId }, select: { id: true } })).map((c) => c.id)];
  const used = await db.transaction.count({ where: { categoryId: { in: ids } } });
  if (!used) await db.category.delete({ where: { id: catId } });
  refresh();
}

// ---------- accounts

function readAccount(fd: FormData) {
  const type = ["CASH", "BANK", "CREDIT"].includes(str(fd.get("type"))) ? str(fd.get("type")) : "CASH";
  const opening = num(fd.get("opening"));
  return {
    name: str(fd.get("name")),
    type,
    ownerId: id(fd.get("ownerId")),
    // credit cards: the amount already owed is typed as a positive number and stored as a negative balance
    opening: type === "CREDIT" ? -Math.abs(opening) : opening,
    creditLimit: type === "CREDIT" ? num(fd.get("creditLimit")) : 0,
  };
}

export async function addAccount(_: FormState, fd: FormData): Promise<FormState> {
  const data = readAccount(fd);
  if (!data.name) return { error: "Give the account a name, e.g. “BOC savings” or “Sampath Visa”." };
  if (!data.ownerId) return { error: "Choose whose account it is." };
  if (data.type === "CREDIT" && !(data.creditLimit > 0)) return { error: "Enter the credit card limit." };
  await db.account.create({ data: { ...data, sortOrder: data.type === "CASH" ? 0 : data.type === "BANK" ? 1 : 2 } });
  refresh();
  return { ok: `Added ${data.name}` };
}

export async function updateAccount(accId: number, _: FormState, fd: FormData): Promise<FormState> {
  const data = readAccount(fd);
  if (!data.name || !data.ownerId) return { error: "Name and owner are needed." };
  await db.account.update({ where: { id: accId }, data });
  refresh();
  return { ok: "Saved" };
}

export async function removeAccount(accId: number) {
  const used = await db.transaction.count({ where: { OR: [{ accountId: accId }, { toAccountId: accId }] } });
  if (used) await db.account.update({ where: { id: accId }, data: { archived: true } });
  else await db.account.delete({ where: { id: accId } });
  refresh();
  redirect("/accounts");
}

// ---------- people & settings

export async function saveCurrency(fd: FormData) {
  const value = str(fd.get("currency")) || "LKR";
  await db.setting.upsert({ where: { key: "currency" }, create: { key: "currency", value }, update: { value } });
  refresh();
}

export async function addMember(fd: FormData) {
  const name = str(fd.get("name"));
  if (name) {
    const m = await db.member.upsert({ where: { name }, create: { name, sortOrder: 50 }, update: {} });
    if (!(await db.account.count({ where: { ownerId: m.id } })))
      await db.account.create({ data: { name: "Cash", type: "CASH", ownerId: m.id } });
  }
  refresh();
}

export async function renameMember(memberId: number, fd: FormData) {
  const name = str(fd.get("name"));
  if (name) await db.member.update({ where: { id: memberId }, data: { name } });
  refresh();
}

export async function deleteMember(memberId: number) {
  const used = await db.transaction.count({ where: { OR: [{ memberId }, { toMemberId: memberId }] } });
  if (!used) {
    await db.account.deleteMany({ where: { ownerId: memberId } });
    await db.member.delete({ where: { id: memberId } });
  }
  refresh();
}

export async function importExcel(_: ImportResult | { error: string } | undefined, fd: FormData) {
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
