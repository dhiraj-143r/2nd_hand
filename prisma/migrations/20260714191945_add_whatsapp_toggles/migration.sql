-- AlterTable
ALTER TABLE "Campus" ADD COLUMN     "whatsappMessageAlerts" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "whatsappNewItemAlerts" BOOLEAN NOT NULL DEFAULT true;
