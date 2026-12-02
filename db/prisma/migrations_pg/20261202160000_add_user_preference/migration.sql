CREATE TABLE IF NOT EXISTS "user_preference" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "birthDate" TIMESTAMP(3),
  "language" TEXT,
  "notificationType" TEXT NOT NULL DEFAULT 'all',
  "communicationEmails" BOOLEAN NOT NULL DEFAULT false,
  "socialEmails" BOOLEAN NOT NULL DEFAULT true,
  "marketingEmails" BOOLEAN NOT NULL DEFAULT false,
  "securityEmails" BOOLEAN NOT NULL DEFAULT true,
  "sidebarItems" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "user_preference_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "user_preference_userId_key"
  ON "user_preference" ("userId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'user_preference_userId_fkey'
  ) THEN
    ALTER TABLE "user_preference"
      ADD CONSTRAINT "user_preference_userId_fkey"
      FOREIGN KEY ("userId") REFERENCES "user"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
