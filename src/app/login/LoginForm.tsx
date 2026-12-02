"use client";

import { useActionState, useState } from "react";
import { login } from "./actions";

export default function LoginForm({ people }: { people: { id: number; name: string }[] }) {
  const [memberId, setMemberId] = useState<number | null>(people.length === 1 ? people[0].id : null);
  const [state, action, pending] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-5">
      <input type="hidden" name="memberId" value={memberId ?? ""} />
      <div>
        <div className="mb-2 text-sm font-medium text-slate-600">Who are you?</div>
        <div className="grid grid-cols-3 gap-2">
          {people.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => setMemberId(p.id)}
              className={`rounded-2xl border-2 py-4 font-semibold transition ${
                memberId === p.id ? "border-[#1f4e78] bg-[#1f4e78] text-white shadow" : "border-slate-200 bg-white text-slate-700"
              }`}
            >
              <span className="mx-auto mb-1 grid h-9 w-9 place-items-center rounded-full bg-white/20 text-lg">{p.name[0]}</span>
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-600">Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-3 text-lg outline-none focus:border-[#1f4e78]"
        />
      </label>
      {state?.error && <p className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700">⚠ {state.error}</p>}
      <button
        disabled={pending || !memberId}
        className="w-full rounded-2xl bg-[#1f4e78] py-4 text-lg font-bold text-white shadow-lg disabled:opacity-50"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
