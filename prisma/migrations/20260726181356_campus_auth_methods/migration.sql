-- AlterTable
ALTER TABLE "Campus" ADD COLUMN     "allowEmailAuth" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "allowGoogleAuth" BOOLEAN NOT NULL DEFAULT true;
