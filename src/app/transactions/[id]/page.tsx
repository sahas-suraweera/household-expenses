import { notFound } from "next/navigation";
import { updateTransaction } from "@/app/actions";
import TransactionForm from "@/components/TransactionForm";
import { Card } from "@/components/ui";
import { db } from "@/lib/db";
import { getSetup } from "@/lib/data";
import { dayInput, monthKey, type TxType } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function EditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tx = await db.transaction.findUnique({ where: { id: Number(id) } });
  if (!tx) notFound();
  const { members, categories, paymentMethods, currency } = await getSetup();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-bold">Edit entry</h1>
      <Card>
        <TransactionForm
          action={updateTransaction.bind(null, tx.id)}
          members={members}
          categories={categories}
          paymentMethods={paymentMethods}
          currency={currency}
          submitLabel="Update"
          cancelHref={`/transactions?m=${monthKey(tx.date)}`}
          initial={{
            type: tx.type as TxType,
            date: dayInput(tx.date),
            amount: String(tx.amount),
            categoryId: tx.categoryId,
            memberId: tx.memberId,
            toMemberId: tx.toMemberId,
            paymentMethodId: tx.paymentMethodId,
            description: tx.description,
            notes: tx.notes,
          }}
        />
      </Card>
    </div>
  );
}
