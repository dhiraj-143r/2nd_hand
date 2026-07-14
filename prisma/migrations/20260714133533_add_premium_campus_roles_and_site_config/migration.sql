-- AlterTable
ALTER TABLE "User" ADD COLUMN     "campusRoleTitle" TEXT;

-- CreateTable
CREATE TABLE "SiteConfig" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "splashVideoUrl" TEXT,
    "heroVideoUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteConfig_pkey" PRIMARY KEY ("id")
);
