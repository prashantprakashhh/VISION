import dotenv from "dotenv";
import { createHash } from "crypto";
import { PDFParse } from "pdf-parse";
import { prisma } from "../lib/prisma";
import { ensureSemanticCatalog, getSemanticContext, questionFingerprint } from "../lib/semantic-layer";
import { recordAttemptOutcome } from "../lib/learner-model";
import { ingestDocument } from "../lib/rag";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

async function backfillQuestions() {
  await ensureSemanticCatalog();
  const mocks = await prisma.mock.findMany({ include: { questions: { orderBy: { orderIndex: "asc" } } } });
  let mapped = 0;
  for (const mock of mocks) {
    const names = mock.subject?.split(",").map((item) => item.trim()).filter(Boolean) ?? [];
    const semantic = await getSemanticContext(mock.examType, names);
    await prisma.mock.update({ where: { id: mock.id }, data: { examVersionId: semantic.examVersionId } });
    for (let index = 0; index < mock.questions.length; index += 1) {
      const question = mock.questions[index];
      await prisma.question.update({
        where: { id: question.id },
        data: { fingerprint: question.fingerprint ?? questionFingerprint(question.questionText), cognitiveLevel: question.cognitiveLevel ?? "APPLY" },
      });
      const concept = semantic.concepts[index % Math.max(semantic.concepts.length, 1)];
      if (concept) {
        await prisma.questionConcept.upsert({
          where: { questionId_conceptId: { questionId: question.id, conceptId: concept.id } },
          create: { questionId: question.id, conceptId: concept.id, source: "BACKFILL" },
          update: {},
        });
        mapped += 1;
      }
    }
  }
  return { mocks: mocks.length, mapped };
}

async function backfillAttempts() {
  const attempts = await prisma.attempt.findMany({
    where: { completedAt: { not: null } },
    include: { assignment: { include: { mock: { include: { questions: true } } } } },
  });
  for (const attempt of attempts) {
    await recordAttemptOutcome({
      attemptId: attempt.id,
      studentId: attempt.studentId,
      answers: JSON.parse(attempt.answers || "{}"),
      hintsUsed: JSON.parse(attempt.hintsUsed || "[]"),
      timeTakenSecs: attempt.timeTakenSecs,
      questions: attempt.assignment.mock.questions.map(({ id, correctAnswer }) => ({ id, correctAnswer })),
    });
  }
  return attempts.length;
}

async function backfillDocuments() {
  const documents = await prisma.document.findMany({
    where: { status: { in: ["PENDING", "PROCESSING"] } },
    include: { mock: { select: { examType: true } } },
  });
  let ready = 0;
  let failed = 0;
  for (const document of documents) {
    let parser: PDFParse | null = null;
    try {
      await prisma.document.update({ where: { id: document.id }, data: { status: "PROCESSING", errorMessage: null } });
      const response = await fetch(document.cloudinaryUrl);
      if (!response.ok) throw new Error(`Download failed with ${response.status}`);
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") throw new Error("Stored resource is not a valid PDF");
      parser = new PDFParse({ data: buffer });
      const text = await parser.getText();
      await prisma.document.update({ where: { id: document.id }, data: { checksum: createHash("sha256").update(buffer).digest("hex") } });
      await ingestDocument({
        documentId: document.id,
        examType: document.mock.examType,
        pages: text.pages.map((page) => ({ pageNumber: page.num, text: page.text })),
        parserVersion: "pdf-parse@2.4.5-backfill",
      });
      ready += 1;
    } catch (error) {
      failed += 1;
      await prisma.document.update({ where: { id: document.id }, data: { status: "FAILED", errorMessage: error instanceof Error ? error.message.slice(0, 1_000) : "Backfill failed" } });
    } finally {
      await parser?.destroy();
    }
  }
  return { attempted: documents.length, ready, failed };
}

async function main() {
  const questions = await backfillQuestions();
  const attempts = await backfillAttempts();
  const documents = await backfillDocuments();
  console.log(JSON.stringify({ questions, attempts, documents }, null, 2));
}

main().finally(() => prisma.$disconnect());
