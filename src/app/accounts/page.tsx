import Link from "next/link";
import { addAccount } from "@/app/actions";
import AccountCard from "@/components/AccountCard";
import { getMe } from "@/lib/auth";
import { mayUse } from "@/lib/perm";
import AccountForm from "@/components/AccountForm";
import { Card } from "@/components/ui";
import { MONEY_TYPES, accountBalances, getSetup, totals } from "@/lib/data";
import { canHold } from "@/lib/defaults";
import { money } from "@/lib/format";
import { AddEntryButton } from "@/components/EntryDialog";
import { DialogButton } from "@/components/Dialog";

export const dynamic = "force-dynamic";

export default async function AccountsPage() {
  const [{ members, currency }, accounts] = await Promise.all([getSetup(), accountBalances()]);
  const t = totals(accounts);
  const holders = members.filter(canHold);
  const me = await getMe();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Cash, bank accounts and fixed deposits</p>
          <h1 className="text-2xl font-bold">Accounts</h1>
        </div>
        <AddEntryButton preset={{ type: "TRANSFER" }} className="rounded-full border border-sky-200 bg-sky-50 px-4 py-2 text-sm font-semibold text-sky-800">
          ⇄ Move money / pay card
        </AddEntryButton>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Total label="Usable amount" value={money(t.usable, currency)} cls="border-emerald-200 from-emerald-100 text-emerald-800" />
        <Total label="Cash & bank" value={money(t.have, currency)} cls="border-emerald-100 from-emerald-50 text-emerald-700" />
        <Total label="Fixed deposits" value={money(t.fd, currency)} cls="border-violet-100 from-violet-50 text-violet-700" />
        <Link href="/loans" className="contents"><Total label="Loans & cards owed ›" value={money(t.owed, currency)} cls="border-rose-100 from-rose-50 text-rose-700" /></Link>
        <Total label="Net worth" value={money(t.net, currency)} cls="border-sky-100 from-sky-50 text-sky-700" />
      </div>

      <Link href="/loans" className="flex items-center justify-between rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-sm">
        <span>
          💳 Credit cards, loans we took and loans we gave are on the <b>Loans</b> page
        </span>
        <span className="font-semibold text-rose-700">Open ›</span>
      </Link>

      {holders.map((m) => {
        const all = accounts.filter((a) => a.ownerId === m.id);
        const mine = all.filter((a) => MONEY_TYPES.includes(a.type) || a.type === "FD");
        const debts = all.filter((a) => !mine.includes(a));
        const mt = totals(all);
        return (
          <Card key={m.id}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-[#1f4e78] text-white">{m.name[0]}</span>
                {m.name}
              </h2>
              <div className="flex flex-wrap gap-x-3 text-xs text-slate-500">
                <span>
                  Usable <b className="text-emerald-700">{money(mt.usable, currency)}</b>
                </span>
                <span>
                  Cash & bank <b className="text-slate-800">{money(mt.have, currency)}</b>
                </span>
                {mt.fd > 0 && (
                  <span>
                    FDs <b className="text-violet-700">{money(mt.fd, currency)}</b>
                  </span>
                )}
                {mt.owed > 0 && (
                  <span>
                    Owes <b className="text-rose-700">{money(mt.owed, currency)}</b>
                  </span>
                )}
                {mt.lent > 0 && (
                  <span>
                    Owed to {m.name} <b className="text-teal-700">{money(mt.lent, currency)}</b>
                  </span>
                )}
              </div>
            </div>
            {mine.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {mine.map((a) => (
                  <AccountCard key={a.id} a={a} currency={currency} />
                ))}
              </div>
            )}
            {debts.length > 0 && (
              <Link href="/loans" className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600 hover:bg-slate-100">
                <span className="font-semibold">Cards & loans:</span>
                {debts.map((d) => (
                  <span key={d.id} className="rounded-full bg-white px-2 py-0.5">
                    {d.type === "CREDIT" ? "💳" : d.type === "LOAN" ? "🏦" : "🤝"} {d.name}{" "}
                    <b className={d.type === "LENT" ? "text-teal-700" : "text-rose-700"}>{money(d.type === "LENT" ? d.balance : d.owed, currency)}</b>
                  </span>
                ))}
                <span className="ml-auto text-[#1f4e78]">Loans ›</span>
              </Link>
            )}
            {mayUse(me, m.id) && (
            <DialogButton
              label={<>＋ Add bank account, fixed deposit or cash for {m.name}</>}
              className="mt-3 w-full rounded-2xl border-2 border-dashed border-slate-200 px-4 py-3 text-left text-sm font-semibold text-[#1f4e78] hover:bg-slate-50"
              title={`New account for ${m.name}`}
              subtitle="Bank account, fixed deposit or cash wallet"
            >
              <AccountForm action={addAccount} members={holders.filter((x) => mayUse(me, x.id))} owner={m} currency={currency} kinds={["BANK", "FD", "CASH"]} submitLabel={`Add to ${m.name}`} />
            </DialogButton>
            )}
          </Card>
        );
      })}
    </div>
  );
}

function Total({ label, value, cls }: { label: string; value: string; cls: string }) {
  const [border, from, text] = cls.split(" ");
  return (
    <Card className={`${border} bg-gradient-to-br ${from} to-white`}>
      <div className={`text-sm font-medium ${text}`}>{label}</div>
      <div className="mt-1 text-xl font-bold text-slate-900 sm:text-2xl">{value}</div>
    </Card>
  );
}
