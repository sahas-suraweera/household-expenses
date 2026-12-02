import Link from "next/link";
import { notFound } from "next/navigation";
import { removeAccount, updateAccount } from "@/app/actions";
import AccountCard from "@/components/AccountCard";
import AccountForm from "@/components/AccountForm";
import DeleteButton from "@/components/DeleteButton";
import TxList from "@/components/TxList";
import { Card, CardTitle } from "@/components/ui";
import { accountBalances, getSetup, txWhere } from "@/lib/data";
import { dayInput, maskNumber } from "@/lib/format";
import { canHold } from "@/lib/defaults";

export const dynamic = "force-dynamic";

export default async function AccountPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [{ members, currency }, accounts] = await Promise.all([getSetup(), accountBalances(true)]);
  const a = accounts.find((x) => x.id === id);
  if (!a) notFound();
  const txs = await txWhere({ OR: [{ accountId: id }, { toAccountId: id }] });
  const owner = members.find((m) => m.id === a.ownerId);

  return (
    <div className="space-y-5">
      <Link href={["CREDIT", "LOAN", "LENT"].includes(a.type) ? "/loans" : "/accounts"} className="text-sm text-[#1f4e78]">
        ‹ {["CREDIT", "LOAN", "LENT"].includes(a.type) ? "All loans" : "All accounts"}
      </Link>
      <h1 className="text-2xl font-bold">
        {a.name}{" "}
        <span className="text-base font-normal text-slate-500">
          · {owner?.name}
          {a.bankName && ` · ${a.bankName}`}
          {a.counterparty && ` · owed by ${a.counterparty}`}
          {a.number && ` · ${maskNumber(a.number)}`}
        </span>
      </h1>
      <div className="max-w-md">
        <AccountCard a={a} currency={currency} />
      </div>
      {(a.type === "CREDIT" || a.type === "LOAN") && a.owed > 0 && (
        <Link href={`/add?type=TRANSFER&mode=PAY&to=${a.id}`} className="inline-block rounded-full bg-rose-600 px-5 py-2.5 text-sm font-semibold text-white shadow">
          Pay this {a.type === "CREDIT" ? "card" : "loan"}
        </Link>
      )}
      {a.type === "LENT" && a.balance > 0 && (
        <Link href={`/add?type=TRANSFER&mode=RECEIVE&from=${a.id}`} className="inline-block rounded-full bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white shadow">
          Record a repayment
        </Link>
      )}
      <Card>
        <CardTitle>History</CardTitle>
        <TxList txs={txs} currency={currency} highlightAccount={id} />
      </Card>
      <Card>
        <CardTitle
          action={
            <DeleteButton
              onDelete={removeAccount.bind(null, id)}
              label="Remove account"
              confirmText={txs.length ? "This account has history, so it will be hidden (history is kept). Continue?" : "Delete this account?"}
            />
          }
        >
          Edit account
        </CardTitle>
        <AccountForm
          action={updateAccount.bind(null, id)}
          members={members.filter(canHold)}
          currency={currency}
          submitLabel="Save changes"
          initial={{
            name: a.name,
            type: a.type,
            ownerId: a.ownerId,
            bankName: a.bankName,
            number: a.number,
            balance: a.balance,
            creditLimit: a.creditLimit,
            available: a.available,
            interestRate: a.interestRate,
            startDate: a.startDate ? dayInput(a.startDate) : "",
            maturityDate: a.maturityDate ? dayInput(a.maturityDate) : "",
            principal: a.principal,
            outstanding: a.type === "LOAN" ? a.owed : Math.max(0, a.balance),
            installment: a.installment,
            counterparty: a.counterparty,
          }}
        />
      </Card>
    </div>
  );
}
