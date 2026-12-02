import Link from "next/link";
import {
  addGroup, addItem, addMember, deleteCategory, deleteMember, renameMember, saveCurrency, updateCategory,
} from "@/app/actions";
import DeleteButton from "@/components/DeleteButton";
import { DialogButton, DialogForm } from "@/components/Dialog";
import AdminButton from "@/components/AdminButton";
import ImportForm from "@/components/ImportForm";
import { getMe } from "@/lib/auth";
import { Card, CardTitle } from "@/components/ui";
import { db } from "@/lib/db";
import { getSetup, type Group } from "@/lib/data";
import { ICON_CHOICES } from "@/lib/defaults";

export const dynamic = "force-dynamic";

const input = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1f4e78]";
const saveBtn = "rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200";
const addBtn = "rounded-lg bg-[#1f4e78] px-4 py-2 text-sm font-semibold text-white";

export default async function SettingsPage() {
  const { members, groups, currency } = await getSetup();
  const [usedCats, usedMembers] = await Promise.all([
    db.transaction.groupBy({ by: ["categoryId"] }),
    db.transaction.groupBy({ by: ["memberId"] }),
  ]);
  const usedCat = new Set(usedCats.map((u) => u.categoryId));
  const usedMem = new Set(usedMembers.map((u) => u.memberId));
  const year = new Date().getFullYear();
  const me = await getMe();

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>

      <nav className="flex flex-wrap gap-2 text-sm">
        {[["#people", "👥 People"], ["#categories", "🗂️ Spending categories"], ["#income", "💰 Income sources"], ["#excel", "📄 Excel"]].map(([h, l]) => (
          <a key={h} href={h} className="rounded-full border border-slate-200 bg-white px-3 py-1.5">{l}</a>
        ))}
        <Link href="/accounts" className="rounded-full border border-slate-200 bg-white px-3 py-1.5">👛 Accounts & cards</Link>
      </nav>

      {!me.admin && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <span>🔒 Settings are view-only. Unlock admin mode to change people, categories, currency or import.</span>
          <AdminButton label="🔒 Unlock admin mode" />
        </div>
      )}

      {/* Everything below is disabled until admin mode is on (the server checks too). */}
      <fieldset disabled={!me.admin} className="m-0 min-w-0 space-y-5 border-0 p-0">

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div id="people" className="scroll-mt-24" />
          <CardTitle>👥 People</CardTitle>
          <ul className="space-y-2">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                <span className="grid h-8 w-8 place-items-center rounded-full bg-[#1f4e78] text-sm text-white">{m.name[0]}</span>
                <span className="flex-1 font-medium">{m.name}</span>
                <DialogButton label="Edit" className={saveBtn} title={`Edit ${m.name}`} size="md">
                  <DialogForm action={renameMember.bind(null, m.id)} className="space-y-4">
                    <label className="block">
                      <span className="mb-1 block text-sm font-medium text-slate-600">Name</span>
                      <input name="name" defaultValue={m.name} className={input} autoFocus />
                    </label>
                    <button className={`${addBtn} w-full py-3`}>Save</button>
                  </DialogForm>
                </DialogButton>
                {!usedMem.has(m.id) && (
                  <DeleteButton onDelete={deleteMember.bind(null, m.id)} confirmText={`Remove ${m.name} and their accounts?`} label="✕" />
                )}
              </li>
            ))}
          </ul>
          <form action={addMember} className="mt-3 flex gap-2">
            <input name="name" placeholder="Add a person" className={input} />
            <button className={addBtn}>Add</button>
          </form>
        </Card>
        <Card>
          <CardTitle>Currency</CardTitle>
          <form action={saveCurrency} className="flex gap-2">
            <input name="currency" defaultValue={currency} className={input} />
            <button className={saveBtn}>Save</button>
          </form>
          <p className="mt-3 text-sm text-slate-500">
            Cash wallets, bank accounts and credit cards are on the <Link href="/accounts" className="underline">Accounts</Link> page.
          </p>
        </Card>
      </div>

      <Card>
        <div id="categories" className="scroll-mt-24" />
        <CardTitle>🗂️ Spending categories, items & monthly budgets</CardTitle>
        <p className="mb-3 text-sm text-slate-500">
          Each category (like <b>Utilities</b>) has items (like <b>Electricity</b>, <b>Water</b>). Set a monthly budget per category; it covers all
          its items. Tap a category to edit its items.
        </p>
        <GroupList groups={groups.filter((g) => g.kind === "EXPENSE")} usedCat={usedCat} withBudget />
        <AddGroupForm kind="EXPENSE" />
      </Card>

      <Card>
        <div id="income" className="scroll-mt-24" />
        <CardTitle>💰 Income sources</CardTitle>
        <GroupList groups={groups.filter((g) => g.kind === "INCOME")} usedCat={usedCat} />
        <AddGroupForm kind="INCOME" />
      </Card>

      <div id="excel" className="grid scroll-mt-24 gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>📥 Import from Excel</CardTitle>
          <p className="mb-3 text-sm text-slate-500">
            Upload the <b>Household Budget Tracker.xlsx</b>. Budgets on its Setup tab are copied to matching categories, and rows on its Transactions
            tab are added (rows already here are skipped).
          </p>
          <ImportForm />
        </Card>
        <Card>
          <CardTitle>📤 Download to Excel</CardTitle>
          <p className="mb-3 text-sm text-slate-500">Every entry for the year, with category, item and account, plus monthly totals.</p>
          <div className="flex flex-wrap gap-2">
            {[year - 1, year, year + 1].map((y) => (
              <a key={y} href={`/api/export?year=${y}`} className={y === year ? addBtn : saveBtn}>
                ⬇ {y}
              </a>
            ))}
          </div>
        </Card>
      </div>
      </fieldset>
    </div>
  );
}

function GroupList({ groups, usedCat, withBudget }: { groups: Group[]; usedCat: Set<number | null>; withBudget?: boolean }) {
  return (
    <ul className="space-y-2">
      {groups.map((g) => {
        const used = usedCat.has(g.id) || g.items.some((i) => usedCat.has(i.id));
        return (
          <li key={g.id}>
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2.5">
              <span className="text-xl">{g.icon || "🏷️"}</span>
              <span className="flex-1 font-medium">{g.name}</span>
              {withBudget && g.budget > 0 && <span className="text-sm text-slate-500">{g.budget.toLocaleString("en-LK")}/month</span>}
              <span className="hidden text-xs text-slate-400 sm:inline">{g.items.length} items</span>
              <DialogButton label="Edit" className={saveBtn} title={<>{g.icon} {g.name}</>} subtitle="Name, icon, budget and items" size="md">
                <div className="space-y-5">
                <DialogForm action={updateCategory.bind(null, g.id)} className="flex flex-wrap items-end gap-2">
                  <label className="flex-1">
                    <span className="text-xs text-slate-500">Name</span>
                    <input name="name" defaultValue={g.name} className={input} />
                  </label>
                  <label>
                    <span className="text-xs text-slate-500">Icon</span>
                    <select name="icon" defaultValue={g.icon} className={`${input} w-20`}>
                      {[...new Set([g.icon || "🏷️", ...ICON_CHOICES])].map((i) => (
                        <option key={i}>{i}</option>
                      ))}
                    </select>
                  </label>
                  {withBudget && (
                    <label>
                      <span className="text-xs text-slate-500">Monthly budget</span>
                      <input name="budget" type="number" min="0" step="any" defaultValue={g.budget || ""} placeholder="0" className={`${input} w-32 text-right`} />
                    </label>
                  )}
                  <button className={addBtn}>Save</button>
                </DialogForm>
                <div>
                  <div className="mb-1 text-xs font-semibold text-slate-500">Items</div>
                  <div className="flex flex-wrap gap-1.5">
                    {g.items.map((it) => (
                      <span key={it.id} className="flex items-center rounded-full bg-slate-100 pl-3 text-sm">
                        {it.name}
                        {usedCat.has(it.id) ? (
                          <span className="px-2" />
                        ) : (
                          <DeleteButton onDelete={deleteCategory.bind(null, it.id)} confirmText={`Remove ${it.name}?`} label="✕" />
                        )}
                      </span>
                    ))}
                    {g.items.length === 0 && <span className="text-sm text-slate-400">No items yet</span>}
                  </div>
                  <DialogForm keepOpen action={addItem.bind(null, g.id)} className="mt-2 flex gap-2">
                    <input name="name" placeholder={`New item in ${g.name}`} className={input} />
                    <button className={addBtn}>Add</button>
                  </DialogForm>
                </div>
                {!used && (
                  <div className="text-right">
                    <DeleteButton onDelete={deleteCategory.bind(null, g.id)} confirmText={`Remove ${g.name} and its items?`} label={`Remove ${g.name}`} />
                  </div>
                )}
              </div>
              </DialogButton>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function AddGroupForm({ kind }: { kind: "INCOME" | "EXPENSE" }) {
  return (
    <form action={addGroup} className="mt-4 flex flex-wrap gap-2 rounded-xl border-2 border-dashed border-slate-200 p-3">
      <input type="hidden" name="kind" value={kind} />
      <select name="icon" className={`${input} w-20`} defaultValue="🏷️">
        {ICON_CHOICES.map((i) => (
          <option key={i}>{i}</option>
        ))}
      </select>
      <input name="name" placeholder={kind === "EXPENSE" ? "New category, e.g. Pets" : "New income source"} className={`${input} flex-1`} />
      {kind === "EXPENSE" && <input name="budget" type="number" min="0" placeholder="Budget" className={`${input} w-28`} />}
      <button className={addBtn}>Add category</button>
    </form>
  );
}
