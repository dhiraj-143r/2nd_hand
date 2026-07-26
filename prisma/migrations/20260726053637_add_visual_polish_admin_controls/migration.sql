-- AlterTable
ALTER TABLE "SiteConfig" ADD COLUMN     "categoryAnimEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "categoryAnimStyle" TEXT NOT NULL DEFAULT 'bounce',
ADD COLUMN     "categoryColors" JSONB,
ADD COLUMN     "defaultTheme" TEXT NOT NULL DEFAULT 'system',
ADD COLUMN     "shimmerEnabled" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "shimmerSpeed" TEXT NOT NULL DEFAULT 'normal',
ADD COLUMN     "shimmerStyle" TEXT NOT NULL DEFAULT 'sweep',
ADD COLUMN     "themeToggleAnimated" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "themeToggleStyle" TEXT NOT NULL DEFAULT 'spin',
ADD COLUMN     "themeToggleVisible" BOOLEAN NOT NULL DEFAULT true;
