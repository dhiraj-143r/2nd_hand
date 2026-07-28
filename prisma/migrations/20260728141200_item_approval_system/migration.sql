-- AlterEnum: add PENDING_APPROVAL and REJECTED to ItemStatus
ALTER TYPE "ItemStatus" ADD VALUE 'PENDING_APPROVAL';
ALTER TYPE "ItemStatus" ADD VALUE 'REJECTED';

-- AlterTable: add requireApprovalToList to Campus
ALTER TABLE "Campus" ADD COLUMN "requireApprovalToList" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable: add approval fields to Item
ALTER TABLE "Item" ADD COLUMN "approvalNote" TEXT;
ALTER TABLE "Item" ADD COLUMN "reviewedAt" TIMESTAMP(3);
