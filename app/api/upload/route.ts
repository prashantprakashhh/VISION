import { after, NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/google-auth";
import { v2 as cloudinary } from "cloudinary";
import { prisma } from "@/lib/prisma";
import { createHash } from "crypto";
import { PDFParse } from "pdf-parse";
import { ingestDocument } from "@/lib/rag";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
const ALLOWED_MIME_TYPES = ["application/pdf"];

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export async function POST(req: NextRequest) {
  // Verify Cloudinary is configured
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return NextResponse.json({ error: "Server misconfiguration: Cloudinary credentials are not set" }, { status: 500 });
  }

  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Verify teacher or admin role
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || (user.role !== "TEACHER" && user.role !== "ADMIN")) {
    return NextResponse.json({ error: "Teacher or Admin role required" }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  const mockId = formData.get("mockId") as string | null;

  if (!file || !mockId) {
    return NextResponse.json({ error: "file and mockId are required" }, { status: 400 });
  }

  // Validate file type
  if (!ALLOWED_MIME_TYPES.includes(file.type)) {
    return NextResponse.json({ error: "Only PDF files are allowed" }, { status: 400 });
  }

  // Validate file size
  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "File size must be 10 MB or less" }, { status: 400 });
  }

  // Verify mock exists and belongs to user
  const mock = await prisma.mock.findUnique({ where: { id: mockId } });
  if (!mock) return NextResponse.json({ error: "Mock not found" }, { status: 404 });
  if (mock.createdById !== userId && user.role !== "ADMIN") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json({ error: "The uploaded file is not a valid PDF" }, { status: 400 });
    }

    const checksum = createHash("sha256").update(buffer).digest("hex");
    const duplicate = await prisma.document.findFirst({ where: { mockId, checksum, status: "READY" } });
    if (duplicate) {
      return NextResponse.json({ document: duplicate, duplicate: true });
    }

    const result = await new Promise<{ secure_url: string; public_id: string }>((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        { resource_type: "raw", folder: "vision", format: "pdf" },
        (err, result) => (err ? reject(err) : resolve(result as { secure_url: string; public_id: string }))
      ).end(buffer);
    });

    const doc = await prisma.document.create({
      data: {
        mockId,
        fileName: file.name,
        cloudinaryUrl: result.secure_url,
        publicId: result.public_id,
        checksum,
        status: "PROCESSING",
        parserVersion: "pdf-parse@2.4.5",
      },
    });

    after(async () => {
      let parser: PDFParse | null = null;
      try {
        parser = new PDFParse({ data: buffer });
        const parsed = await parser.getText();
        const ingestion = await ingestDocument({
          documentId: doc.id,
          examType: mock.examType,
          pages: parsed.pages.map((page) => ({ pageNumber: page.num, text: page.text })),
          parserVersion: "pdf-parse@2.4.5",
        });
        await prisma.learningEvent.create({
          data: {
            userId,
            action: "INGESTED",
            objectType: "DOCUMENT",
            objectId: doc.id,
            result: "READY",
            context: JSON.stringify({ mockId, chunkCount: ingestion.chunkCount, vectorIndexed: ingestion.vectorIndexed, checksum }),
          },
        });
      } catch (ingestionError) {
        console.error(`[upload:${doc.id}] ingestion failed`, ingestionError);
        await prisma.document.update({
          where: { id: doc.id },
          data: { status: "FAILED", errorMessage: ingestionError instanceof Error ? ingestionError.message.slice(0, 1_000) : "Document ingestion failed" },
        });
      } finally {
        await parser?.destroy();
      }
    });

    return NextResponse.json({ document: doc }, { status: 202 });
  } catch (err) {
    console.error("[upload] Error:", err);
    return NextResponse.json({ error: "Failed to upload file. Please try again." }, { status: 500 });
  }
}
