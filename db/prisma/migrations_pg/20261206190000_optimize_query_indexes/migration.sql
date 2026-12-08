-- Drop redundant single-column indexes covered by @unique or composite left-prefix indexes
DROP INDEX IF EXISTS "account_userId_idx";
DROP INDEX IF EXISTS "teamMember_teamId_idx";
DROP INDEX IF EXISTS "member_organizationId_idx";
DROP INDEX IF EXISTS "organizationRole_organizationId_idx";
DROP INDEX IF EXISTS "organization_role_permissions_organizationRoleId_idx";
DROP INDEX IF EXISTS "actions_resourceId_idx";
DROP INDEX IF EXISTS "permissions_code_idx";
DROP INDEX IF EXISTS "permissions_resourceId_idx";
DROP INDEX IF EXISTS "role_permissions_roleId_idx";
DROP INDEX IF EXISTS "departments_organizationId_idx";
DROP INDEX IF EXISTS "health_person_ownerUserId_idx";
DROP INDEX IF EXISTS "health_report_userId_idx";

-- Add hot-path query indexes
CREATE INDEX IF NOT EXISTS "user_createdAt_idx" ON "user"("createdAt");
CREATE INDEX IF NOT EXISTS "user_banned_idx" ON "user"("banned");
CREATE INDEX IF NOT EXISTS "nav_group_scope_orderIndex_idx" ON "nav_group"("scope", "orderIndex");
CREATE INDEX IF NOT EXISTS "role_nav_group_navGroupId_idx" ON "role_nav_group"("navGroupId");
CREATE INDEX IF NOT EXISTS "audit_log_actorUserId_createdAt_idx" ON "audit_log"("actorUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "system_config_isEnabled_isPublic_idx" ON "system_config"("isEnabled", "isPublic");
CREATE INDEX IF NOT EXISTS "system_config_category_idx" ON "system_config"("category");
CREATE INDEX IF NOT EXISTS "health_report_userId_personId_deletedAt_idx" ON "health_report"("userId", "personId", "deletedAt");
CREATE INDEX IF NOT EXISTS "health_metric_result_reportId_flag_idx" ON "health_metric_result"("reportId", "flag");
