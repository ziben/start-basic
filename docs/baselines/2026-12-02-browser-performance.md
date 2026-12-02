# 浏览器端到端与登录态性能基线（2026-12-02）

- 环境：`bun run server.ts`（`http://localhost:3000`，连接本地 PostgreSQL `127.0.0.1:39341`，`12` 个迁移已应用，`dist/` 为本轮生产构建产物）
- 测试账号：临时注册普通用户（测试完成后已从本地库级联清理）

## 一、登录态端到端功能验收

| 路由 / 流程 | 验证动作 | 结果 |
| --- | --- | --- |
| `/sign-up` -> `/sign-in` | 注册新账号、登录并跳转工作台 | 通过 |
| `/dashboard` | 验证真实汇总卡片、Tabs 水平顶置布局、切换「趋势分析」「最近报告」 | 通过（初测发现 `Tabs orientation='vertical'` 导致左右挤压，已修复并复测通过） |
| `/settings/account` | 修改出生日期保存并整页刷新，校验值保留 | 通过 |
| `/settings/notifications` | 修改通知类型与邮件开关保存并整页刷新，校验状态保留 | 通过 |
| `/settings/display` | 勾选侧边栏项目保存并整页刷新，校验状态保留 | 通过 |
| `/help-center` | 验证帮助中心首页与关键词检索过滤（无 ComingSoon） | 通过 |
| `/health/persons` | 新建人员、编辑备注并校验列表刷新 | 通过 |
| `/health/reports/new` | 粘贴 CSV 指标、解析预览、确认入库并跳转详情 | 通过（初测发现 `reports.tsx` 遮蔽子路由，拆分为布局 `<Outlet />` + `reports/index.tsx` 后复测通过） |
| `/health/reports/$reportId` | 核对汇总卡片（2 总 / 1 正常 / 1 异常）、修正指标后核对汇总刷新（0 异常） | 通过 |
| `/health/reports` | 核对新入库报告状态与异常计数 | 通过 |
| `/health/compare` | 切换「多期指标趋势」核对人员、指标与数据点渲染 | 通过 |
| `/admin/dashboard`（普通用户） | 访问管理后台路由校验越权拦截 | 通过（重定向至 `/403`） |

## 二、页面加载耗时采样（壁钟耗时：导航发起至页面主内容就绪）

| 路由 | HTTP 状态 | 壁钟耗时 (ms) | 说明 |
| --- | --- | --- | --- |
| `/dashboard` | 200 | 403 / 594 | 初测 / 修复 Tabs 后复测 |
| `/settings/account` | 200 | 409 | 含偏好拉取 |
| `/settings/notifications` | 200 | 443 | 含偏好拉取 |
| `/settings/display` | 200 | 433 | 含偏好拉取 |
| `/help-center` | 200 | 515 | 静态指引与 FAQ |
| `/health/persons` | 200 | 515 | 含人员列表查询 |
| `/health/reports/new` | 200 | 973 | 含人员下拉加载 |
| `/health/reports` | 200 | 1138 / 1382 | 含报告分页与异常聚合 |
| `/health/compare` | 200 | 824 / 815 | 含 Recharts 图表模块 |
| `/admin/dashboard` -> `/403` | 200 | 814 | 普通用户越权重定向 |

> 注：内置浏览器沙箱未开放 `page.evaluate`，未能直接读取 `window.performance` 的 FCP / `transferSize` 字段；无任何 console error 与非预期 4xx/5xx 响应（仅跨页跳转取消在途 `POST /api/metrics` 时出现浏览器标准 `net::ERR_ABORTED`）。
