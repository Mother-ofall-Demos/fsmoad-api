# FSMOAD Api (Files API)

FSMOAD Api (Files API) is a file storage and delivery service built with Node.js, TypeScript, Fastify, and
PostgreSQL. It provides application and workspace management, file uploads and downloads, upload
sessions, storage quotas, and request/response auditing through an HTTP API. File contents are
stored on the local filesystem; metadata is stored in PostgreSQL.

The system is created, owned, and maintained by
[Mother ofall Demos](https://motherofalldemos.net).

## API documentation

Use the published [OpenAPI / Swagger documentation](https://api.demo.fsmoad.com/documentation)
for the available endpoints, authentication requirements, request schemas, and responses.

Each running instance can expose the same documentation at these paths:

| Path                  | Content                        |
| --------------------- | ------------------------------ |
| `/documentation`      | Interactive Swagger UI.        |
| `/documentation/json` | OpenAPI specification in JSON. |
| `/documentation/yaml` | OpenAPI specification in YAML. |

For the default local setup, open [http://localhost:8080/documentation](http://localhost:8080/documentation).
Set `SWAGGER_ENABLED=true` to expose these routes. The supplied `.env.example` enables them;
without that setting they are disabled. `SWAGGER_ROUTE_PREFIX` changes their base path.

In Swagger UI, use **Authorize** and enter the token value without the `Bearer` prefix:
`adminToken` takes the configured `ADMIN_AUTH_TOKEN`, and `applicationToken` takes an application
token issued through the administration API. Operation details and permissions are documented there.

## Requirements

- Git.
- Node.js **24.14.1**, pinned in [.nvmrc](.nvmrc) and [Dockerfile](Dockerfile).
- npm **10 or 11**, as specified in [package.json](package.json).
- PostgreSQL **16** for the supplied database setup, or access to a provisioned PostgreSQL database.
- Docker Engine with Docker Compose v2 for the Compose deployment and the supplied development/test
  database services.

Run the commands below from the repository root. The shell examples use POSIX syntax. The `nvm`
commands are optional if you have already installed the pinned Node.js version.

Node.js executes the TypeScript source directly. There is no build step or compiled JavaScript
bundle; `npm run tsc` checks types without emitting files.

## Initial setup

These steps prepare the checkout for either production deployment method or local development:

```sh
git clone https://github.com/Mother-ofall-Demos/files-api.git fsmoad-api
cd fsmoad-api
nvm install
nvm use
npm ci --include=dev
cp .env.example .env
npm run generate:token:admin
```

Copy the token printed by the last command into `ADMIN_AUTH_TOKEN` in `.env`, replacing the
placeholder. The generator prints a token; it does not edit the file. On an existing checkout,
retain your current `.env` and merge any new settings from [.env.example](.env.example).

Edit `.env` before continuing:

- Set `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, and `POSTGRES_DB`
  for the intended database. Use a deployment-specific password for production.
- Set `CORS_ORIGINS` to the browser origins that will access the API.
- Review storage paths, capacity limits, HTTP settings, and documentation exposure for your environment.

`.env` is ignored by Git and excluded from the Docker build context. Process environment variables
override values in the API's `.env`, which is read from the working directory. Restart the server
after changing configuration.

The installation includes development dependencies because the database CLI and verification tools
are development dependencies. It also runs the Husky setup script; the repository's pre-push hook
runs `npm run validate`.

## Production deployment

Complete the initial setup, then choose one of the following methods. Set `NODE_ENV=production`
in the deployment's `.env` and replace `POSTGRES_PASSWORD=change-me`: both API startup and the
migration CLI reject that password in production. Keep the generated administrator token private.

Migrations are a separate deployment step. Neither server startup nor Docker Compose applies them
automatically. Apply migrations before starting the API for a new installation and before serving
a release that requires schema changes. Seeders are separate and are not required to start the API.

### Native Node.js

1. Provision PostgreSQL and configure the connection in `.env`. To use the supplied PostgreSQL
   service instead, keep `POSTGRES_HOST=localhost` and start it with:

    ```sh
    docker compose -f docker-compose.yml up -d --wait main_file_api_db
    ```

2. Once PostgreSQL is accepting connections, apply migrations:

    ```sh
    NODE_ENV=production npm run db:migrate
    ```

3. Configure `STORAGE_PATH` and `LOG_DIRECTORY` as persistent directories writable by the OS user
   running the API. Relative paths resolve from the process's working directory.

4. Start the server:

    ```sh
    npm run server:prod
    ```

`server:prod` explicitly sets `NODE_ENV=production` and starts without watch mode. Deploy the source
and package manifests, including `src/` and `tsconfig.json`, with their locked dependencies.
Run the process under your host's service manager to manage restarts and startup after reboot;
set its working directory to the deployment root. `SIGINT` and `SIGTERM` trigger graceful shutdown.

### Docker Compose

The supplied [docker-compose.yml](docker-compose.yml) runs the `files_api` service alongside the
`main_file_api_db` PostgreSQL service. The API image runs `npm run server:prod` as the unprivileged
`node` user and includes a readiness health check.

1. Configure `.env` as described above. Keep `POSTGRES_HOST=localhost` and set `POSTGRES_PORT` to
   the database's published host port, because migrations in this workflow run from the host.
   Compose overrides the API container's database address to `main_file_api_db:5432`.

2. Start PostgreSQL and apply migrations using the checkout's installed CLI:

    ```sh
    docker compose -f docker-compose.yml up -d --wait main_file_api_db
    NODE_ENV=production npm run db:migrate
    ```

3. Build and start the stack in the foreground:

    ```sh
    npm run docker:up -- --build
    ```

    Or start it in the background and wait for service health checks:

    ```sh
    npm run docker:up:bg -- --build --wait
    ```

Use `--build` when deploying source or dependency changes; the npm scripts alone do not request
an image rebuild. The runtime image installs only production dependencies, so `db:migrate` is
not available inside the running API container.

Compose overrides `NODE_ENV=production`, `SERVER_HOST=0.0.0.0`, and the internal HTTP port to
`8080`. `SERVER_PORT` in `.env` selects the published host port. PostgreSQL similarly listens on
`5432` internally while `POSTGRES_PORT` selects its published host port.

The stack persists data in three named volumes:

| Volume             | Data                                   |
| ------------------ | -------------------------------------- |
| `file_api_db`      | PostgreSQL data.                       |
| `file_api_storage` | File contents and upload staging data. |
| `file_api_logs`    | Application log files.                 |

Compose fixes the container storage and log paths to the mounted volumes, overriding `.env` values
for `STORAGE_PATH` and `LOG_DIRECTORY`. New volumes inherit the image's directory ownership;
reused storage/log volumes or bind mounts must be writable by UID/GID `1000:1000`.

To inspect or stop the stack:

```sh
docker compose -f docker-compose.yml ps
docker compose -f docker-compose.yml logs -f files_api
npm run docker:stop
```

`npm run docker:stop` stops services without removing containers. `npm run docker:down` removes
the Compose containers and network while retaining named volumes. Both services use
`restart: unless-stopped`; the API has a 30-second shutdown grace period.

### Production operation

Expose public traffic through HTTPS; the application itself starts an HTTP listener. When using a
reverse proxy, set `SERVER_TRUST_PROXY` to its actual IP addresses or CIDRs so client IP handling
and rate limiting use trusted forwarded headers. Restrict access to the published PostgreSQL port
to the hosts that need it.

After startup, verify readiness at your deployment's `/health/ready` path. With the default host port:

```sh
curl --fail http://localhost:8080/health/ready
```

Readiness returns HTTP 200 when database and storage checks pass and the process can accept work;
otherwise it returns HTTP 503. `/health/live` provides liveness and dependency status. Refer to
Swagger for their full response schemas.

Back up PostgreSQL and file storage together so metadata and file contents can be restored
consistently. Monitor available disk space and retain or rotate logs according to your deployment's
policy. Log files are appended across restarts under `LOG_DIRECTORY`: `access.log`, `errors.log`,
and `storage/{info,warn,errors}.log`. Production console logs use structured JSON.

For subsequent releases, install the locked dependencies in the new checkout, verify the release,
apply pending migrations, and restart the native service or rebuild/recreate the Compose API.
Retain the production configuration and persistent data between releases.

### GitHub releases

The [release workflow](.github/workflows/release.yml) publishes a GitHub Release when a tag in the
format `x.x.x` (for example, `1.2.3` or `10.20.30`) is pushed. The tagged commit must already be in
`master`'s history. Tags pointing to commits outside `master` fail validation; tags with a `v` prefix
or a prerelease suffix do not trigger publication.

Before publishing, the workflow runs the shared [CI workflow](.github/workflows/ci.yml) against the
tagged commit. Type checking, lint, formatting, unit tests, API tests, and integration tests must all
pass. API and integration tests use the same PostgreSQL 16 setup as pull request CI. A failed or
cancelled check blocks publication.

Merge the release workflow and the intended changes into `master`, then create and push the tag:

```sh
git switch master
git pull --ff-only origin master
git tag -a 1.2.3 -m "Release 1.2.3"
git push origin 1.2.3
```

The release uses the tag as its version and title, with automatically generated release notes.
Publication uses the workflow's `GITHUB_TOKEN` with `contents: write` permission; no additional
secret is required. Re-running the workflow skips publication if a release for that tag already
exists.

## Local development

Complete the initial setup and keep `NODE_ENV=development` in `.env`. For a native server with the
provided PostgreSQL container, use `POSTGRES_HOST=localhost` and the published `POSTGRES_PORT`:

```sh
docker compose -f docker-compose.yml up -d --wait main_file_api_db
npm run db:migrate
npm run server:dev
```

If PostgreSQL is already provisioned elsewhere, configure its connection and skip the Compose
command. Docker initializes the database name, user, and password only when its data volume is
first created; editing `.env` does not change credentials in an existing database.

`server:dev` uses Node.js watch mode and restarts when imported source files change. With the
example settings, the API is available at `http://localhost:8080` and Swagger at
[http://localhost:8080/documentation](http://localhost:8080/documentation). Press `Ctrl+C` to stop it.

Avoid running the native server and the Compose API on the same host port. The development server
uses the local `STORAGE_PATH` and `LOG_DIRECTORY`, separate from the Compose API volumes.

### Codebase layout

| Path                                                                  | Purpose                                                       |
| --------------------------------------------------------------------- | ------------------------------------------------------------- |
| `src/server.ts`, `src/build-app.ts`                                   | Process entry point and application construction.             |
| `src/config/`                                                         | Environment validation and runtime configuration.             |
| `src/routes/`, `src/api/`, `src/plugins/`                             | HTTP routes, schemas, hooks, and Fastify plugins.             |
| `src/application/`                                                    | Use cases, application services, and DTOs.                    |
| `src/domain/`                                                         | Entities, value objects, domain schemas, and port contracts.  |
| `src/infrastructure/`                                                 | Database, filesystem storage, and telemetry adapters.         |
| `src/bootstrap/di/`                                                   | Dependency registration and wiring.                           |
| `src/infrastructure/db/migrations/`, `src/infrastructure/db/seeders/` | Database migrations and seeders.                              |
| `test/`                                                               | API/integration suites, shared helpers, and test conventions. |
| `benchmarks/`                                                         | k6 scenarios and benchmark tooling.                           |

### Database changes

Use the supplied scripts to generate TypeScript migration or seeder files:

```sh
npm run db:migration:generate -- create-example-table
npm run db:seed:generate -- add-example-data
```

Implement their `up` and `down` functions before running `npm run db:migrate` or `npm run db:seed`.
`db:migrate:undo` reverts the latest migration; `db:migrate:undo:all` reverts all migrations.
`db:seed:undo` undoes all recorded seeders. These commands target the configured database and can
remove data. Demo seeders are optional for development and do not provide usable application tokens.

### Tests and verification

Unit tests run without PostgreSQL:

```sh
npm run test:unit
```

API and integration tests use a separate, disposable PostgreSQL database. Prepare it before running
the full checks:

```sh
cp .env.test.example .env.test
npm run db:test:up
npm run validate
```

The test service publishes PostgreSQL on `127.0.0.1:5435` and uses disposable storage. Test helpers
read `APPLICATIONS_TEST_DATABASE_URL` from `.env.test` or the process environment, create private
schemas, and apply migrations automatically. Use a dedicated test database; do not point this URL
at the development or production database. Stop the service with `npm run db:test:stop`.

| Command                                 | Purpose                                                                  |
| --------------------------------------- | ------------------------------------------------------------------------ |
| `npm run validate`                      | Type checking, lint, formatting checks, and all three test projects.     |
| `npm test`                              | Unit, integration, and API tests.                                        |
| `npm run test:unit`                     | Unit tests with the per-file 100% coverage gate in the documented scope. |
| `npm run test:integration`              | Integration tests.                                                       |
| `npm run test:api`                      | API tests against the assembled application.                             |
| `npm run test:watch`                    | Watch tests during development.                                          |
| `npm run test:coverage`                 | Unit coverage gate followed by combined coverage reports.                |
| `npm run tsc`                           | Type checking.                                                           |
| `npm run lint` / `npm run lint:fix`     | Lint checks / automatic fixes.                                           |
| `npm run format` / `npm run format:fix` | Formatting checks / automatic formatting.                                |

See [test conventions](test/README.md) for suite design, coverage scope, and focused commands.
See the [benchmark guide](benchmarks/README.md) for the separate k6 setup and smoke, load, stress,
and soak profiles.

## Configuration reference

[.env.example](.env.example) lists the available deployment settings.
[Environment validation](src/config/environment.config.ts) defines the runtime defaults and accepted
values. The table below highlights the main settings; defaults are code defaults, which the example
file may override.

| Setting                                                     | Default / requirement                                                                                                                                      |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                  | `development`; use `production` for deployments.                                                                                                           |
| `ADMIN_AUTH_TOKEN`                                          | Required and nonblank. Generate with `npm run generate:token:admin`.                                                                                       |
| `APPLICATION_NAME`, `APPLICATION_PROVIDER`, `HOME_PAGE_URL` | Application and provider metadata; defaults identify FSMOAD Api (Files API) and Mother ofall Demos.                                                        |
| `SERVER_HOST`, `SERVER_PORT`                                | `0.0.0.0`, `8080`. Compose fixes the container listener and publishes the selected host port.                                                              |
| `POSTGRES_HOST`, `POSTGRES_PORT`                            | `localhost`, `5432`; Compose overrides the API container's connection.                                                                                     |
| `POSTGRES_USER`, `POSTGRES_DB`                              | Both default to `files_api`.                                                                                                                               |
| `POSTGRES_PASSWORD`                                         | `change-me` outside production; production requires a nonblank value other than `change-me`.                                                               |
| `STORAGE_PATH`                                              | `srv/file-storage`, relative to the working directory.                                                                                                     |
| `STORAGE_QUOTA`                                             | `*` uses available disk capacity. Set a cap such as `10GB`; units use powers of 1024.                                                                      |
| `LOG_LEVEL`, `LOG_DIRECTORY`                                | `info`, `logs`. File logs remain enabled independently of the console threshold.                                                                           |
| `CORS_ORIGINS`                                              | Empty by default. Comma-separated exact browser origins; `*` allows public access without cookie credentials. The example permits `http://localhost:3000`. |
| `SERVER_TRUST_PROXY`                                        | Empty by default. Comma-separated trusted proxy IPs/CIDRs.                                                                                                 |
| `SERVER_BODY_LIMIT`                                         | `10485760` bytes. Individual routes can impose their own limits.                                                                                           |
| `SERVER_REQUEST_TIMEOUT_MS`                                 | `120000` milliseconds for receiving requests; `0` disables it.                                                                                             |
| `RATE_LIMIT_MAX`, `RATE_LIMIT_WINDOW_MS`                    | `1000` requests per client IP per `60000` milliseconds, per server instance.                                                                               |
| `SWAGGER_ENABLED`, `SWAGGER_ROUTE_PREFIX`                   | `false`, `/documentation`; the example enables Swagger.                                                                                                    |
| `UNDER_PRESSURE_*`                                          | Event-loop and optional memory thresholds, plus the retry delay. See `.env.example` for each setting.                                                      |
| `DB_LOGGING`                                                | `false`; runtime SQL logging is disabled in production.                                                                                                    |
| `DB_DIALECT`                                                | Keep `postgres` for this setup.                                                                                                                            |
| `DB_MIGRATION_STORAGE*`, `DB_SEEDER_STORAGE*`               | Migration/seeder history configuration; defaults use separate PostgreSQL history tables.                                                                   |

Boolean settings accept `true` or `false`. Invalid settings fail application startup. Application
and database time handling use UTC.

`FRONTEND_URL`, `BACKEND_URL`, `BACKEND_API_URL`, and `SESSION_SECRET` appear in the example file
but are currently unused. Configure browser access through `CORS_ORIGINS`; the URL entries do not
change the listener, route prefixes, or generated documentation URLs.

## Ownership and license

Created, owned, and maintained by [Mother ofall Demos](https://motherofalldemos.net).
The repository is open-source software distributed under the [MIT license](LICENSE.md).
Report bugs through the [issue tracker](https://github.com/Mother-ofall-Demos/files-api/issues).
