import { addTransaction } from "@/app/actions";
import TransactionForm from "@/components/TransactionForm";
import { Card } from "@/components/ui";
import { getSetup } from "@/lib/data";
import { todayInput } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AddPage() {
  const { members, categories, paymentMethods, currency } = await getSetup();
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-bold">Add an entry</h1>
      <Card>
        <TransactionForm
          action={addTransaction}
          members={members}
          categories={categories}
          paymentMethods={paymentMethods}
          currency={currency}
          initial={{
            type: "EXPENSE",
            date: todayInput(),
            amount: "",
            categoryId: null,
            memberId: null,
            toMemberId: null,
            paymentMethodId: null,
            description: "",
            notes: "",
          }}
        />
      </Card>
    </div>
  );
}
