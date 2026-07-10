-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'NEW_ITEM_ALERT';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "alertCategories" "Category"[] DEFAULT ARRAY[]::"Category"[],
ADD COLUMN     "whatsappOptIn" BOOLEAN NOT NULL DEFAULT false;
