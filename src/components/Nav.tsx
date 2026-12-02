"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AddEntryButton } from "./EntryDialog";

const LINKS = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/accounts", label: "Accounts", icon: "👛" },
  { href: "/add", label: "Add", icon: "➕", primary: true },
  { href: "/loans", label: "Loans", icon: "💳" },
  { href: "/transactions", label: "History", icon: "📋" },
];

export default function Nav({ variant }: { variant: "top" | "bottom" }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  if (variant === "top")
    return (
      <nav className="flex items-center gap-1">
        <div className="hidden items-center gap-1 md:flex">
          {LINKS.filter((l) => !l.primary).map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-full px-3 py-2 text-sm font-medium ${active(l.href) ? "bg-slate-100 text-[#1f4e78]" : "text-slate-600 hover:bg-slate-50"}`}
            >
              {l.label}
            </Link>
          ))}
          <AddEntryButton className="ml-2 rounded-full bg-[#1f4e78] px-4 py-2 text-sm font-semibold text-white shadow hover:bg-[#173b5c]">
            + Add entry
          </AddEntryButton>
        </div>
        <Link
          href="/year"
          aria-label="Reports"
          className={`grid h-10 w-10 place-items-center rounded-full text-lg md:hidden ${active("/year") ? "bg-slate-100" : "hover:bg-slate-50"}`}
        >
          📊
        </Link>
        <Link
          href="/year"
          className={`hidden rounded-full px-3 py-2 text-sm font-medium md:block ${active("/year") ? "bg-slate-100 text-[#1f4e78]" : "text-slate-600 hover:bg-slate-50"}`}
        >
          Reports
        </Link>
        <Link
          href="/settings"
          aria-label="Settings"
          className={`ml-1 grid h-10 w-10 place-items-center rounded-full text-lg ${active("/settings") ? "bg-slate-100" : "hover:bg-slate-50"}`}
        >
          ⚙️
        </Link>
      </nav>
    );

  return (
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5">
        {LINKS.map((l) =>
          l.primary ? (
            <AddEntryButton key={l.href} className="flex flex-col items-center py-1" ariaLabel="Add entry">
              <span className="-mt-6 grid h-14 w-14 place-items-center rounded-full bg-[#1f4e78] text-3xl text-white shadow-lg ring-4 ring-white">+</span>
              <span className="text-[11px] font-semibold text-[#1f4e78]">Add</span>
            </AddEntryButton>
          ) : (
            <Link
              key={l.href}
              href={l.href}
              className={`flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${active(l.href) ? "text-[#1f4e78]" : "text-slate-500"}`}
            >
              <span className={`text-lg leading-none ${active(l.href) ? "" : "opacity-70"}`}>{l.icon}</span>
              {l.label}
            </Link>
          ),
        )}
      </div>
    </nav>
  );
}
