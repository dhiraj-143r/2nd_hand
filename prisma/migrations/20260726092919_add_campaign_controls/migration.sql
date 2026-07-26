-- AlterTable
ALTER TABLE "MarketingMedia" ADD COLUMN     "displayDurationMs" INTEGER NOT NULL DEFAULT 5000,
ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "maxViewsPerUser" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "targetAudience" TEXT NOT NULL DEFAULT 'all';

-- CreateIndex
CREATE INDEX "MarketingMedia_startsAt_expiresAt_idx" ON "MarketingMedia"("startsAt", "expiresAt");
