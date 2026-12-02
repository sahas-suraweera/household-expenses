import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import Nav from "@/components/Nav";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "FamilyMan",
  description: "FamilyMan: household money for Sahas, Manavi and Susil",
};

export const viewport: Viewport = { themeColor: "#1f4e78" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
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
            <Nav variant="top" />
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-4 pb-28 pt-5 md:pb-10">{children}</main>
        <Nav variant="bottom" />
      </body>
    </html>
  );
}
