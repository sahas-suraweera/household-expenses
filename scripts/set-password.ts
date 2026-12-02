// Usage: npm run user:password            (asks who and the password; typing is hidden)
// Creates the login for Sahas, Manavi or Susil, or changes its password.
import { createInterface } from "node:readline";
import { db } from "../src/lib/db";
import { hashPassword } from "../src/lib/auth";
import { canHold } from "../src/lib/defaults";

function ask(question: string, hidden = false): Promise<string> {
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    if (hidden) {
      const rlAny = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
      rlAny._writeToOutput = (s: string) => {
        if (s.includes(question)) rlAny.output.write(s);
        else rlAny.output.write("*");
      };
    }
    rl.question(question, (a) => {
      rl.close();
      if (hidden) process.stdout.write("\n");
      resolve(a);
    });
  });
}

async function main() {
  const people = (await db.member.findMany({ orderBy: { sortOrder: "asc" } })).filter(canHold);
  people.forEach((p, i) => console.log(`  ${i + 1}. ${p.name}`));
  const pick = people[Number(await ask("Who? (number): ")) - 1];
  if (!pick) throw new Error("No such person.");
  const pw = await ask(`New password for ${pick.name} (at least 8 characters): `, true);
  if (pw.length < 8) throw new Error("Password too short.");
  if ((await ask("Type it again: ", true)) !== pw) throw new Error("The two passwords don't match.");
  const passwordHash = await hashPassword(pw);
  await db.user.upsert({ where: { memberId: pick.id }, create: { memberId: pick.id, passwordHash }, update: { passwordHash } });
  console.log(`✓ ${pick.name} can now sign in.`);
}

main()
  .catch((e) => {
    console.error("✗", e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
