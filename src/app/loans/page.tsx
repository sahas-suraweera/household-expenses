import { addAccount } from "@/app/actions";
import AccountCard from "@/components/AccountCard";
import { getMe } from "@/lib/auth";
import AccountForm from "@/components/AccountForm";
import { Card, CardTitle, Empty } from "@/components/ui";
import { db } from "@/lib/db";
import { accountBalances, getSetup, totals } from "@/lib/data";
import { canHold } from "@/lib/defaults";
import { money } from "@/lib/format";
import { AddEntryButton } from "@/components/EntryDialog";
import { DialogButton } from "@/components/Dialog";

export const dynamic = "force-dynamic";

export default async function LoansPage() {
  const [{ members, currency }, all, owners] = await Promise.all([
    getSetup(),
    accountBalances(),
    db.member.findMany(),
  ]);
  const me = await getMe();
  const canOwn = members.filter((m) => canHold(m) && (me.admin || m.id === me.memberId));
  const withOwner = all.map((a) => ({ ...a, owner: owners.find((m) => m.id === a.ownerId) ?? null }));
  const t = totals(all);
  const cards = withOwner.filter((a) => a.type === "CREDIT");
  const taken = withOwner.filter((a) => a.type === "LOAN");
  const given = withOwner.filter((a) => a.type === "LENT");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">Credit cards, loans we took and loans we gave</p>
          <h1 className="text-2xl font-bold">Loans</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <DialogButton
            label="＋ Add card or loan"
            className="rounded-full bg-[#1f4e78] px-4 py-2 text-sm font-semibold text-white shadow"
            title="Add a credit card or loan"
            subtitle="Credit card, a loan we took, or a loan we gave"
          >
            <AccountForm action={addAccount} members={canOwn} owner={me.admin ? undefined : canOwn[0]} currency={currency} kinds={["CREDIT", "LOAN", "LENT"]} submitLabel="Add" />
          </DialogButton>
          <AddEntryButton preset={{ type: "TRANSFER", mode: "PAY" }} className="rounded-full bg-rose-600 px-4 py-2 text-sm font-semibold text-white shadow">
            Pay a loan or card
          </AddEntryButton>
          <AddEntryButton preset={{ type: "TRANSFER", mode: "RECEIVE" }} className="rounded-full bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow">
            Repayment received
          </AddEntryButton>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Total label="Usable on cards" value={money(t.cardRoom, currency)} cls="text-emerald-700" />
        <Total label="Credit cards owed" value={money(t.cards, currency)} cls="text-amber-700" />
        <Total label="Loans we owe" value={money(t.loans, currency)} cls="text-rose-700" />
        <Total label="We owe in total" value={money(t.owed, currency)} cls="text-rose-800" />
        <Total label="Owed to us" value={money(t.lent, currency)} cls="text-teal-700" />
      </div>

      <Section title="💳 Credit cards" items={cards} currency={currency} empty="No credit cards yet." />
      <Section title="🏦 Loans we took" items={taken} currency={currency} empty="No loans. Add a bank loan, leasing or a loan from family here." />
      <Section title="🤝 Loans we gave" items={given} currency={currency} empty="Nobody owes us money right now." />

    </div>
  );
}

function Section({ title, items, currency, empty }: { title: string; items: Parameters<typeof AccountCard>[0]["a"][]; currency: string; empty: string }) {
  return (
    <Card>
      <CardTitle>{title}</CardTitle>
      {items.length ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((a) => (
            <AccountCard key={a.id} a={a} currency={currency} showOwner />
          ))}
        </div>
      ) : (
        <Empty>{empty}</Empty>
      )}
    </Card>
  );
}

function Total({ label, value, cls }: { label: string; value: string; cls: string }) {
  return (
    <Card>
      <div className={`text-sm font-medium ${cls}`}>{label}</div>
      <div className="mt-1 text-xl font-bold sm:text-2xl">{value}</div>
    </Card>
  );
}
