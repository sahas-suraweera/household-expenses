import { addTransaction } from "@/app/actions";
import TransactionForm, { type TransferMode } from "@/components/TransactionForm";
import { Card } from "@/components/ui";
import { getMe } from "@/lib/auth";
import { accountBalances, getSetup, payeeList } from "@/lib/data";
import { todayInput, type TxType } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AddPage({ searchParams }: { searchParams: Promise<{ type?: string; mode?: string; to?: string; from?: string }> }) {
  const { type, mode, to, from } = await searchParams;
  const [{ members, groups, currency }, accounts] = await Promise.all([getSetup(), accountBalances()]);
  const start: TxType = type === "INCOME" || type === "TRANSFER" ? type : "EXPENSE";
  const startMode: TransferMode = mode === "PAY" || mode === "GIVE" || mode === "RECEIVE" ? mode : "MOVE";
  return (
    <div className="mx-auto max-w-5xl">
      <h1 className="mb-4 text-2xl font-bold">Add an entry</h1>
      <Card>
        <TransactionForm
          action={addTransaction}
          members={members}
          groups={groups}
          accounts={accounts}
          currency={currency}
          payees={await payeeList()}
          me={await getMe()}
          initial={{
            type: start,
            mode: startMode,
            date: todayInput(),
            amount: "",
            categoryId: null,
            memberId: null,
            accountId: Number(from) || null,
            toAccountId: Number(to) || null,
            description: "",
            payee: "",
            notes: "",
          }}
        />
      </Card>
    </div>
  );
}
