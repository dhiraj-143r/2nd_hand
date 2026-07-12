-- Backfill: mark all existing verified-email users as campus-verified.
-- They signed up with a college email and already verified it via OTP,
-- so they should be able to sell without re-verifying.
UPDATE "User"
  SET "campusVerified" = true,
      "campusEmail" = "email"
  WHERE "emailVerified" = true
    AND "campusVerified" = false;
