import Link from "next/link";
import { addAccount } from "@/app/actions";
import AccountCard from "@/components/AccountCard";
import AccountForm from "@/components/AccountForm";
import { Card, CardTitle } from "@/components/ui";
import { accountBalances, getSetup, totals } from "@/lib/data";
import { money } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const [{ members, currency }, accounts] = await Promise.all([getSetup(), accountBalances()]);
  const t = totals(accounts);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Cash, bank accounts and credit cards</p>
          <h1 className="text-2xl font-bold">Accounts</h1>
        </div>
        <Link href="/add?type=TRANSFER" className="rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-800">
          ⇄ Move money / pay card
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-emerald-100 bg-gradient-to-br from-emerald-50 to-white">
          <div className="text-sm font-medium text-emerald-700">Cash & bank</div>
          <div className="mt-1 text-2xl font-bold">{money(t.have, currency)}</div>
        </Card>
        <Card className="border-rose-100 bg-gradient-to-br from-rose-50 to-white">
          <div className="text-sm font-medium text-rose-700">Credit card loans</div>
          <div className="mt-1 text-2xl font-bold text-rose-800">{money(t.owed, currency)}</div>
        </Card>
        <Card className="border-sky-100 bg-gradient-to-br from-sky-50 to-white">
          <div className="text-sm font-medium text-sky-700">Net (have − owe)</div>
          <div className={`mt-1 text-2xl font-bold ${t.net < 0 ? "text-rose-700" : ""}`}>{money(t.net, currency)}</div>
        </Card>
      </div>

      {members.map((m) => {
        const mine = accounts.filter((a) => a.ownerId === m.id);
        const mt = totals(mine);
        return (
          <Card key={m.id}>
            <CardTitle
              action={
                <span className="text-right text-xs text-slate-500">
                  Has <b className="text-slate-800">{money(mt.have, currency)}</b>
                  {mt.owed > 0 && (
                    <>
                      {" "}· owes <b className="text-rose-700">{money(mt.owed, currency)}</b>
                    </>
                  )}
                </span>
              }
            >
              <span className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#1f4e78] text-white">{m.name[0]}</span>
                {m.name}
              </span>
            </CardTitle>
            {mine.length ? (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {mine.map((a) => (
                  <AccountCard key={a.id} a={a} currency={currency} />
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No accounts yet.</p>
            )}
          </Card>
        );
      })}

      <Card>
        <CardTitle>➕ Add a bank account or credit card</CardTitle>
        <AccountForm action={addAccount} members={members} currency={currency} />
      </Card>
    </div>
  );
}
