-- CreateEnum
CREATE TYPE "CampusVerificationMode" AS ENUM ('EMAIL', 'ID_CARD');

-- CreateEnum
CREATE TYPE "VerificationRequestStatus" AS ENUM ('PENDING', 'AUTO_APPROVED', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Campus" ADD COLUMN     "verificationMode" "CampusVerificationMode" NOT NULL DEFAULT 'EMAIL';

-- CreateTable
CREATE TABLE "CampusVerificationRequest" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "campusId" TEXT NOT NULL,
    "prn" TEXT NOT NULL,
    "idCardUrl" TEXT NOT NULL,
    "barcodeValue" TEXT,
    "barcodeMatch" BOOLEAN,
    "aiCollegeName" TEXT,
    "aiStudentName" TEXT,
    "aiPrn" TEXT,
    "aiCollegeMatch" BOOLEAN,
    "aiConfidence" TEXT,
    "status" "VerificationRequestStatus" NOT NULL DEFAULT 'PENDING',
    "rejectionReason" TEXT,
    "reviewedById" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampusVerificationRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CampusVerificationRequest_status_createdAt_idx" ON "CampusVerificationRequest"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "CampusVerificationRequest_campusId_status_idx" ON "CampusVerificationRequest"("campusId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "CampusVerificationRequest_userId_campusId_key" ON "CampusVerificationRequest"("userId", "campusId");

-- AddForeignKey
ALTER TABLE "CampusVerificationRequest" ADD CONSTRAINT "CampusVerificationRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CampusVerificationRequest" ADD CONSTRAINT "CampusVerificationRequest_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE CASCADE ON UPDATE CASCADE;
