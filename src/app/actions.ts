"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { importWorkbook, type ImportResult } from "@/lib/excel";
import { TYPES, monthKey, parseDay, type TxType } from "@/lib/format";

export type FormState = { error?: string; ok?: string } | undefined;

function readTx(fd: FormData) {
  const type = String(fd.get("type")) as TxType;
  const amount = Number(String(fd.get("amount") ?? "").replace(/,/g, ""));
  const date = String(fd.get("date") ?? "");
  const memberId = Number(fd.get("memberId"));
  const categoryId = fd.get("categoryId") ? Number(fd.get("categoryId")) : null;
  const toMemberId = fd.get("toMemberId") ? Number(fd.get("toMemberId")) : null;
  const paymentMethodId = fd.get("paymentMethodId") ? Number(fd.get("paymentMethodId")) : null;

  if (!TYPES.includes(type)) return { error: "Choose Expense, Income or Transfer." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { error: "Pick a date." };
  if (!(amount > 0)) return { error: "Enter an amount greater than 0." };
  if (!memberId) return { error: "Choose who it belongs to." };
  if (type !== "TRANSFER" && !categoryId) return { error: "Choose a category." };
  if (type === "TRANSFER" && (!toMemberId || toMemberId === memberId))
    return { error: "For a transfer, choose a different person to receive it." };

  return {
    data: {
      type,
      amount: Math.round(amount * 100) / 100,
      date: parseDay(date),
      memberId,
      categoryId: type === "TRANSFER" ? null : categoryId,
      toMemberId: type === "TRANSFER" ? toMemberId : null,
      paymentMethodId,
      description: String(fd.get("description") ?? "").trim(),
      notes: String(fd.get("notes") ?? "").trim(),
    },
  };
}

function refresh() {
  revalidatePath("/", "layout");
}

export async function addTransaction(_: FormState, fd: FormData): Promise<FormState> {
  const r = readTx(fd);
  if ("error" in r) return { error: r.error };
  await db.transaction.create({ data: r.data });
  refresh();
  return { ok: `Saved ${r.data.type === "INCOME" ? "income" : r.data.type === "EXPENSE" ? "expense" : "transfer"} of ${r.data.amount.toLocaleString()}` };
}

export async function updateTransaction(id: number, _: FormState, fd: FormData): Promise<FormState> {
  const r = readTx(fd);
  if ("error" in r) return { error: r.error };
  await db.transaction.update({ where: { id }, data: r.data });
  refresh();
  redirect(`/transactions?m=${monthKey(r.data.date)}`);
}

export async function deleteTransaction(id: number) {
  await db.transaction.delete({ where: { id } });
  refresh();
}

// ---------- Settings

export async function saveCurrency(fd: FormData) {
  const value = String(fd.get("currency") ?? "").trim() || "LKR";
  await db.setting.upsert({ where: { key: "currency" }, create: { key: "currency", value }, update: { value } });
  refresh();
}

export async function addMember(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  if (name) await db.member.upsert({ where: { name }, create: { name, sortOrder: 99 }, update: {} });
  refresh();
}

export async function renameMember(id: number, fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  if (name) await db.member.update({ where: { id }, data: { name } });
  refresh();
}

export async function deleteMember(id: number) {
  const used = await db.transaction.count({ where: { OR: [{ memberId: id }, { toMemberId: id }] } });
  if (!used) await db.member.delete({ where: { id } });
  refresh();
}

export async function addCategory(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  const kind = fd.get("kind") === "INCOME" ? "INCOME" : "EXPENSE";
  const budget = Number(fd.get("budget") ?? 0) || 0;
  if (name)
    await db.category.upsert({
      where: { name_kind: { name, kind } },
      create: { name, kind, budget, sortOrder: 99 },
      update: { budget },
    });
  refresh();
}

export async function updateCategory(id: number, fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  const budget = Number(String(fd.get("budget") ?? "0").replace(/,/g, "")) || 0;
  if (name) await db.category.update({ where: { id }, data: { name, budget } });
  refresh();
}

export async function deleteCategory(id: number) {
  const used = await db.transaction.count({ where: { categoryId: id } });
  if (!used) await db.category.delete({ where: { id } });
  refresh();
}

export async function addPaymentMethod(fd: FormData) {
  const name = String(fd.get("name") ?? "").trim();
  if (name) await db.paymentMethod.upsert({ where: { name }, create: { name, sortOrder: 99 }, update: {} });
  refresh();
}

export async function deletePaymentMethod(id: number) {
  await db.transaction.updateMany({ where: { paymentMethodId: id }, data: { paymentMethodId: null } });
  await db.paymentMethod.delete({ where: { id } });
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
