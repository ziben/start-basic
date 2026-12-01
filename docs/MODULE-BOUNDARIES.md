# Module Boundaries

This project uses `src/modules` as the explicit capability registry. Each business module splits its metadata from runtime code:

- `manifest.ts` (**client-safe**): declares `key`, `version`, `dependencies`, `featureFlag`, `routePrefixes`, `ownedTables`, `configKeys`, `navigation`, `exports`, and `betterAuth` plugin IDs. Aggregated by `src/modules/manifests.ts` to drive `moduleDiagnostics`, `adminNavigationGroups`, runtime feature flags, and `TABLE_OWNER` in tests.
- `module.ts` (**server/runtime**): reuses `manifest` and attaches server `exports`, Better Auth plugin factories, and optional `setup(ctx)` lifecycle hooks, then registers into `src/modules/index.ts`.
- `client.ts` / `index.ts` (**client-safe**): exposes only browser-safe hooks, components, or client plugin builders (`src/modules/client-plugins.ts`).

## Current Modules

| Module          | Dependencies                         | Exports                                         | Page Entry                              |
| --------------- | ------------------------------------ | ----------------------------------------------- | --------------------------------------- |
| `auth`          | none                                 | `runtime.auth`, `runtime.getAuth`               | sign-in, session, RBAC gates            |
| `payment`       | `auth`                               | payment order services, payment events          | `/admin/payment/orders`, payment APIs   |
| `health`        | `auth`                               | `HealthPersonService`, `HealthReportService`    | `/health/*`                             |
| `audit`         | `auth`                               | `LogService`, `writeAuditLog`, `writeSystemLog` | `/admin/log`                            |
| `navigation`    | `auth`                               | `NavGroupService`, `NavItemService`             | `/admin/navigation`, sidebar data       |
| `identity`      | `auth`                               | admin identity pages                            | `/admin/users`, `/admin/session`, account |
| `organization`  | `auth`, `identity`                   | org/department/member/invitation services       | `/admin/organization*`                  |
| `rbac`          | `auth`, `navigation`, `organization` | role/permission services, RBAC server fns       | `/admin/rbac*`, system/org roles        |
| `system-config` | `auth`                               | `RuntimeConfigService`                          | `/admin/system-config`                  |
| `question-bank` | `auth`                               | `QuestionBankService`                           | `/question-bank`                        |

## Page-Organization Directories (unregistered)

`src/modules` also contains page-organization directories that are NOT capability modules. They must stay in the allowlist checked by `module-boundaries.test.ts`:

| Directory   | Reason                                                                        |
| ----------- | ----------------------------------------------------------------------------- |
| `admin`     | 旧管理端兼容层：仅转发到 payment/audit/navigation 等真实实现（转发-only）        |
| `dashboard` | 仪表盘展示组件目录，不含数据访问                                                |
| `mobile`    | 移动端页面组织目录，复用 Web 路由                                               |
| `settings`  | 设置页面组织目录                                                                |

## Rules

- Registered module sources must only import their own module, root `src/modules/*.ts` infrastructure (`events`, `manifests`, `module-flags`, `client-plugins`, `index`), `src/shared/*`, or declared `dependencies`. No compatibility bypass allowlist is permitted.
- `manifest.ts` and root `src/modules/<key>/index.ts` must stay free of server-only or Prisma service imports.
- Cross-module runtime decoupling uses typed `appEventBus` (`src/modules/events.ts`), where `AppEvents` supports module declaration merging and listener errors are isolated via `Promise.allSettled`.
- Optional business modules (`payment`, `health`, `question-bank`) declare `featureFlag` in `manifest.ts` (`src/modules/module-flags.ts`) to gate sidebar items and server/API entrypoints.
- Database access is only allowed in the data layer (`shared/`, `services/`, or `server-fns/`). Table ownership is declared in `manifest.ts` (`ownedTables`) and verified by `module-boundaries.test.ts`.

## Scaffolding a New Module

```powershell
pnpm module:new my-feature --title 我的功能 --feature-flag --with-schema
```

## Verification

```powershell
pnpm vitest run src/core/module-registry.test.ts src/modules/index.test.ts src/modules/module-diagnostics.test.ts src/modules/module-boundaries.test.ts src/modules/module-flags.test.ts
```
