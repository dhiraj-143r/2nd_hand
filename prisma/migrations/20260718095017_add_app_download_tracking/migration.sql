-- CreateTable
CREATE TABLE "AppDownload" (
    "id" TEXT NOT NULL,
    "ip" TEXT,
    "userAgent" TEXT,
    "referrer" TEXT,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AppDownload_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AppDownload_createdAt_idx" ON "AppDownload"("createdAt" DESC);

-- AddForeignKey
ALTER TABLE "AppDownload" ADD CONSTRAINT "AppDownload_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
