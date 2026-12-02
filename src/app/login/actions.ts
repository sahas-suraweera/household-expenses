"use server";

import { redirect } from "next/navigation";
import { checkPassword, endSession, startSession } from "@/lib/auth";
import { db } from "@/lib/db";

export async function login(_: { error?: string } | undefined, fd: FormData) {
  const memberId = Number(fd.get("memberId"));
  const password = String(fd.get("password") ?? "");
  const user = memberId ? await db.user.findUnique({ where: { memberId } }) : null;
  // Same message and similar time whether the person or the password is wrong.
  const ok = await checkPassword(password, user?.passwordHash ?? "scrypt:AAAAAAAAAAAAAAAAAAAAAA==:AAAA");
  if (!user || !ok) {
    await new Promise((r) => setTimeout(r, 600));
    return { error: "That password isn’t right. Try again." };
  }
  await startSession(user.id);
  redirect("/");
}

export async function logout() {
  await endSession();
  redirect("/login");
}
