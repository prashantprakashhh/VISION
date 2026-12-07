import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { EXAM_CATALOG } from "@/lib/exam-catalog";
import { CORE_SCHEME_ID } from "@/lib/curriculum/graph";
import { buildExportDataset } from "@/lib/graph-export";
import { toJsonLd, toTurtle } from "@/lib/rdf";

/** GET /api/graph/export?exam=CBSE_G10&format=ttl|jsonld&provenance=0|1 — SKOS + PROV export of one concept scheme. */
export async function GET(req: NextRequest) {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const params = req.nextUrl.searchParams;
  const exam = params.get("exam") ?? "";
  if (!EXAM_CATALOG[exam] && exam !== CORE_SCHEME_ID) {
    return NextResponse.json({ error: "Unknown exam; pass ?exam=<id>, e.g. CBSE_G10 or VISION_CORE" }, { status: 400 });
  }

  const dataset = await buildExportDataset(exam, params.get("provenance") !== "0");
  const filename = `vision-${exam.toLowerCase()}`;
  if (params.get("format") === "jsonld") {
    return new NextResponse(JSON.stringify(toJsonLd(dataset), null, 2), {
      headers: { "Content-Type": "application/ld+json; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}.jsonld"` },
    });
  }
  return new NextResponse(toTurtle(dataset), {
    headers: { "Content-Type": "text/turtle; charset=utf-8", "Content-Disposition": `attachment; filename="${filename}.ttl"` },
  });
}
