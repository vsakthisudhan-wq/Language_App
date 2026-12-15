import { requireParent } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { answersCsv, exportFamilyData } from "@/lib/family-data";

/**
 * Parent-only download of the family's data: ?format=json (everything) or
 * ?format=csv (every answer, for a spreadsheet). Never cached.
 */
export async function GET(request: Request): Promise<Response> {
  const session = await requireParent();
  const format = new URL(request.url).searchParams.get("format");
  const db = getDb();
  const day = new Date().toISOString().slice(0, 10);
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

  if (format === "csv") {
    // A byte-order mark so Excel reads the accents (é, ç) correctly.
    return new Response("﻿" + (await answersCsv(db, session.childId)), {
      headers: {
        ...headers,
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="allons-y-answers-${day}.csv"`,
      },
    });
  }
  if (format === "json") {
    return new Response(JSON.stringify(await exportFamilyData(db, session.parentId), null, 2), {
      headers: {
        ...headers,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="allons-y-data-${day}.json"`,
      },
    });
  }
  return new Response("Unknown format", { status: 400, headers });
}
