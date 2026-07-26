-- AlterTable
ALTER TABLE "SiteConfig" ADD COLUMN     "activityToastInterval" INTEGER NOT NULL DEFAULT 15,
ADD COLUMN     "activityToastMax" INTEGER NOT NULL DEFAULT 10,
ADD COLUMN     "activityToastTypes" TEXT[] DEFAULT ARRAY['new_listing', 'item_sold', 'signup']::TEXT[],
ADD COLUMN     "activityToastsEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "greetingEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "splashAccentColor" TEXT NOT NULL DEFAULT '#22c55e',
ADD COLUMN     "splashAnimation" TEXT NOT NULL DEFAULT 'typewriter',
ADD COLUMN     "splashBgColor" TEXT NOT NULL DEFAULT '#09090b',
ADD COLUMN     "splashDurationMs" INTEGER NOT NULL DEFAULT 2000,
ADD COLUMN     "splashEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "splashLogoUrl" TEXT,
ADD COLUMN     "splashTagline" TEXT NOT NULL DEFAULT 'Buy. Sell. Repeat.';

-- CreateTable
CREATE TABLE "Announcement" (
    "id" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "emoji" TEXT,
    "linkUrl" TEXT,
    "linkLabel" TEXT,
    "bgColor" TEXT NOT NULL DEFAULT '#16a34a',
    "textColor" TEXT NOT NULL DEFAULT '#ffffff',
    "campusId" TEXT,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Announcement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DealOfDay" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "badgeText" TEXT NOT NULL DEFAULT '🔥 HOT DEAL',
    "glowColor" TEXT NOT NULL DEFAULT '#f59e0b',
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "campusId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DealOfDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "GreetingTemplate" (
    "id" TEXT NOT NULL,
    "timeSlot" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "subtext" TEXT,
    "emoji" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GreetingTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Announcement_active_startsAt_expiresAt_idx" ON "Announcement"("active", "startsAt", "expiresAt");

-- CreateIndex
CREATE INDEX "DealOfDay_active_expiresAt_idx" ON "DealOfDay"("active", "expiresAt");

-- CreateIndex
CREATE INDEX "GreetingTemplate_timeSlot_active_idx" ON "GreetingTemplate"("timeSlot", "active");

-- AddForeignKey
ALTER TABLE "DealOfDay" ADD CONSTRAINT "DealOfDay_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;
