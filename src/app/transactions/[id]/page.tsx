import { notFound } from "next/navigation";
import { updateTransaction } from "@/app/actions";
import TransactionForm from "@/components/TransactionForm";
import { Card } from "@/components/ui";
import { db } from "@/lib/db";
import { accountBalances, getSetup } from "@/lib/data";
import { dayInput, monthKey, type TxType } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tx = await db.transaction.findUnique({ where: { id: Number(id) } });
  if (!tx) notFound();
  const [{ members, groups, currency }, accounts] = await Promise.all([getSetup(), accountBalances(true)]);
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-4 text-2xl font-bold">Edit entry</h1>
      <Card>
        <TransactionForm
          action={updateTransaction.bind(null, tx.id)}
          members={members}
          groups={groups}
          accounts={accounts.filter((a) => !a.archived || a.id === tx.accountId || a.id === tx.toAccountId)}
          currency={currency}
          submitLabel="Save changes"
          cancelHref={`/transactions?m=${monthKey(tx.date)}`}
          doneHref={`/transactions?m=${monthKey(tx.date)}`}
          allowSplit={false}
          initial={{
            type: tx.type as TxType,
            date: dayInput(tx.date),
            amount: String(tx.amount),
            categoryId: tx.categoryId,
            memberId: tx.memberId,
            accountId: tx.accountId,
            toAccountId: tx.toAccountId,
            description: tx.description,
            payee: tx.payee,
            notes: tx.notes,
          }}
        />
      </Card>
    </div>
  );
}
