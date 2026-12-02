import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import LoginForm from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await currentUser()) redirect("/");
  const people = await db.member.findMany({ where: { user: { isNot: null } }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true } });
  return (
    <div className="mx-auto mt-6 max-w-sm">
      <div className="mb-6 text-center">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-[#1f4e78] to-sky-600 text-3xl shadow-lg">👨‍👩‍👧</div>
        <h1 className="mt-3 text-2xl font-bold">
          Family<span className="text-sky-600">Man</span>
        </h1>
        <p className="text-sm text-slate-500">Sign in to see the family’s money</p>
      </div>
      <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        {people.length ? (
          <LoginForm people={people} />
        ) : (
          <p className="text-sm text-slate-600">
            No logins yet. On the computer, run <code className="rounded bg-slate-100 px-1">npm run user:password</code> to set a password.
          </p>
        )}
      </div>
    </div>
  );
}
