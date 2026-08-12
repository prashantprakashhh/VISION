import dotenv from "dotenv";
import { prisma } from "../lib/prisma";
import { indexVectorRecords, isVectorStoreConfigured, vectorStoreHealth, type VectorIndexRecord } from "../lib/vector-store";

dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

const BATCH_SIZE = 200;

async function main() {
  if (!isVectorStoreConfigured()) {
    throw new Error("PGVECTOR_DATABASE_URL is not configured");
  }

  let cursor: string | undefined;
  let scanned = 0;
  let indexed = 0;
  let skipped = 0;

  while (true) {
    const chunks = await prisma.documentChunk.findMany({
      where: { embedding: { not: null }, document: { status: "READY" } },
      include: { document: { select: { id: true, mockId: true } } },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!chunks.length) break;

    const records: VectorIndexRecord[] = [];
    for (const chunk of chunks) {
      scanned += 1;
      try {
        const embedding = JSON.parse(chunk.embedding!) as number[];
        if (embedding.length !== 768 || embedding.some((value) => !Number.isFinite(value))) {
          skipped += 1;
          continue;
        }
        records.push({
          chunkId: chunk.id,
          documentId: chunk.document.id,
          mockId: chunk.document.mockId,
          heading: chunk.heading,
          content: chunk.content,
          embedding,
          embeddingModel: chunk.embeddingModel ?? "unknown",
          embeddingVersion: chunk.embeddingVersion ?? "unknown",
        });
      } catch {
        skipped += 1;
      }
    }

    if (records.length) {
      await indexVectorRecords(records);
      indexed += records.length;
      console.log(`Indexed ${indexed} chunks...`);
    }
    cursor = chunks.at(-1)!.id;
  }

  const health = await vectorStoreHealth();
  console.log(JSON.stringify({ scanned, indexed, skipped, vectorStore: health }, null, 2));
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
