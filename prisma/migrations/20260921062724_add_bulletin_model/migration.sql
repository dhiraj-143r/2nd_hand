/*
  Warnings:

  - You are about to drop the column `allowEmailAuth` on the `Campus` table. All the data in the column will be lost.
  - You are about to drop the column `allowGoogleAuth` on the `Campus` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Campus" DROP COLUMN "allowEmailAuth",
DROP COLUMN "allowGoogleAuth";

-- CreateTable
CREATE TABLE "Bulletin" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "linkUrl" TEXT,
    "linkLabel" TEXT,
    "campusId" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Bulletin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Bulletin_active_publishedAt_idx" ON "Bulletin"("active", "publishedAt" DESC);

-- CreateIndex
CREATE INDEX "Bulletin_campusId_active_idx" ON "Bulletin"("campusId", "active");
