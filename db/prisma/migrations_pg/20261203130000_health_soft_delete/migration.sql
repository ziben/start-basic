ALTER TABLE "health_person"
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

ALTER TABLE "health_report"
  ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);

CREATE INDEX IF NOT EXISTS "health_person_ownerUserId_deletedAt_idx"
  ON "health_person" ("ownerUserId", "deletedAt");

CREATE INDEX IF NOT EXISTS "health_report_userId_deletedAt_idx"
  ON "health_report" ("userId", "deletedAt");
