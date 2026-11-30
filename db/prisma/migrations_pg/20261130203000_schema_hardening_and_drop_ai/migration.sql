-- Drop retired AI chat tables
DROP TABLE IF EXISTS "ai_message";
DROP TABLE IF EXISTS "ai_conversation";

-- Preserve SystemConfigChange history when a SystemConfig is deleted
ALTER TABLE "system_config_change" DROP CONSTRAINT IF EXISTS "system_config_change_configId_fkey";
ALTER TABLE "system_config_change" ALTER COLUMN "configId" DROP NOT NULL;
ALTER TABLE "system_config_change"
  ADD CONSTRAINT "system_config_change_configId_fkey"
  FOREIGN KEY ("configId") REFERENCES "system_config"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Protect financial orders and import audit records from cascading user deletion
ALTER TABLE "payment_order" DROP CONSTRAINT IF EXISTS "payment_order_userId_fkey";
ALTER TABLE "payment_order"
  ADD CONSTRAINT "payment_order_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "question_import_batch" DROP CONSTRAINT IF EXISTS "question_import_batch_actorId_fkey";
ALTER TABLE "question_import_batch"
  ADD CONSTRAINT "question_import_batch_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "user"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Missing unique constraints and query indexes
CREATE INDEX IF NOT EXISTS "session_expiresAt_idx" ON "session"("expiresAt");
CREATE INDEX IF NOT EXISTS "session_createdAt_idx" ON "session"("createdAt");

CREATE UNIQUE INDEX IF NOT EXISTS "account_providerId_accountId_key" ON "account"("providerId", "accountId");
CREATE INDEX IF NOT EXISTS "account_userId_providerId_idx" ON "account"("userId", "providerId");

CREATE UNIQUE INDEX IF NOT EXISTS "teamMember_teamId_userId_key" ON "teamMember"("teamId", "userId");

CREATE UNIQUE INDEX IF NOT EXISTS "member_organizationId_userId_key" ON "member"("organizationId", "userId");
CREATE INDEX IF NOT EXISTS "member_organizationId_idx" ON "member"("organizationId");
CREATE INDEX IF NOT EXISTS "member_userId_idx" ON "member"("userId");
CREATE INDEX IF NOT EXISTS "member_departmentId_idx" ON "member"("departmentId");

CREATE INDEX IF NOT EXISTS "invitation_organizationId_idx" ON "invitation"("organizationId");
CREATE INDEX IF NOT EXISTS "invitation_email_idx" ON "invitation"("email");
CREATE INDEX IF NOT EXISTS "invitation_status_idx" ON "invitation"("status");
CREATE INDEX IF NOT EXISTS "invitation_expiresAt_idx" ON "invitation"("expiresAt");

CREATE INDEX IF NOT EXISTS "nav_item_navGroupId_idx" ON "nav_item"("navGroupId");
CREATE INDEX IF NOT EXISTS "nav_item_parentId_idx" ON "nav_item"("parentId");

CREATE INDEX IF NOT EXISTS "system_log_level_createdAt_idx" ON "system_log"("level", "createdAt");
CREATE INDEX IF NOT EXISTS "system_log_requestId_idx" ON "system_log"("requestId");

CREATE INDEX IF NOT EXISTS "payment_order_transactionId_idx" ON "payment_order"("transactionId");
