// Usage: npm run user:password            (asks who and the password; typing is hidden)
// Creates the login for Sahas, Manavi or Susil, or changes its password,
// or sets the admin password (A), which unlocks changing everyone's accounts and entries.
import { createInterface } from "node:readline";
import { db } from "../src/lib/db";
import { hashPassword, setAdminPassword } from "../src/lib/auth";
import { canHold } from "../src/lib/defaults";

function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (a) => {
      rl.close();
      resolve(a);
    });
  });
}

// Reads a password key by key in raw mode and prints only "*", so no character
// of it ever reaches the screen (readline's line redraws used to leak it).
function askHidden(question: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    if (!input.isTTY) return reject(new Error("Run this in a terminal so the password can be hidden."));
    process.stdout.write(question);
    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");
    let pw = "";
    const done = (err?: Error) => {
      input.setRawMode(false);
      input.pause();
      input.off("data", onData);
      process.stdout.write("\n");
      if (err) reject(err);
      else resolve(pw);
    };
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") return done();
        if (ch === "\u0003") return done(new Error("Cancelled."));
        if (ch === "\u007f" || ch === "\b") {
          if (pw.length) {
            pw = pw.slice(0, -1);
            process.stdout.write("\b \b");
          }
        } else if (ch >= " ") {
          pw += ch;
          process.stdout.write("*");
        }
      }
    };
    input.on("data", onData);
  });
}

async function main() {
  const people = (await db.member.findMany({ orderBy: { sortOrder: "asc" } })).filter(canHold);
  people.forEach((p, i) => console.log(`  ${i + 1}. ${p.name}`));
  console.log("  A. Admin password (unlocks changing anyone's accounts and entries)");
  const answer = (await ask("Who? (number, or A for admin): ")).trim();
  const admin = answer.toUpperCase() === "A";
  const pick = admin ? null : people[Number(answer) - 1];
  if (!admin && !pick) throw new Error("No such person.");
  const label = admin ? "the admin password" : `${pick!.name}'s password`;
  const pw = await askHidden(`New ${label} (at least 8 characters): `);
  if (pw.length < 8) throw new Error("Password too short.");
  if ((await askHidden("Type it again: ")) !== pw) throw new Error("The two passwords don't match.");
  if (admin) {
    await setAdminPassword(pw);
    console.log("✓ Admin password set. Use it with the 🔒 Admin button in the app.");
    return;
  }
  const passwordHash = await hashPassword(pw);
  await db.user.upsert({ where: { memberId: pick!.id }, create: { memberId: pick!.id, passwordHash }, update: { passwordHash } });
  console.log(`✓ ${pick!.name} can now sign in.`);
}

main()
  .catch((e) => {
    console.error("✗", e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
