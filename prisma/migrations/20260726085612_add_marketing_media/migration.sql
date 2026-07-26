-- CreateTable
CREATE TABLE "MarketingMedia" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "mediaUrl" TEXT NOT NULL,
    "mediaType" TEXT NOT NULL DEFAULT 'image',
    "linkUrl" TEXT,
    "linkLabel" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "campusId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MarketingMedia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MarketingMedia_active_position_idx" ON "MarketingMedia"("active", "position");
