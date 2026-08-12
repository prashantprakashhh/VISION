-- AlterTable
ALTER TABLE "Mock" ADD COLUMN "aiModel" TEXT;
ALTER TABLE "Mock" ADD COLUMN "inputTokens" INTEGER;
ALTER TABLE "Mock" ADD COLUMN "outputTokens" INTEGER;
ALTER TABLE "Mock" ADD COLUMN "totalCostUsd" REAL;
