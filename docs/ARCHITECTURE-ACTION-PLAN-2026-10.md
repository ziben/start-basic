# 架构改进行动路线

日期：2026-10-01
核对基点：`20ca8f5`
来源：`ARCHITECTURE-REVIEW-2026-09.md`、当前源码和本地构建产物。

## 判断与目标

保留 React / TanStack Start / Prisma + PostgreSQL 主链路，优先修复真实安全风险和约束缺口。以行为正确、边界可验证、发布可重复为目标，不以目录数量、注册率或文件搬迁量判断进展。

评审有价值，但不能直接作为实施清单：

| 评审事项 | 当前核对结果 | 处理决定 |
| --- | --- | --- |
| `admin` 体量与边界缺口 | 存在；注册模块的通用检查主要扫描 `shared/` | 先补约束，再按能力逐项归位 |
| 数据库多轨与文档漂移 | 生效配置指向 `migrations_pg`；主要文档已修正，旧迁移仍保留 | 验证迁移链，旧目录清理单独评估 |
| `withAuth` / `withAdminAuth` 重复 | 仅找到定义和单测引用，没有源码消费者 | 不为旧入口新建工厂，先验证实际鉴权链 |
| Inspect、LibSQL 和调试快照 | 已有清理提交 `c167d5e` | 不重复实施 |
| settings 路由去重 | 两组路由已引用同一组页面组件 | 保持 URL，除非出现明确路由问题 |
| 日志批量与脱敏 | 已有队列、`createMany` 和脱敏 | 检查可靠性边界，不再造队列 |
| 722 KB / 500 KB 包体 | 本地构建文件大小可核实，缺少页面加载实测 | 先测路由下载与执行，再决定拆包 |

另有高于目录重构的风险：`src/shared/lib/env.ts` 包含硬编码数据库连接串，本地 `dist/client` 中一个 JS 文件包含该值。这里只记录风险，不复制凭据；本地匹配不证明生产已部署，也不证明凭据仍有效。

## 执行顺序与验收

### 1. 隔离服务端配置与处理凭据风险

- 状态（2026-10-04）：代码与本地构建验收完成。`src/shared/lib/env.ts` 现在只读取显式公开的 `VITE_*` 配置；服务端必填项继续由启动校验和数据库入口负责，已移除硬编码数据库默认值。`.env.server.example` 已统一为 PostgreSQL。
- 本轮证据：3 个环境配置回归测试通过，lint、typecheck、production build 通过；重建后的 `dist/client` 不再匹配旧连接串，且未匹配 `.env` 中数据库、认证和微信密钥值。
- 待处理：凭据是否仍有效、轮换、历史清理、已发布静态资源和缓存范围，以及生产重新发布，均未在本地完成。

- 检查 `env.ts` 的所有消费者，保留页面需要的公开配置；服务端必填配置缺失时明确失败，不回退到硬编码凭据。
- 去掉数据库连接串默认值，确保客户端导入链不携带数据库、认证密钥或其他服务端配置。
- 增加一个定向回归检查；重建客户端后扫描产物，只输出匹配数量和文件位置，不输出秘密。
- 如果凭据仍有效，协调轮换并更新运行环境；评估 Git 历史、已发布静态资源和缓存中的暴露范围。

验收：配置缺失的失败行为和公开配置行为正确；新客户端产物没有原连接串或服务端秘密。代码修复、凭据轮换、重新发布分别记录状态；未轮换时不能宣称风险全部解除。

### 2. 验证真实鉴权与错误契约

- 状态（2026-10-04）：核心 ServerFn 与包装鉴权分支已完成本地行为验收。未登录统一返回 `401`，已登录但无管理员角色返回 `403`；admin sidebar 的 `ADMIN` ServerFn 已增加入口管理员鉴权。
- 本轮证据：`tests/unit/middleware.test.ts`、错误中间件和 AI ServerFn 鉴权测试共 11 项通过；仍未进行真实浏览器登录态和部署环境 HTTP 验收。

- 沿 `src/start.ts`、`authMiddleware`、`requireUser`、`requireAdmin`、`requirePermission` 和实际 ServerFn / API Route 核对保护位置。
- 为未登录、普通用户访问管理功能、合法管理员、资源越权和无效输入补最小行为测试，验证业务读写没有先于权限检查发生。
- 检查 session 缓存、角色组合和权限错误的返回契约。框架重定向、流式响应与内部错误保持各自语义。
- 对旧 `src/middleware.ts` 记录保留或删除决定；删除须另获授权，不先做无消费者的工厂化。

验收：实际入口的拒绝和允许分支可复现，敏感操作有服务端保护，错误不泄露内部信息。单测通过不替代登录态 HTTP 验收。

### 3. 收紧边界，再逐项收口 admin

- 状态（2026-10-04）：navigation 的菜单组、菜单项、角色菜单组 admin 页面和角色-菜单组分配 ServerFn 已归位；identity 的 users、account、session、verification 已迁移到 `src/modules/identity` 并注册模块；organization 的组织、成员、部门、邀请及其服务和 ServerFn 已迁移到 `src/modules/organization` 并注册模块；RBAC 的角色、权限、组织角色及其服务和 ServerFn 已迁移到 `src/modules/rbac` 并注册模块；system-config 的配置页面、运行时配置服务、ServerFn 和 hooks 已迁移到 `src/modules/system-config` 并注册模块，旧 admin 入口保留为兼容转发。
- 本轮证据：模块边界测试、模块诊断测试、类型检查和全量构建通过。identity、organization、RBAC、system-config 仍保留少量 admin 共享兼容入口。

- 区分拥有业务数据和公共能力的模块，与 dashboard / mobile / settings 等页面组织目录；不要求每个目录都注册。
- 检查实际消费者，补齐相对路径、动态导入、未注册业务代码和数据库访问别名的约束缺口；优先复用现有 TypeScript 解析能力。
- 收紧兼容入口白名单，防止跨模块访问通过换 import 写法或客户端别名绕过检查。
- 第一批优先收口已有 `navigation` 模块对应的 admin 适配层；随后核对 identity、organization、rbac 的所有权与耦合，再决定每个能力的目标位置。
- 每个切片先补行为证据，再迁移消费者，验证后提交；保持 URL、权限、数据结构和外部调用契约不变。

验收：边界测试能主动发现新增越界；迁移切片的相关测试和类型检查通过，兼容入口只做转发。跨模块事务存在时先解决契约，不用文件搬迁掩盖耦合。

### 4. 验证数据库与发布治理

- 状态（2026-10-04）：隔离 PostgreSQL 回放已完成。活动迁移从 7 个增加到 8 个，新增 AI 表迁移后全部成功应用；CI 已加入隔离 PostgreSQL 服务、schema validate、迁移契约测试和 `migrate deploy` 回放；`pnpm deploy:preflight` 成功路径通过，错误密钥和错误 health URL 的失败路径也按预期失败。
- 本轮证据：干净临时数据库的 `migrate deploy` 成功，`migrate status` 报 schema up to date；`migrate diff --from-config-datasource --to-schema` 发现历史 `zc_*` 表和 `system_config` 约束漂移。
- 当前边界：`zc_*` 表属于历史兼容数据，删除或归档涉及破坏性 schema 变更，未擅自执行。生产数据库和回滚演练仍未验证；CI 工作流已补齐但需等待远端运行结果。

- 明确 PG schema 分片、生成客户端和有效迁移目录，检查干净 checkout 能否按记录的命令完成生成、检查和构建。
- 在隔离的临时数据库回放 PG 迁移并与合并 schema 比较；迁移状态正常不等于没有 schema drift。
- 检验 CI 实际启动顺序、依赖安装、生成步骤及必要环境条件；工作流现在使用隔离 PostgreSQL 服务执行 schema validate、迁移契约测试和迁移回放。本地 `pnpm check` 通过不等于远端 CI 已通过。
- 检查 `deploy:preflight` 的失败分支、健康检查响应和超时；仅存在构建文件不证明产物属于待发布提交。
- 旧 SQLite 迁移先确认用途与归档方案，再决定是否删除；发布回滚和数据库恢复分开设计。

验收：干净 checkout 可复现，迁移回放与 schema 一致；preflight 对缺配置、缺产物、迁移异常和错误健康响应正确失败。外部数据库、CI、部署与回滚演练分别给证据。

### 5. 用测量决定性能与日志改动

- 状态（2026-10-04）：完成第一轮本地构建与请求基线，并收紧日志队列。日志队列现在有 5000 条上限，数据库写入失败时保留待刷批次，服务关闭时执行 flush；新增 Playwright Chromium 浏览器基线。
- 本轮证据：production preview 下 `/sign-in` 导航耗时 266.6 ms、FCP 280 ms；`/admin/users` 和 `/admin/ai-chat` 已测到未登录重定向，导航耗时分别为 113.7 ms 和 214.6 ms。种子管理员登录请求返回 401，因此尚未取得真实登录态管理列表和 AI 会话瀑布；服务日志仍观察到约 213～350 ms 的慢查询样本。
- 处理决定：先保留现有拆包和慢查询阈值，不凭静态文件大小直接改配置；下一轮对登录、管理列表和 AI 会话做带浏览器瀑布的对比。

- 测登录、管理列表、AI 会话三条核心路径的请求瀑布、压缩传输量、加载时间与渲染行为，并保留相同条件下的前后对比。当前已完成登录页和未登录重定向测量，登录态测量等待一次性管理员账户。
- 只有确认不需要首屏加载的依赖才延迟加载；不把改警告阈值或增加 `manualChunks` 当成性能成果。
- 针对现有日志队列检查积压上限、失败处理、退出时刷新和审计记录可靠性；先复现问题再修改。
- UI 组件按真实消费者评估，不按低频标签统一删除；移动端补关键滚动、弹窗和错误态验收。

验收：改动有可重复的性能收益，核心交互和可访问性不回退；日志失败行为与可靠性限制明确记录。

## 执行边界与交付

- 本次提交包含 CI 迁移回放门禁和路线状态更新；不重写专家报告，不执行生产数据库清理或回滚。
- 后续普通应用修复按已授权范围继续；大范围移动、共享契约或数据库结构变更、根配置与 CI 变更、凭据轮换、历史重写和部署，需要明确覆盖对应操作的授权。
- 不新增框架、依赖或通用脚手架；若已有实现足够，只补缺口与验证。
- 每步记录修改、运行检查、结果和未验证项；不把历史测试结果当成本轮验证，不把代码提交当成生产验收。
- 路线状态随实际交付更新：第 1～4 步的本地代码与 CI 证据已收口；organization、RBAC 和 system-config 第一切片已完成；第 5 步已于 2026-12-02 补充本地真实登录态端到端与壁钟加载采样（见 `docs/baselines/2026-12-02-browser-performance.md`），仍缺生产环境实测数据。

## 历史 `zc_*` 兼容表治理评估（2026-12-02，只评估不删表）

1. **当前核对范围**：`db/prisma/migrations_pg/20260210012816_init_pg/migration.sql` 中历史遗留了 13 张 `zc_*` 表：`zc_user_profile`、`zc_reading`、`zc_points_history`、`zc_balance_history`、`zc_referral`、`zc_share_link`、`zc_share_return`、`zc_share_action`、`zc_rebate_ledger`、`zc_withdraw_request`、`zc_tarot_card`、`zc_ai_cache`、`zc_config`。
2. **代码与 Schema 引用核查**：当前 `src/` 与 `db/prisma/schema/*.prisma.part` 中已无任何 `zc_*` 表引用（`zc_config` 已于历史迁移中过渡到 `system_config`）。
3. **非破坏性处置建议（下线前必做）**：
   - 在目标 PostgreSQL 实例先执行只读行数盘点，确认各表是否仍有历史业务数据：
     ```sql
     SELECT relname AS table_name, n_live_tup AS approx_rows
     FROM pg_stat_user_tables
     WHERE relname LIKE 'zc\_%' ESCAPE '\'
     ORDER BY relname;
     ```
   - 若确认需保留历史归档，先使用 `pg_dump -t 'zc_*'` 单独导出备份。
   - 待生产管理员确认零读取且备份完成后，再通过单独授权的新增 Prisma 迁移执行 `DROP TABLE IF EXISTS ...`，不在常规功能迭代中顺带删表。
