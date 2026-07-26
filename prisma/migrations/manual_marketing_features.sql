-- Marketing Features Migration
-- Run this on your production database before deploying.

-- 1. Expand SiteConfig with splash, activity toast, and greeting fields
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "splashEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "splashLogoUrl" TEXT;
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "splashTagline" TEXT NOT NULL DEFAULT 'Buy. Sell. Repeat.';
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "splashBgColor" TEXT NOT NULL DEFAULT '#09090b';
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "splashAccentColor" TEXT NOT NULL DEFAULT '#22c55e';
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "splashDurationMs" INTEGER NOT NULL DEFAULT 2000;
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "splashAnimation" TEXT NOT NULL DEFAULT 'typewriter';
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "activityToastsEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "activityToastTypes" TEXT[] DEFAULT ARRAY['new_listing', 'item_sold', 'signup'];
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "activityToastInterval" INTEGER NOT NULL DEFAULT 15;
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "activityToastMax" INTEGER NOT NULL DEFAULT 10;
ALTER TABLE "SiteConfig" ADD COLUMN IF NOT EXISTS "greetingEnabled" BOOLEAN NOT NULL DEFAULT true;

-- 2. Create Announcement table
CREATE TABLE IF NOT EXISTS "Announcement" (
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
CREATE INDEX IF NOT EXISTS "Announcement_active_startsAt_expiresAt_idx" ON "Announcement"("active", "startsAt", "expiresAt");

-- 3. Create DealOfDay table
CREATE TABLE IF NOT EXISTS "DealOfDay" (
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
CREATE INDEX IF NOT EXISTS "DealOfDay_active_expiresAt_idx" ON "DealOfDay"("active", "expiresAt");
ALTER TABLE "DealOfDay" ADD CONSTRAINT "DealOfDay_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- 4. Create GreetingTemplate table
CREATE TABLE IF NOT EXISTS "GreetingTemplate" (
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
CREATE INDEX IF NOT EXISTS "GreetingTemplate_timeSlot_active_idx" ON "GreetingTemplate"("timeSlot", "active");

-- 5. Seed default greeting templates
INSERT INTO "GreetingTemplate" ("id", "timeSlot", "text", "subtext", "emoji", "active", "priority", "updatedAt")
VALUES
  ('greet_morning',  'morning',    'Good morning, {{name}}! ☀️',          '{{count}} new items on campus today',     '☀️', true, 10, NOW()),
  ('greet_afternoon','afternoon',  'Hey {{name}}! 👋',                    '{{count}} new items today',               '👋', true, 10, NOW()),
  ('greet_evening',  'evening',    'Evening browse, {{name}}? 🌙',        '{{count}} new items today',               '🌙', true, 10, NOW()),
  ('greet_night',    'night',      'Late night scrolling, {{name}}? 🦉',  'Here''s what you missed',                 '🦉', true, 10, NOW()),
  ('greet_return',   'return',     'Welcome back, {{name}}! 👋',          'You missed {{count}} new listings',       '👋', true, 10, NOW()),
  ('greet_post',     'post_purchase','Great deal, {{name}}! 🎉',          'Want to sell something now?',             '🎉', true, 10, NOW())
ON CONFLICT ("id") DO NOTHING;
