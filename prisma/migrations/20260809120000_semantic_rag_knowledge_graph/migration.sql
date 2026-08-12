-- Additive semantic/RAG/LKG migration. Existing records are preserved.

ALTER TABLE "Question" ADD COLUMN "cognitiveLevel" TEXT;
ALTER TABLE "Question" ADD COLUMN "fingerprint" TEXT;
ALTER TABLE "Document" ADD COLUMN "checksum" TEXT;
ALTER TABLE "Document" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'PENDING';
ALTER TABLE "Document" ADD COLUMN "parserVersion" TEXT;
ALTER TABLE "Document" ADD COLUMN "language" TEXT;
ALTER TABLE "Document" ADD COLUMN "pageCount" INTEGER;
ALTER TABLE "Document" ADD COLUMN "errorMessage" TEXT;
ALTER TABLE "Mock" ADD COLUMN "examVersionId" TEXT;

CREATE TABLE "ExamDefinition" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "country" TEXT NOT NULL,
  "type" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL
);

CREATE TABLE "ExamVersion" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "examId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "validFrom" DATETIME,
  "validTo" DATETIME,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "sourceUrl" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "ExamVersion_examId_fkey" FOREIGN KEY ("examId") REFERENCES "ExamDefinition" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "LearningConcept" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "examId" TEXT NOT NULL,
  "examVersionId" TEXT,
  "parentId" TEXT,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "level" TEXT NOT NULL DEFAULT 'TOPIC',
  "description" TEXT,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "LearningConcept_examId_fkey" FOREIGN KEY ("examId") REFERENCES "ExamDefinition" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "LearningConcept_examVersionId_fkey" FOREIGN KEY ("examVersionId") REFERENCES "ExamVersion" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT "LearningConcept_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "LearningConcept" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "ConceptAlias" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "conceptId" TEXT NOT NULL,
  "alias" TEXT NOT NULL,
  CONSTRAINT "ConceptAlias_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "LearningConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ConceptEdge" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "fromId" TEXT NOT NULL,
  "toId" TEXT NOT NULL,
  "relation" TEXT NOT NULL,
  "weight" REAL NOT NULL DEFAULT 1,
  "confidence" REAL NOT NULL DEFAULT 1,
  "sourceType" TEXT NOT NULL DEFAULT 'CURATED',
  "evidenceId" TEXT,
  "reviewStatus" TEXT NOT NULL DEFAULT 'APPROVED',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ConceptEdge_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "LearningConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ConceptEdge_toId_fkey" FOREIGN KEY ("toId") REFERENCES "LearningConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "QuestionConcept" (
  "questionId" TEXT NOT NULL,
  "conceptId" TEXT NOT NULL,
  "weight" REAL NOT NULL DEFAULT 1,
  "source" TEXT NOT NULL DEFAULT 'GENERATOR',
  PRIMARY KEY ("questionId", "conceptId"),
  CONSTRAINT "QuestionConcept_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "QuestionConcept_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "LearningConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ExamPatternRule" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "examVersionId" TEXT NOT NULL,
  "ruleType" TEXT NOT NULL,
  "statement" TEXT NOT NULL,
  "sourceUrl" TEXT,
  "validFrom" DATETIME,
  "validTo" DATETIME,
  "confidence" REAL NOT NULL DEFAULT 1,
  "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ExamPatternRule_examVersionId_fkey" FOREIGN KEY ("examVersionId") REFERENCES "ExamVersion" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "DocumentChunk" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "documentId" TEXT NOT NULL,
  "chunkIndex" INTEGER NOT NULL,
  "pageNumber" INTEGER,
  "heading" TEXT,
  "content" TEXT NOT NULL,
  "contentHash" TEXT NOT NULL,
  "embedding" TEXT,
  "embeddingModel" TEXT,
  "embeddingVersion" TEXT,
  "tokenCount" INTEGER,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DocumentChunk_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "Document" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ChunkConcept" (
  "chunkId" TEXT NOT NULL,
  "conceptId" TEXT NOT NULL,
  "confidence" REAL NOT NULL DEFAULT 1,
  "source" TEXT NOT NULL DEFAULT 'SEMANTIC_MATCH',
  PRIMARY KEY ("chunkId", "conceptId"),
  CONSTRAINT "ChunkConcept_chunkId_fkey" FOREIGN KEY ("chunkId") REFERENCES "DocumentChunk" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ChunkConcept_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "LearningConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "QuestionEvidence" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "questionId" TEXT NOT NULL,
  "chunkId" TEXT NOT NULL,
  "purpose" TEXT NOT NULL DEFAULT 'ANSWER',
  "quote" TEXT,
  "pageNumber" INTEGER,
  "confidence" REAL NOT NULL DEFAULT 1,
  CONSTRAINT "QuestionEvidence_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "QuestionEvidence_chunkId_fkey" FOREIGN KEY ("chunkId") REFERENCES "DocumentChunk" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "AttemptResponse" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "attemptId" TEXT NOT NULL,
  "studentId" TEXT NOT NULL,
  "questionId" TEXT NOT NULL,
  "selectedOption" INTEGER,
  "isCorrect" BOOLEAN,
  "wasSkipped" BOOLEAN NOT NULL DEFAULT false,
  "hintUsed" BOOLEAN NOT NULL DEFAULT false,
  "confidence" INTEGER,
  "timeSpentSecs" INTEGER,
  "answerChanges" INTEGER NOT NULL DEFAULT 0,
  "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttemptResponse_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "Attempt" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AttemptResponse_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "AttemptResponse_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "LearnerConceptState" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "conceptId" TEXT NOT NULL,
  "mastery" REAL NOT NULL DEFAULT 0,
  "confidence" REAL NOT NULL DEFAULT 0,
  "evidenceCount" INTEGER NOT NULL DEFAULT 0,
  "correctCount" INTEGER NOT NULL DEFAULT 0,
  "incorrectCount" INTEGER NOT NULL DEFAULT 0,
  "lastPracticedAt" DATETIME,
  "nextReviewAt" DATETIME,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "LearnerConceptState_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "LearnerConceptState_conceptId_fkey" FOREIGN KEY ("conceptId") REFERENCES "LearningConcept" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "LearningEvent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "objectType" TEXT NOT NULL,
  "objectId" TEXT NOT NULL,
  "result" TEXT,
  "context" TEXT,
  "durationMs" INTEGER,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LearningEvent_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "PromptVersion" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "key" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "contentHash" TEXT NOT NULL,
  "model" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "AIRun" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT,
  "traceId" TEXT NOT NULL,
  "operation" TEXT NOT NULL,
  "provider" TEXT NOT NULL,
  "model" TEXT NOT NULL,
  "promptKey" TEXT,
  "promptVersion" INTEGER,
  "inputTokens" INTEGER NOT NULL DEFAULT 0,
  "outputTokens" INTEGER NOT NULL DEFAULT 0,
  "costUsd" REAL NOT NULL DEFAULT 0,
  "latencyMs" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL,
  "validation" TEXT,
  "errorMessage" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AIRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "RetrievalRun" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "aiRunId" TEXT,
  "traceId" TEXT NOT NULL,
  "query" TEXT NOT NULL,
  "strategy" TEXT NOT NULL,
  "embeddingModel" TEXT,
  "latencyMs" INTEGER NOT NULL DEFAULT 0,
  "resultCount" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "RetrievalRun_aiRunId_fkey" FOREIGN KEY ("aiRunId") REFERENCES "AIRun" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "RetrievedEvidence" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "retrievalRunId" TEXT NOT NULL,
  "chunkId" TEXT NOT NULL,
  "rank" INTEGER NOT NULL,
  "denseScore" REAL,
  "lexicalScore" REAL,
  "combinedScore" REAL NOT NULL,
  CONSTRAINT "RetrievedEvidence_retrievalRunId_fkey" FOREIGN KEY ("retrievalRunId") REFERENCES "RetrievalRun" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "RetrievedEvidence_chunkId_fkey" FOREIGN KEY ("chunkId") REFERENCES "DocumentChunk" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "Mock_examVersionId_idx" ON "Mock"("examVersionId");
CREATE INDEX "Document_status_idx" ON "Document"("status");
CREATE INDEX "Question_fingerprint_idx" ON "Question"("fingerprint");
CREATE INDEX "ExamVersion_examId_status_idx" ON "ExamVersion"("examId", "status");
CREATE INDEX "LearningConcept_examVersionId_idx" ON "LearningConcept"("examVersionId");
CREATE INDEX "LearningConcept_parentId_idx" ON "LearningConcept"("parentId");
CREATE UNIQUE INDEX "LearningConcept_examId_slug_key" ON "LearningConcept"("examId", "slug");
CREATE INDEX "ConceptAlias_alias_idx" ON "ConceptAlias"("alias");
CREATE UNIQUE INDEX "ConceptAlias_conceptId_alias_key" ON "ConceptAlias"("conceptId", "alias");
CREATE INDEX "ConceptEdge_fromId_relation_idx" ON "ConceptEdge"("fromId", "relation");
CREATE INDEX "ConceptEdge_toId_relation_idx" ON "ConceptEdge"("toId", "relation");
CREATE UNIQUE INDEX "ConceptEdge_fromId_toId_relation_key" ON "ConceptEdge"("fromId", "toId", "relation");
CREATE INDEX "QuestionConcept_conceptId_idx" ON "QuestionConcept"("conceptId");
CREATE INDEX "ExamPatternRule_examVersionId_reviewStatus_idx" ON "ExamPatternRule"("examVersionId", "reviewStatus");
CREATE INDEX "DocumentChunk_documentId_idx" ON "DocumentChunk"("documentId");
CREATE INDEX "DocumentChunk_contentHash_idx" ON "DocumentChunk"("contentHash");
CREATE UNIQUE INDEX "DocumentChunk_documentId_chunkIndex_key" ON "DocumentChunk"("documentId", "chunkIndex");
CREATE INDEX "ChunkConcept_conceptId_idx" ON "ChunkConcept"("conceptId");
CREATE INDEX "QuestionEvidence_chunkId_idx" ON "QuestionEvidence"("chunkId");
CREATE UNIQUE INDEX "QuestionEvidence_questionId_chunkId_purpose_key" ON "QuestionEvidence"("questionId", "chunkId", "purpose");
CREATE INDEX "AttemptResponse_studentId_submittedAt_idx" ON "AttemptResponse"("studentId", "submittedAt");
CREATE INDEX "AttemptResponse_questionId_idx" ON "AttemptResponse"("questionId");
CREATE UNIQUE INDEX "AttemptResponse_attemptId_questionId_key" ON "AttemptResponse"("attemptId", "questionId");
CREATE INDEX "LearnerConceptState_userId_mastery_idx" ON "LearnerConceptState"("userId", "mastery");
CREATE UNIQUE INDEX "LearnerConceptState_userId_conceptId_key" ON "LearnerConceptState"("userId", "conceptId");
CREATE INDEX "LearningEvent_userId_createdAt_idx" ON "LearningEvent"("userId", "createdAt");
CREATE INDEX "LearningEvent_objectType_objectId_idx" ON "LearningEvent"("objectType", "objectId");
CREATE UNIQUE INDEX "PromptVersion_key_version_key" ON "PromptVersion"("key", "version");
CREATE INDEX "AIRun_traceId_idx" ON "AIRun"("traceId");
CREATE INDEX "AIRun_operation_createdAt_idx" ON "AIRun"("operation", "createdAt");
CREATE INDEX "AIRun_userId_createdAt_idx" ON "AIRun"("userId", "createdAt");
CREATE INDEX "RetrievalRun_traceId_idx" ON "RetrievalRun"("traceId");
CREATE INDEX "RetrievedEvidence_chunkId_idx" ON "RetrievedEvidence"("chunkId");
CREATE UNIQUE INDEX "RetrievedEvidence_retrievalRunId_chunkId_key" ON "RetrievedEvidence"("retrievalRunId", "chunkId");
