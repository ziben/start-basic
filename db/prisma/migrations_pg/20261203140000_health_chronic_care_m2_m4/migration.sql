DO $$ BEGIN
  CREATE TYPE "HealthReportType" AS ENUM ('ANNUAL_EXAM', 'OUTPATIENT_LAB', 'IMAGING');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "HealthFindingSeverity" AS ENUM ('NORMAL', 'WATCH', 'FOLLOW_UP', 'URGENT');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "HealthMedicationStatus" AS ENUM ('ACTIVE', 'PAUSED', 'STOPPED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "HealthVitalType" AS ENUM ('BLOOD_PRESSURE', 'BLOOD_GLUCOSE', 'WEIGHT', 'HEART_RATE', 'SPO2');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "HealthFollowUpStatus" AS ENUM ('PENDING', 'COMPLETED', 'DISMISSED');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "health_person"
  ADD COLUMN IF NOT EXISTS "heightCm" DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS "bloodType" TEXT,
  ADD COLUMN IF NOT EXISTS "allergies" JSONB,
  ADD COLUMN IF NOT EXISTS "chronicConditions" JSONB;

ALTER TABLE "health_report"
  ADD COLUMN IF NOT EXISTS "institution" TEXT,
  ADD COLUMN IF NOT EXISTS "reportType" "HealthReportType" NOT NULL DEFAULT 'ANNUAL_EXAM',
  ADD COLUMN IF NOT EXISTS "summaryText" TEXT;

CREATE TABLE IF NOT EXISTS "health_report_finding" (
  "id" TEXT NOT NULL,
  "reportId" TEXT NOT NULL,
  "personId" TEXT,
  "bodyPart" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "detail" TEXT NOT NULL,
  "severity" "HealthFindingSeverity" NOT NULL DEFAULT 'WATCH',
  "followUpMonths" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT NOW(),
  CONSTRAINT "health_report_finding_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "health_medication" (
  "id" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "dosage" TEXT,
  "frequency" TEXT,
  "purpose" TEXT,
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3),
  "status" "HealthMedicationStatus" NOT NULL DEFAULT 'ACTIVE',
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT NOW(),
  CONSTRAINT "health_medication_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "health_vital_log" (
  "id" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "type" "HealthVitalType" NOT NULL,
  "measuredAt" TIMESTAMP(3) NOT NULL,
  "context" TEXT,
  "valuePrimary" DOUBLE PRECISION NOT NULL,
  "valueSecondary" DOUBLE PRECISION,
  "heartRate" INTEGER,
  "unit" TEXT NOT NULL,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW(),
  CONSTRAINT "health_vital_log_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "health_follow_up" (
  "id" TEXT NOT NULL,
  "personId" TEXT NOT NULL,
  "reportId" TEXT,
  "findingId" TEXT,
  "title" TEXT NOT NULL,
  "dueDate" TIMESTAMP(3) NOT NULL,
  "status" "HealthFollowUpStatus" NOT NULL DEFAULT 'PENDING',
  "completedReportId" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT NOW(),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT NOW(),
  CONSTRAINT "health_follow_up_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "health_report_finding_reportId_idx" ON "health_report_finding" ("reportId");
CREATE INDEX IF NOT EXISTS "health_report_finding_personId_idx" ON "health_report_finding" ("personId");
CREATE INDEX IF NOT EXISTS "health_report_finding_severity_idx" ON "health_report_finding" ("severity");

CREATE INDEX IF NOT EXISTS "health_medication_personId_status_idx" ON "health_medication" ("personId", "status");
CREATE INDEX IF NOT EXISTS "health_medication_personId_startDate_idx" ON "health_medication" ("personId", "startDate");

CREATE INDEX IF NOT EXISTS "health_vital_log_personId_type_measuredAt_idx" ON "health_vital_log" ("personId", "type", "measuredAt");
CREATE INDEX IF NOT EXISTS "health_vital_log_personId_measuredAt_idx" ON "health_vital_log" ("personId", "measuredAt");

CREATE INDEX IF NOT EXISTS "health_follow_up_personId_status_dueDate_idx" ON "health_follow_up" ("personId", "status", "dueDate");
CREATE INDEX IF NOT EXISTS "health_follow_up_status_dueDate_idx" ON "health_follow_up" ("status", "dueDate");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'health_report_finding_reportId_fkey') THEN
    ALTER TABLE "health_report_finding"
      ADD CONSTRAINT "health_report_finding_reportId_fkey"
      FOREIGN KEY ("reportId") REFERENCES "health_report"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'health_report_finding_personId_fkey') THEN
    ALTER TABLE "health_report_finding"
      ADD CONSTRAINT "health_report_finding_personId_fkey"
      FOREIGN KEY ("personId") REFERENCES "health_person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'health_medication_personId_fkey') THEN
    ALTER TABLE "health_medication"
      ADD CONSTRAINT "health_medication_personId_fkey"
      FOREIGN KEY ("personId") REFERENCES "health_person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'health_vital_log_personId_fkey') THEN
    ALTER TABLE "health_vital_log"
      ADD CONSTRAINT "health_vital_log_personId_fkey"
      FOREIGN KEY ("personId") REFERENCES "health_person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'health_follow_up_personId_fkey') THEN
    ALTER TABLE "health_follow_up"
      ADD CONSTRAINT "health_follow_up_personId_fkey"
      FOREIGN KEY ("personId") REFERENCES "health_person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'health_follow_up_reportId_fkey') THEN
    ALTER TABLE "health_follow_up"
      ADD CONSTRAINT "health_follow_up_reportId_fkey"
      FOREIGN KEY ("reportId") REFERENCES "health_report"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'health_follow_up_findingId_fkey') THEN
    ALTER TABLE "health_follow_up"
      ADD CONSTRAINT "health_follow_up_findingId_fkey"
      FOREIGN KEY ("findingId") REFERENCES "health_report_finding"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'health_follow_up_completedReportId_fkey') THEN
    ALTER TABLE "health_follow_up"
      ADD CONSTRAINT "health_follow_up_completedReportId_fkey"
      FOREIGN KEY ("completedReportId") REFERENCES "health_report"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
