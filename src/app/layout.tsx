import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import Nav from "@/components/Nav";
import { currentUser } from "@/lib/auth";
import { logout } from "./login/actions";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FamilyMan",
  description: "FamilyMan: household money for Sahas, Manavi and Susil",
};

export const viewport: Viewport = { themeColor: "#1f4e78" };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const user = await currentUser();
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} font-sans antialiased`}>
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
            <Link href="/" className="flex items-center gap-2 text-lg font-bold text-[#1f4e78]">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-[#1f4e78] to-sky-600 text-white shadow">👨‍👩‍👧</span>
              <span>
                Family<span className="text-sky-600">Man</span>
              </span>
            </Link>
            {user && (
              <div className="flex items-center gap-1">
                <Nav variant="top" />
                <form action={logout} className="ml-1">
                  <button
                    title={`Signed in as ${user.member.name}. Sign out`}
                    className="flex items-center gap-1 rounded-full border border-slate-200 py-1 pr-3 pl-1 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-[#1f4e78] text-white">{user.member.name[0]}</span>
                    Sign out
                  </button>
                </form>
              </div>
            )}
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 md:pb-10">{children}</main>
        {user && <Nav variant="bottom" />}
      </body>
    </html>
  );
}
