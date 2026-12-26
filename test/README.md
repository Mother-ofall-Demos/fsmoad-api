# Test conventions

File-specific tests live beside their source files. Keep the complete source basename,
including role suffixes such as `.vo`, `.entity`, `.config`, or `.repository`:

```text
src/domain/value-objects/
├── id.vo.ts
├── id.vo.unit.test.ts
└── application/
    ├── name.vo.ts
    └── name.vo.unit.test.ts
src/domain/entities/application/
├── application.entity.ts
└── application.entity.unit.test.ts
src/infrastructure/db/repositories/
├── sequelize-applications.repository.ts
└── sequelize-applications.repository.integration.test.ts
scripts/eslint/
├── eslint.architecture.config.js
└── eslint.architecture.config.integration.test.ts
```

Every test must be inside a `describe` block, including API, integration, skipped, and
parameterized tests. Use nested `describe` blocks to group related behavior within a suite.

| Kind                        | Placement                                                 | Responsibility                                                              |
| --------------------------- | --------------------------------------------------------- | --------------------------------------------------------------------------- |
| `unit`                      | `<source-basename>.unit.test.ts` beside its source        | Behavior of real collaborators with mocked boundary ports                   |
| `integration`               | `<source-basename>.integration.test.ts` beside its source | Wiring, lifecycle, subprocesses, and component interactions                 |
| `api`                       | `test/api/**/*.api.test.ts`                               | HTTP behavior through the application plugin stack using Fastify `inject()` |
| Cross-component integration | `test/integration/**/*.integration.test.ts`               | Scenarios spanning several sources, such as the live PostgreSQL lifecycle   |
| Shared helpers              | `test/helpers/**/*.helper.ts`                             | Reusable setup, including `buildTestApp()`                                  |

Organize shared helpers by responsibility:

| Directory                    | Responsibility                                               |
| ---------------------------- | ------------------------------------------------------------ |
| `test/helpers/factories/`    | Entity, property, record, and statistics factories           |
| `test/helpers/repositories/` | Repository port mocks                                        |
| `test/helpers/services/`     | Service port mocks                                           |
| `test/helpers/database/`     | Database lifecycle, transaction, and Sequelize helpers       |
| `test/helpers/filesystem/`   | Temporary directories and filesystem cleanup                 |
| `test/helpers/http/`         | Application setup, API assertions, and Fastify helpers       |
| `test/helpers/fixtures/`     | Shared setups combining entities and dependencies            |
| `test/helpers/concurrency/`  | Synchronization helpers                                      |
| `test/helpers/tooling/`      | Test support for lint rules and repository tooling           |
| `test/helpers/shared/`       | Typed building blocks, handler wiring, and fixture lifecycle |

Reuse shared factories for application records/entities (`factories/application.helper.ts`), application
tokens (`factories/application-token.helper.ts`), repository mocks (`repositories/*.helper.ts`), disk-space
mocks (`services/disk-space.helper.ts`), and Fastify replies (`http/fastify.helper.ts`). Each factory call creates fresh objects and mocks;
configure method results or implementations in the suite that needs them. Export setup functions
from helpers, grouping handler fixtures under `fixtures/<feature>/`, service fixtures under
`fixtures/services/`, and hook/parser fixtures under `http/hooks/` and `http/parsers/`.
Reuse common dependency builders within each group. Each setup call must create fresh entities
and mocks; keep scenario inputs and expected response values in the tests. Use mock
factories in unit tests; API suites continue to use the real adapters.
Integration suites also use real adapters. Export their setup from `fixtures/integration/`,
reusing entity factories and smaller fixture builders within that directory. Use
`database/integration-app.helper.ts` to own each case's private PostgreSQL schema, application
pools, and storage cleanup. Suites with common setup can register a fresh fixture with
`shared/integration-fixture.helper.ts` and read it inside each test. Keep migration limits,
isolation levels, scenario inputs, and expected results explicit in the cases that need them.
Use `filesystem/temporary-directory.helper.ts` for temporary directories,
`http/app-fixture.helper.ts` for an application without a live test database, and
`database/wait-for-blocker.helper.ts` to synchronize PostgreSQL lock contention. Parser
integration fixtures share the multipart and Fastify builders under `http/parsers/`;
repository-tooling setup belongs under `tooling/`.
Keep one mock repository factory per helper file, named after its repository, such as
`repositories/applications.helper.ts` or `repositories/request-logs.helper.ts`.
Build boundary mocks with `shared/mock-port.helper.ts`; its descriptor requires every method
of the port and each invocation creates independent mocks. Reuse service factories for clocks,
generators, locks, and health probes, and feature dependency builders for files, uploads,
workspaces, quota allocation, and auditing. Keep factory-specific defaults in their named
factories, with shared metadata and relation conversion in `factories/`.
API suites share response assertions and real application-token setup through `http/api.helper.ts`.
Use `http/api-app.helper.ts` for application/database lifecycle and `fixtures/api.helper.ts`
to seed only the applications, workspaces, files, or upload parts required by an endpoint.
Handler suites that update applications share entity, repository, and clock setup through
`fixtures/application-update.helper.ts`.
Quota handler suites share transaction port doubles (`database/db-transaction.helper.ts`) and a real
`SystemQuotaService` backed by a mocked `DiskSpacePort` (`fixtures/system-quota.helper.ts`).
Naming services, DTO functions, health services, audit command handlers, parsers, and other
internal collaborators also run for real. Never replace them with module mocks or spies.
Use real Awilix scopes in hook tests; disposal callbacks can model resource cleanup.
Label each test with ARRANGE, ACT and ASSERT comments. Prefer returned values and domain
state. Boundary-write assertions are appropriate when persistence, cleanup or logging is the
observable effect; avoid redundant assertions on internal method calls.

Assert an object's expected state in one assertion instead of checking each property with
separate `expect` calls. Use `toEqual` or `toStrictEqual` for complete result objects, and
`toMatchObject` for an entity's public state or a deliberately partial contract. Reserve
`expect.objectContaining` for partial values embedded in mock-call or collection-membership
matchers, where a direct object matcher is unavailable.
Reuse an existing expected object when it describes the full state being checked. Keep
separate assertions for distinct contracts such as instance types, stream identity, and
defensive copies; combine state checks only when no action or mutation separates them.

Only cross-component scenarios belong under `test/integration`; tests of a specific file
belong beside that file. Architecture import-policy tests live beside
`scripts/eslint/eslint.architecture.config.js` and run with the integration project.
Pure HTTP query parsing is unit-tested beside `src/api/schemas/*.schema.ts`. Cross-component
auditing, error handling, request validation, and response serialization scenarios through
Fastify live under `test/integration/http`.

Endpoint API suites use `describe('/path')` and exactly one case titled `200 - Success`.
Use ARRANGE, ACT, and ASSERT comments to separate fixture setup, one `app.inject()` request,
and response assertions. The shared lifecycle helper provides a fresh application in
`beforeEach` and closes it in `afterEach`. Seed prerequisites directly through real repositories
and storage helpers; do not call other endpoints to arrange data or verify persistence afterward.
Assert the complete JSON body in one assertion and verify relevant response headers.
Successful no-content endpoints retain their actual `204` status assertion while using the
same case title. Cover detailed validation, authentication, quotas, concurrency, persistence,
and lifecycle behavior in unit or integration tests.

Endpoint API tests exercise the real Fastify plugins, Awilix scopes, use cases, Sequelize
repositories/mappers, PostgreSQL transactions and advisory locks, token validation, Zod validation,
and response serialization. Do not replace these with in-memory repositories or use-case doubles.
All API suites use `buildTestApp()` from `test/helpers/http/app.helper.ts`. It calls the production
`buildApp()` and awaits readiness; never import the listening `server.ts` entry point.

`ApiTestDatabase` handles only database lifecycle: it creates a unique `files_api_test_<uuid>`
schema, replays production `.ts` migrations in filename order, opens schema-bound connections,
clears the schema's tables, and drops the schema/closes its lifecycle pool after the suite.
Keep repository operations and domain fixtures out of this helper. Arrange data and read back
persisted effects through the real repositories resolved from `app.diContainer.cradle`.
For API cases that need existing usage, `setApplicationAccounting()` in `api.helper.ts`
seeds counters through the real application model in the private test schema. Creation requires
empty counters and no upload API exists yet; this fixture is never used in a request handler.
The shared builder accepts `{ database, environment, serverOptions, routes }`. It supplies isolated
test configuration and temporary storage, and changes only the DI database factory to another real
Sequelize pool using the supplied database's schema. Database-free HTTP tests omit `database`;
attempting SQL without it fails explicitly rather than using default connection settings.
Fixture routes are optional and register before readiness, so endpoint tests do not inherit
synthetic routes. Endpoint-specific quotas/body limits belong in the suite's `environment`
options, while shared administrator headers and database disconnection are exported by the helper.
Fixture writes and read-back queries run outside request transactions. Fixture writes commit
before injection; read-back queries run after the request completes. A fixture-only rollback
transaction cannot isolate requests executed on another connection.

Before each test, `clear()` discovers and truncates all tables in the private schema together,
respecting foreign keys without cascading into other schemas. Close the app after each test;
its DI disposer closes its pool and its close hook
removes the temporary storage directory. After the suite, drop its private schema and close the
lifecycle pool. Keep API/database files sequential, and never use `it.concurrent` or
`describe.concurrent` against shared fixtures. Separate schemas protect rows, but PostgreSQL's
storage advisory lock still has a database-wide key.

Storage tests use the real `SystemQuotaService` and `LocalDiskSpaceService` with a temporary
directory and a small configured `STORAGE_QUOTA`. Detailed quota, BIGINT, and persistence-failure
behavior belongs in unit/integration tests. Integration cases testing an unavailable database
close the real application's pool rather than throwing from a fake repository.

Authentication uses actual bearer tokens: the configured admin token, or credentials generated
by `ApplicationTokenService` with real binary digests inserted into PostgreSQL. Missing-credential,
application-versus-admin authorization, and detailed credential validation cases belong in
unit/integration tests.
Cookie/session and CSRF packages are installed but their plugins are not registered;
there is no login or CSRF-token helper to copy from the reference project.

There are currently no outbound HTTP adapters. Add MSW (`msw/node`) when one is introduced,
retaining its real client and mapping code. Start interception before tests with
`onUnhandledRequest: 'error'`, reset handlers after each test, and close after the file. Handler
factories should return upstream wire shapes and capture method/path/query/headers/body so tests
can assert transformations and required/forbidden calls. Do not install synthetic upstream routes
or add unused handler dependencies merely to mirror another project's inventory.

The schema/error/result HTTP integration files use the same builder and register small test-only routes
to check shared Fastify infrastructure without database access. Define these routes locally in the
test that needs them and pass them through the builder's `routes` option. There is no shared catalog
of synthetic endpoints. These files do not establish endpoint persistence.
Injection does not verify listening sockets, TLS, reverse proxies, browser CORS/cookie policy,
or compatibility with a deployed upstream.

## Unit coverage and enforcement

Entity fixtures belong in `test/helpers/factories/*.helper.ts`. Use `createApplication`, `createFile`,
`createWorkspace`, and the other entity factories with overrides when arranging tests. Each
entity helper also exports `create<Entity>Properties` for tests that exercise `Entity.from`
directly, and record factories supply persistence/schema inputs. Export handler setup from
`test/helpers/fixtures/`, and call `Entity.create` or `Entity.from` directly when that method is
the behavior under test.

The unit rules in [testing-strategy.md](../testing-strategy.md) govern these suites.
`npm run test:unit` uses `vitest.unit.config.ts` and enforces **100% statements, branches,
functions and lines for each eligible file**, including files not imported by any test.
Only `.unit.test.ts` suites run. Integration and API execution cannot satisfy the unit gate.
The report is written to `coverage/unit/index.html` and `coverage/unit/lcov.info`.
`vitest.config.ts` remains the configuration for the other test projects.

Unit coverage includes domain entities, value objects, schemas, errors, application services,
use cases, DTOs, pure mappers, error translation helpers, parsing policy and other pure helpers.
Every value object and entity has a colocated suite. Pure delegation may be exempt under the
strategy's three conditions; existing direct delegation tests can remain when useful.
Type-only contracts have no executable code, so V8 omits their empty records.

Adapters are outside the unit denominator: Sequelize connections, repositories, SQL queries,
constraints, transaction/pagination adapters, database locks/health checks, filesystem storage,
filesystem health/disk measurement, and the file log transport. Their old unit suites used
mocked Sequelize or filesystem APIs and have been removed because the strategy prohibits
those tests. Existing integration/API suites are responsible for these adapters against real
infrastructure. Pure mappers and the foreign-key error classifier remain unit-tested.
Do not add adapter tests with fake infrastructure to increase the unit coverage percentage.
The unit command does not run integration or API projects.

The shared exclusions in `vitest.config.ts` still cover framework route/plugin registration,
DI wiring, route schemas/prefixes, configuration, Sequelize models, migrations, seeds, tests
and helpers. Unit-specific exclusions are explicit in `vitest.unit.config.ts`; total/API
coverage keeps its existing scope. The 100% threshold is never disabled or lowered for units.

### Unit-testing debt register

These are existing legacy modules under the strategy's non-injectable dependency definition;
they are excluded explicitly, rather than tested by replacing their own implementation:

| Debt     | Files                                                                   | Reason and follow-up                                                                                                                                                                                                                                                           |
| -------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| UNIT-001 | `src/app.ts`, `src/build-app.ts`                                        | Construct Fastify plugins and configuration directly. The real builder/plugin stack runs in API suites. Keep branching policy in independently testable collaborators when changing this bootstrap code.                                                                       |
| UNIT-002 | `src/server.ts`                                                         | Constructs the application at import time, maintains process-global startup/shutdown promises and installs signal handlers. Real listening/signal/error-path verification remains integration debt; extract lifecycle policy behind process/network ports before extending it. |
| UNIT-003 | `src/config/integrations/database/data.database.integrations.config.ts` | Loads dotenv/process configuration directly and belongs to the existing configuration exclusion. Its real configuration integration suite remains; do not mock dotenv to claim unit coverage.                                                                                  |

These exceptions do not apply to new logic. Keep new pure policy inside the unit gate and
record any remaining legacy scenario when that code is next changed. Adapter behavior,
including filesystem/disk and file-log failure paths formerly simulated by unit doubles,
requires real-infrastructure coverage at integration level; it is not established by this
unit report.

`npm run lint` enforces `describe` blocks, colocated filenames, and a unit suite for every
value object and entity. Fastify autoload selects production plugin/route suffixes and never
loads colocated unit suites.

## Running tests

Use Node 24 from the repository's `.nvmrc` (`nvm use`).

```sh
npm test
npm run test:unit
npm run test:integration
npm run test:api
npm run test:api:watch
npm run test:api:coverage
npm run test:integration -- scripts/eslint/eslint.architecture.config.integration.test.ts
npm run test:api -- test/api/routes/applications.api.test.ts
npm run test:watch
npm run test:coverage
npm run validate
```

For a focused unit run without the repository-wide coverage gate:

```sh
npx vitest run --config vitest.unit.config.ts --project unit src/domain/value-objects/id.vo.unit.test.ts
```

`npm run validate` runs type checking, lint, formatting, and all three test projects, including
the unit coverage gate.

## PostgreSQL setup

Only unit tests and database-free component tests run without PostgreSQL. `npm test`,
`npm run test:api`, full coverage, `npm run test:integration`, and `npm run validate` require a
dedicated PostgreSQL 16 database. They never start an API network listener.

From the repository root, with Docker Desktop running:

```sh
nvm use
npm ci
cp .env.test.example .env.test
npm run db:test:up
npm run test:api
npm run test:api -- test/api/routes/applications.api.test.ts
npm test
npm run db:test:stop
```

The separate `docker-compose.test.yml` publishes PostgreSQL on `127.0.0.1:5435`, uses disposable
storage, and waits for readiness. It does not load the development `.env` or seed demo data.
API migrations run automatically in each private schema; do not run `db:migrate` or demo seeds
against the development database to prepare these tests. Changing the test port requires changing
both this Compose file and the test URL.

`ApiTestDatabase` reads only `APPLICATIONS_TEST_DATABASE_URL` from the process environment or
root `.env.test`, with the process environment taking priority. It ignores the normal `.env` and
`POSTGRES_*` settings. A missing URL fails with setup instructions; it never silently skips database
tests. Before connecting or cleaning, the helper requires a PostgreSQL URL whose database name
contains `test`. This name check is a guard, not proof of ownership: use a disposable database
whose role can create/drop schemas. SQL runs with a private `search_path` without `public`
fallback. No generic application configuration loader needs changing because `buildApp` accepts
the complete validated test configuration before any plugins initialize.

If tests report connection refused, start/wait for the test service and check the URL/port. A
missing table usually means a migration or schema connection mismatch. Close every app before
dropping its schema. Do not run a second database suite or reset tool against the same database
while a run is active. `test:api:watch` follows the same lifecycle on every rerun.

GitHub Actions (`.github/workflows/test.yml`) first runs static checks and the unchanged unit
coverage gate without a database. Its second job provisions PostgreSQL 16, supplies the explicit
test URL, runs integration and API suites sequentially (including automatic schema migrations),
and uploads separate unit/API coverage artifacts.

## PostgreSQL adapter integration

Repository and transaction adapters are not unit-tested with Sequelize doubles. The separate
integration and API projects verify the assembled application, persistence and HTTP behavior
against real infrastructure. Application unit tests mock repository and transaction **ports**,
while running internal collaborators for real.

The PostgreSQL suites under `test/integration/infrastructure/db/postgres/` and the colocated
repository and transaction suites use `ApiTestDatabase`. The helper resolves the dedicated test
URL from the process environment or `.env.test`, validates the database name, and creates a private
schema using production migrations. Missing configuration or unavailable infrastructure fails the
suite with setup instructions; database cases never silently skip.

`createIntegrationApp(context, options)` owns one private schema, real application pools, and
isolated temporary storage for a case. Its `createApp()` opens another independent application pool
against that schema when a concurrency scenario needs multiple servers. Cleanup closes every app
before dropping the schema. `throughMigration` supports migration/seed undo tests;
`isolationLevel` configures the real pools to check transaction isolation overrides.

The quota suite uses the real `SystemQuotaService` and filesystem disk measurement with a small
configured `STORAGE_QUOTA`. Independent pools verify that creators wait through another
transaction's commit/rollback before reading allocations. A PostgreSQL blocker query observes lock
contention before the owning transaction is released. The suite also checks retained/suspended
allocations, live counters, and aggregate precision beyond PostgreSQL BIGINT.

Transaction tests write actual rows, read them inside and outside the transaction, and verify
commit, rollback, nested failures, commit-time constraint errors, and independent concurrent
transactions. Repositories run against real Sequelize models and constraints. Clocks, generators,
repositories, and transaction runners are never replaced in integration suites. Filesystem and
CLI/configuration suites likewise use actual files, processes, and production implementations.
Pure token/digest validation and defensive-copy cases remain in unit suites; integration cases
verify binary credentials through PostgreSQL persistence and real token validation.

```sh
npm run db:test:up
npm run test:integration
npm run test:integration -- test/integration/infrastructure/db/postgres
```

Integration cases use ARRANGE/ACT/ASSERT comments and prefer persisted state read back through
real repositories. The suites cover migrations and seed undo, tenant isolation, constraints,
transaction rollback, row/advisory locks, cascades, mapping precision, and filesystem publication
and cleanup. They never read the development `.env` database credentials.

To inspect integration-only coverage without applying the combined project's 100% threshold:

```sh
npm run test:integration -- --coverage --coverage.thresholds.100=false --coverage.thresholds.perFile=false --coverage.reportsDirectory=coverage/integration
```

This report measures only integration execution. It does not replace the unit coverage gate or
the combined coverage report, and integration tests should not duplicate unit business cases
merely to increase it.
