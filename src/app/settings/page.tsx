import {
  addCategory, addMember, addPaymentMethod, deleteCategory, deleteMember, deletePaymentMethod,
  renameMember, saveCurrency, updateCategory,
} from "@/app/actions";
import DeleteButton from "@/components/DeleteButton";
import ImportForm from "@/components/ImportForm";
import { Card, CardTitle } from "@/components/ui";
import { db } from "@/lib/db";
import { getSetup } from "@/lib/data";
import { catIcon } from "@/lib/icons";

export const dynamic = "force-dynamic";

const input = "w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-[#1f4e78]";
const saveBtn = "rounded-lg bg-slate-100 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-200";
const addBtn = "rounded-lg bg-[#1f4e78] px-4 py-2 text-sm font-semibold text-white";

export default async function SettingsPage() {
  const { members, categories, paymentMethods, currency } = await getSetup();
  const used = await db.transaction.groupBy({ by: ["categoryId"], _count: true });
  const usedCat = new Set(used.map((u) => u.categoryId));
  const usedMem = new Set(
    (await db.transaction.findMany({ select: { memberId: true, toMemberId: true }, distinct: ["memberId", "toMemberId"] })).flatMap((t) => [t.memberId, t.toMemberId]),
  );
  const year = new Date().getFullYear();

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Settings</h1>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>Family members</CardTitle>
          <ul className="space-y-2">
            {members.map((m) => (
              <li key={m.id} className="flex items-center gap-2">
                <form action={renameMember.bind(null, m.id)} className="flex flex-1 gap-2">
                  <input name="name" defaultValue={m.name} className={input} />
                  <button className={saveBtn}>Save</button>
                </form>
                {!usedMem.has(m.id) && <DeleteButton onDelete={deleteMember.bind(null, m.id)} confirmText={`Remove ${m.name}?`} label="✕" />}
              </li>
            ))}
          </ul>
          <form action={addMember} className="mt-3 flex gap-2">
            <input name="name" placeholder="Add a person" className={input} />
            <button className={addBtn}>Add</button>
          </form>
        </Card>

        <div className="space-y-5">
          <Card>
            <CardTitle>Currency</CardTitle>
            <form action={saveCurrency} className="flex gap-2">
              <input name="currency" defaultValue={currency} className={input} />
              <button className={saveBtn}>Save</button>
            </form>
          </Card>
          <Card>
            <CardTitle>Payment methods</CardTitle>
            <div className="flex flex-wrap gap-2">
              {paymentMethods.map((p) => (
                <span key={p.id} className="flex items-center rounded-full bg-slate-100 pl-3 text-sm">
                  {p.name}
                  <DeleteButton onDelete={deletePaymentMethod.bind(null, p.id)} confirmText={`Remove ${p.name}?`} label="✕" />
                </span>
              ))}
            </div>
            <form action={addPaymentMethod} className="mt-3 flex gap-2">
              <input name="name" placeholder="e.g. Frimi, Genie" className={input} />
              <button className={addBtn}>Add</button>
            </form>
          </Card>
        </div>
      </div>

      <Card>
        <div id="categories" className="scroll-mt-24" />
        <CardTitle>Spending categories & monthly budgets</CardTitle>
        <p className="mb-3 text-sm text-slate-500">Type how much you plan to spend each month. Leave 0 for no budget.</p>
        <ul className="grid gap-2 md:grid-cols-2">
          {categories.filter((c) => c.kind === "EXPENSE").map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <span className="w-6 text-center">{catIcon(c.name)}</span>
              <form action={updateCategory.bind(null, c.id)} className="flex flex-1 gap-2">
                <input name="name" defaultValue={c.name} className={input} />
                <input name="budget" type="number" min="0" step="100" defaultValue={c.budget || ""} placeholder="0" className={`${input} w-32 text-right`} />
                <button className={saveBtn}>Save</button>
              </form>
              {!usedCat.has(c.id) && <DeleteButton onDelete={deleteCategory.bind(null, c.id)} confirmText={`Remove ${c.name}?`} label="✕" />}
            </li>
          ))}
        </ul>
        <form action={addCategory} className="mt-4 flex flex-wrap gap-2">
          <input type="hidden" name="kind" value="EXPENSE" />
          <input name="name" placeholder="New spending category" className={`${input} flex-1`} />
          <input name="budget" type="number" min="0" placeholder="Budget" className={`${input} w-32`} />
          <button className={addBtn}>Add</button>
        </form>
      </Card>

      <Card>
        <CardTitle>Income categories</CardTitle>
        <ul className="grid gap-2 md:grid-cols-2">
          {categories.filter((c) => c.kind === "INCOME").map((c) => (
            <li key={c.id} className="flex items-center gap-2">
              <span className="w-6 text-center">{catIcon(c.name)}</span>
              <form action={updateCategory.bind(null, c.id)} className="flex flex-1 gap-2">
                <input name="name" defaultValue={c.name} className={input} />
                <button className={saveBtn}>Save</button>
              </form>
              {!usedCat.has(c.id) && <DeleteButton onDelete={deleteCategory.bind(null, c.id)} confirmText={`Remove ${c.name}?`} label="✕" />}
            </li>
          ))}
        </ul>
        <form action={addCategory} className="mt-4 flex gap-2">
          <input type="hidden" name="kind" value="INCOME" />
          <input name="name" placeholder="New income category" className={input} />
          <button className={addBtn}>Add</button>
        </form>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardTitle>Import from Excel</CardTitle>
          <p className="mb-3 text-sm text-slate-500">
            Upload the <b>Household Budget Tracker.xlsx</b>. Names, categories and budgets from its Setup tab are updated, and rows on its
            Transactions tab are added (rows already here are skipped).
          </p>
          <ImportForm />
        </Card>
        <Card>
          <CardTitle>Download to Excel</CardTitle>
          <p className="mb-3 text-sm text-slate-500">Every entry for the year plus monthly totals, ready to open in Excel or Google Sheets.</p>
          <div className="flex flex-wrap gap-2">
            {[year - 1, year, year + 1].map((y) => (
              <a key={y} href={`/api/export?year=${y}`} className={y === year ? addBtn : saveBtn}>
                ⬇ {y}
              </a>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
