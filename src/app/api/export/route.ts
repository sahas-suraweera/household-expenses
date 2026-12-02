import { currentUser } from "@/lib/auth";
import { exportWorkbook } from "@/lib/excel";

export async function GET(req: Request) {
  if (!(await currentUser())) return new Response("Please sign in.", { status: 401 });
  const year = Number(new URL(req.url).searchParams.get("year")) || new Date().getFullYear();
  const buf = await exportWorkbook(year);
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="FamilyMan ${year}.xlsx"`,
    },
  });
}
