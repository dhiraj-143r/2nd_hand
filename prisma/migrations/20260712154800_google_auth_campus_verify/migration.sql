-- AlterTable: Make passwordHash nullable for Google-only users
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;

-- AlterTable: Add Google OAuth and campus verification fields to User
ALTER TABLE "User" ADD COLUMN "googleId" TEXT,
ADD COLUMN "campusVerified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "campusEmail" TEXT;

-- AlterTable: Add requireVerificationToSell toggle to Campus
ALTER TABLE "Campus" ADD COLUMN "requireVerificationToSell" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex: Unique index on googleId for fast OAuth lookups
CREATE UNIQUE INDEX "User_googleId_key" ON "User"("googleId");
