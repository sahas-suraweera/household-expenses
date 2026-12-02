import { exportWorkbook } from "@/lib/excel";

export async function GET(req: Request) {
  const year = Number(new URL(req.url).searchParams.get("year")) || new Date().getFullYear();
  const buf = await exportWorkbook(year);
  return new Response(buf as ArrayBuffer, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Family Budget ${year}.xlsx"`,
    },
  });
}
