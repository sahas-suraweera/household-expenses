"use client";

import { useActionState } from "react";
import { importExcel } from "@/app/actions";

export default function ImportForm() {
  const [res, action, pending] = useActionState(importExcel, undefined);
  return (
    <form action={action} className="space-y-3">
      <input
        type="file"
        name="file"
        accept=".xlsx"
        className="block w-full text-sm file:mr-3 file:rounded-full file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:font-medium"
      />
      <button disabled={pending} className="rounded-full bg-[#1f4e78] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60">
        {pending ? "Importing…" : "Import"}
      </button>
      {res && "error" in res && <p className="text-sm text-rose-700">{res.error}</p>}
      {res && "added" in res && (
        <div className="rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">
          ✓ Imported {res.added} entries{res.skipped ? `, skipped ${res.skipped} already here` : ""}. Names, categories and budgets were updated.
          {res.problems.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-amber-800">
              {res.problems.slice(0, 10).map((p) => <li key={p}>{p}</li>)}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
