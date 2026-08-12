-- Transparent achievement-point ledger and first-party coupon claims.

CREATE TABLE "AchievementAccount" (
  "userId" TEXT NOT NULL PRIMARY KEY,
  "balance" INTEGER NOT NULL DEFAULT 0,
  "lifetimeEarned" INTEGER NOT NULL DEFAULT 0,
  "lifetimeDeducted" INTEGER NOT NULL DEFAULT 0,
  "lifetimeRedeemed" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL,
  CONSTRAINT "AchievementAccount_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "AchievementTransaction" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "sourceType" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "metadata" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AchievementTransaction_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "AchievementClaim" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "rewardKey" TEXT NOT NULL,
  "rewardTitle" TEXT NOT NULL,
  "pointsSpent" INTEGER NOT NULL,
  "couponCode" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ISSUED',
  "expiresAt" DATETIME,
  "claimedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AchievementClaim_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "AchievementTransaction_userId_sourceType_sourceId_reason_key" ON "AchievementTransaction"("userId", "sourceType", "sourceId", "reason");
CREATE INDEX "AchievementTransaction_userId_createdAt_idx" ON "AchievementTransaction"("userId", "createdAt");
CREATE UNIQUE INDEX "AchievementClaim_couponCode_key" ON "AchievementClaim"("couponCode");
CREATE UNIQUE INDEX "AchievementClaim_userId_rewardKey_key" ON "AchievementClaim"("userId", "rewardKey");
CREATE INDEX "AchievementClaim_userId_claimedAt_idx" ON "AchievementClaim"("userId", "claimedAt");
