import { addTransaction } from "@/app/actions";
import TransactionForm from "@/components/TransactionForm";
import { Card } from "@/components/ui";
import { accountBalances, getSetup } from "@/lib/data";
import { todayInput, type TxType } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AddPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const { type } = await searchParams;
  const [{ members, groups, currency }, accounts] = await Promise.all([getSetup(), accountBalances()]);
  const start: TxType = type === "INCOME" || type === "TRANSFER" ? type : "EXPENSE";
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-bold">Add an entry</h1>
      <Card>
        <TransactionForm
          action={addTransaction}
          members={members}
          groups={groups}
          accounts={accounts}
          currency={currency}
          initial={{
            type: start,
            date: todayInput(),
            amount: "",
            categoryId: null,
            memberId: null,
            accountId: null,
            toAccountId: null,
            description: "",
            notes: "",
          }}
        />
      </Card>
    </div>
  );
}
