# FSMOAD Api (Files API)

FSMOAD Api (Files API) is a file storage and delivery service built with Node.js, TypeScript, Fastify, and
PostgreSQL. It provides application and workspace management, file uploads and downloads, upload
sessions, storage quotas, and request/response auditing through an HTTP API. File contents are
stored on the local filesystem; metadata is stored in PostgreSQL.

The system is created, owned, and maintained by
[Mother ofall Demos](https://motherofalldemos.net).

## Installation

- [Docker Hub](#docker-hub) runs the published API image with PostgreSQL in Docker Compose.
  The [image on Docker Hub](https://hub.docker.com/r/tsalmas/fsmoad-api) is tagged by release version.
- [Docker Compose from source](#docker-compose-from-source) builds the API locally.
- [Native Node.js](#native-nodejs) runs the API directly on the host.
- [Local development](#local-development) includes watch mode and the test setup.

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

## TypeScript client

We strongly recommend using the [FSMOAD TypeScript client](https://www.npmjs.com/package/@mother-ofall-demos/fsmoad-client-interceptor)
in your application. It handles authentication and builds HTTP requests for you. Use its typed
methods to manage workspaces, upload and download files, and work with chunked upload sessions.

Install the client in your application's project directory.

```sh
npm install @mother-ofall-demos/fsmoad-client-interceptor
```

To list workspaces on the local server, replace the placeholder with your application token.
The client adds the `/v1` prefix automatically.

```ts
import { FsmoadApiClient } from '@mother-ofall-demos/fsmoad-client-interceptor';

const client = new FsmoadApiClient({
    apiKey: 'YOUR_APPLICATION_TOKEN',
    baseUrl: 'http://localhost:8080',
    useHttps: false,
});

const workspaces = await client.v1.workspaces.get();
```

For production, use your API's HTTPS origin and omit `useHttps` to keep the default HTTPS requirement.

## Requirements for source builds and development

- Git.
- Node.js **24.14.1**, pinned in [.nvmrc](.nvmrc) and [Dockerfile](Dockerfile).
- npm **10 or 11**, as specified in [package.json](package.json).
- PostgreSQL **16** for the supplied database setup, or access to a provisioned PostgreSQL database.
- Docker Engine with Docker Compose v2 for the Compose deployment and the supplied development/test
  database services.

Run commands from the repository root after cloning. The shell examples use POSIX syntax. The `nvm`
commands are optional if you have already installed the pinned Node.js version.

Node.js executes the TypeScript source directly. There is no build step or compiled JavaScript
bundle; `npm run tsc` checks types without emitting files.

## Initial setup from source

Use these steps for native Node.js, a local Compose build, or development. For the published
image, follow the [Docker Hub instructions](#docker-hub).

```sh
git clone https://github.com/Mother-ofall-Demos/fsmoad-api.git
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

For each production installation, set `NODE_ENV=production` in `.env` and replace the example
`POSTGRES_PASSWORD=change-me` with a deployment-specific password. Keep the administrator token
private.

Apply database migrations before starting the API for a new installation and before serving
a release that requires schema changes. Seeders are optional.

### Docker Hub

Install Git, Docker Engine, and Docker Compose v2 with support for `!reset` in override files.
The published `0.1.2` image targets `linux/amd64`. Choose a version from the
[Docker Hub tags](https://hub.docker.com/r/tsalmas/fsmoad-api/tags) and use the same version
for the [source checkout](https://github.com/Mother-ofall-Demos/fsmoad-api/tree/0.1.2) so the
database migrations match the API. This example uses `0.1.2` throughout.

1. Pull the API image and get the matching Compose file, configuration template, and migrations.

    ```sh
    docker pull tsalmas/fsmoad-api:0.1.2
    git clone --depth 1 --branch 0.1.2 https://github.com/Mother-ofall-Demos/fsmoad-api.git
    cd fsmoad-api
    cp .env.example .env
    ```

2. Generate an administrator token with the included script.

    ```sh
    node scripts/generate-admin-token.js
    ```

    Paste the output into `ADMIN_AUTH_TOKEN` in `.env`. Set the production values above and
    review `CORS_ORIGINS` and `SWAGGER_ENABLED`. The example enables Swagger. Compose supplies
    the internal PostgreSQL address and persistent storage paths.

3. Save this override as `docker-compose.hub.yml` alongside [docker-compose.yml](docker-compose.yml).
   It selects the published API image and adds a one-off migration service.

    ```yaml
    services:
        files_api:
            build: !reset null
            image: tsalmas/fsmoad-api:0.1.2
        migrate:
            profiles: [tools]
            build:
                context: .
                target: migrations
            env_file: .env
            environment:
                POSTGRES_HOST: main_file_api_db
                POSTGRES_PORT: 5432
    ```

4. Start PostgreSQL, run the migrations, provision the storage marker on the intended
   persistent volume, then start the API.
   The [Dockerfile](Dockerfile) builds the migration tools locally. The API runs from Docker Hub.

    ```sh
    docker compose -f docker-compose.yml up -d --wait main_file_api_db
    docker compose -f docker-compose.yml -f docker-compose.hub.yml run --rm --build migrate &&
        docker compose -f docker-compose.yml -f docker-compose.hub.yml run --rm --no-deps files_api touch /fsmoad-api/srv/file-storage/.fsmoad-storage &&
        docker compose -f docker-compose.yml -f docker-compose.hub.yml up -d --wait
    curl --fail http://localhost:8080/health/ready
    ```

    Use your configured `SERVER_PORT` in the health check. See [Compose operations](#compose-operations)
    for volumes, logs, and shutdown.

### Native Node.js

Complete the [initial setup from source](#initial-setup-from-source) first.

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
   running the API. Relative paths resolve from the process's working directory. Verify the
   intended storage volume is mounted, then create an empty `.fsmoad-storage` file in its root.

4. Start the server:

    ```sh
    npm run server:prod
    ```

`server:prod` explicitly sets `NODE_ENV=production` and starts without watch mode. Deploy the source
and package manifests, including `src/` and `tsconfig.json`, with their locked dependencies.
Run the process under your host's service manager to manage restarts and startup after reboot;
set its working directory to the deployment root. `SIGINT` and `SIGTERM` trigger graceful shutdown.

### Run the Docker Hub image directly

Set environment variables when you create the container. `docker pull` downloads the image.
`docker run --env-file` reads a file on your host and passes its values to the API.

Create `api.env` with one `KEY=value` per line, without quotes or spaces around `=`. Keep the
file private. Replace the example hostname and credentials with your own. The database must
be reachable from the container and have the migrations applied.

```dotenv
POSTGRES_HOST=db.example.com
POSTGRES_PORT=5432
POSTGRES_USER=files_api
POSTGRES_DB=files_api
POSTGRES_PASSWORD=replace_with_your_database_password
ADMIN_AUTH_TOKEN=replace_with_your_generated_admin_token
STORAGE_QUOTA=100GB
```

The API requires a nonblank administrator token and a database password other than `change-me`.
Use the database's actual host and port. If PostgreSQL runs in another container, join its
Docker network with `--network <network-name>` and use the database container's name as
`POSTGRES_HOST`. Inside the API container, `localhost` refers to the API container itself.

```sh
docker pull tsalmas/fsmoad-api:0.1.2
docker run --rm -v file_api_storage:/fsmoad-api/srv/file-storage \
    tsalmas/fsmoad-api:0.1.2 touch /fsmoad-api/srv/file-storage/.fsmoad-storage
docker run -d --name fsmoad-api --init \
    --env-file ./api.env \
    -e SWAGGER_ENABLED=true \
    -p 127.0.0.1:8080:8080 \
    -v file_api_storage:/fsmoad-api/srv/file-storage \
    -v file_api_logs:/fsmoad-api/logs \
    tsalmas/fsmoad-api:0.1.2
```

Use `-e KEY=value` for individual settings. Here it enables Swagger at
[http://localhost:8080/documentation](http://localhost:8080/documentation). To apply changes
to `api.env`, stop and remove the container, then repeat `docker run` with the same named
volumes. A restart reuses the original environment.

Generate the administrator token with `npm run generate:token:admin` from the checkout.
See the [configuration reference](#configuration-reference) for additional settings and the
[Docker Hub overview](DOCKERHUB.md) for a Compose example that initializes PostgreSQL.

### Docker Compose from source

Complete the [initial setup from source](#initial-setup-from-source) first.

The supplied [docker-compose.yml](docker-compose.yml) runs the `files_api` service alongside the
`main_file_api_db` PostgreSQL service.

The supplied Compose file passes `.env` to the API through `env_file`. Values in the service's
`environment` block take precedence. After changing `.env`, run
`docker compose -f docker-compose.yml up -d --force-recreate files_api` to apply the new settings.

1. Configure `.env` as described above. Keep `POSTGRES_HOST=localhost` and set `POSTGRES_PORT` to
   the database's published host port, because migrations in this workflow run from the host.
   Compose overrides the API container's database address to `main_file_api_db:5432`.

2. Start PostgreSQL and apply migrations using the checkout's installed CLI:

    ```sh
    docker compose -f docker-compose.yml up -d --wait main_file_api_db
    NODE_ENV=production npm run db:migrate
    ```

3. Build the image and provision the marker on the intended storage volume:

    ```sh
    docker compose -f docker-compose.yml build files_api
    docker compose -f docker-compose.yml run --rm --no-deps files_api touch /fsmoad-api/srv/file-storage/.fsmoad-storage
    ```

4. Start the stack in the foreground:

    ```sh
    npm run docker:up
    ```

    Or start it in the background and wait for service health checks:

    ```sh
    npm run docker:up:bg -- --wait
    ```

Use `--build` when deploying source or dependency changes. The runtime image includes only
production dependencies. Run `db:migrate` with the host CLI or the separate migration service.

### Compose operations

Both Compose installations run `npm run server:prod` as the unprivileged `node` user and check
`/health/ready`. Compose sets `NODE_ENV=production`, `SERVER_HOST=0.0.0.0`, and the internal HTTP port to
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
docker compose -f docker-compose.yml stop
```

Use `docker compose -f docker-compose.yml down` to remove the containers and network while
retaining named volumes. The source checkout also provides `npm run docker:stop` and
`npm run docker:down`. Both services use
`restart: unless-stopped`; the API has a 30-second shutdown grace period.

### Resuming a chunked upload

Use `HEAD /v1/uploads/:uploadId` to decide where to resume. The response has three byte counts
as decimal strings.

| Header                   | Meaning                                                                   |
| ------------------------ | ------------------------------------------------------------------------- |
| `Upload-Offset`          | Start of the first incomplete part after the contiguous completed prefix. |
| `Upload-Committed-Bytes` | Total committed bytes across all parts, including out-of-order uploads.   |
| `Upload-Length`          | Declared file size.                                                       |

Clients that used `Upload-Offset` to display total progress should switch to
`Upload-Committed-Bytes`. For `PATCH /v1/uploads/:uploadId`, send the entire part starting at
`Upload-Offset`. When the offset equals `Upload-Length`, all parts are present and the client
can request completion. Use `GET /v1/uploads/:uploadId?page=1` and subsequent pages to identify
missing parts for out-of-order `PUT` requests.

For a 5,242,883-byte upload, sending only the last three bytes gives an offset of 0 and three
committed bytes. Once the first 5 MiB part arrives, both counts advance to 5,242,883.

### File download links

Use `contentPaths.v1.full` for a human-readable download link. It includes the workspace slug,
the encoded namespace, and the filename with extension. Send the application credentials with
the request. The namespace distinguishes files with the same name in one workspace.

The deprecated `contentPaths.v1.workspace` field now returns `null`. The namespace-free route
still accepts direct requests and returns HTTP 409 when several files match. Use
`GET /v1/files/:fileId/content` when the full path is unavailable, including for older files with
oversized names or slugs. The ID also stays valid across renames and workspace moves.

New filenames and workspace slugs allow up to 300 characters each. Extensions allow up to 20.
Namespaces allow up to 64 UTF-16 code units and 300 characters after URL encoding. The segments
`.` and `..` are reserved. When automatic collision handling adds a four-digit suffix, the server
shortens the base as needed to fit the limit.

Inline display is available for `text/plain` and PNG, JPEG, GIF, WebP and AVIF images. Other
types, including HTML, SVG, PDF and binary ranges, use attachment disposition even when a client
requests `disposition=inline`.

### Downloading a byte range

The four file content GET routes support one byte range per request. Positions start at zero
and include both endpoints. For a three-byte file containing `abc`, the server returns HTTP 206
with the following body and `Content-Range` header.

| Request header     | Body | Content-Range |
| ------------------ | ---- | ------------- |
| `Range: bytes=0-1` | `ab` | `bytes 0-1/3` |
| `Range: bytes=1-`  | `bc` | `bytes 1-2/3` |
| `Range: bytes=-1`  | `c`  | `bytes 2-2/3` |

Use `HEAD /v1/files/:fileId/content` to get the full `Content-Length` and `Accept-Ranges: bytes`.
HEAD ignores Range. For files larger than 5 MiB, request `bytes=0-` and advance to one byte
past the last position in each `Content-Range` until you reach the total length. Each open-ended
read returns at most 5 MiB. An end past the file is clipped to the last byte.

An unsatisfiable range, a bounded range or suffix exceeding 5 MiB after clipping, or a full GET
above 5 MiB returns HTTP 416 with `Content-Range: bytes */<length>`. Malformed or multiple
ranges return HTTP 400.

During the transition, the deprecated bare forms `Range: 0-1` and `Range: 1-` still work.
Add the `bytes=` prefix and handle 206 for all partial downloads, including legacy requests
and `?offset=1`. When both are supplied, Range takes precedence over `offset`.

### Production operation

Terminate TLS at the reverse proxy and forward requests over a private connection to the HTTP
listener. Compose publishes the API and PostgreSQL on host loopback only. Restrict `/v1/admin/*`
to the operator network and `/health/*` to monitoring sources at the proxy or firewall. Have
the proxy replace client-supplied forwarding headers and set `SERVER_TRUST_PROXY` only to the
actual proxy IPs or specific CIDRs. Production rejects the example administrator tokens. Use
`npm run generate:token:admin` to provision the administrator credential.

The API limits each client IP before authentication. The public and application routes share
one budget, including unmatched requests. Admin operations and health probes have independent
budgets. On HTTP 429, wait the number of seconds in `Retry-After` before retrying.

After startup, verify readiness at your deployment's `/health/ready` path. With the default host port:

```sh
curl --fail http://localhost:8080/health/ready
```

Readiness returns HTTP 200 when database and storage checks pass and the process can accept
work. Dependency failures and overload return HTTP 503. The database probe checks the required
relations and columns, including the on-demand upload column added by migration 0010.
Production readiness and storage writes require a regular `.fsmoad-storage` file on the mounted
volume. Provision this marker once on the verified volume. If it disappears, check the mount
before restoring it. `/health/live` provides liveness and dependency status.

Back up PostgreSQL and file storage together so metadata and file contents can be restored
consistently. Monitor available disk space.

### Audit and file log retention

Request audits retain route patterns, verified application identity, valid resource UUIDs and
bounded pagination values. Bodies, raw paths and other query values are omitted. Unmatched
paths use `*`. Each instance accepts up to 32 simultaneous audit writes across both logs.
Excess writes increment `app.auditStats.dropped`. Failed writes increment `app.auditStats.failed`.
Shutdown drains accepted writes before closing the database pool.

Keep 30 days of database audit rows. Run `npm run audit:prune` to preview counts, then schedule
`npm run audit:prune -- --apply` daily against the intended database. The command removes older
rows in batches of 1,000 per table. In Compose, run it inside the service with
`docker compose exec -T files_api npm run audit:prune -- --apply`.

Rotate `access.log`, `errors.log` and `storage/{info,warn,errors}.log` under `LOG_DIRECTORY`
daily and retain 30 days of archives. Configure the host's log rotation service for the
mounted directory. The transport keeps files open, so use `copytruncate` for live rotation
or rotate while the service is stopped. Apply the same retention to collected console logs.

For upgrades, retain `.env`, the Compose project name, and persistent data. For Docker Hub, pull
the new version, check out its matching source tag, and update the image tag in
`docker-compose.hub.yml`. Repeat the migration and startup commands from step 4. For source
installations, install the new locked dependencies, apply pending migrations, and restart the
native service or rebuild the Compose API.

### Docker Hub releases

The [Docker publishing workflow](.github/workflows/publish-docker.yml) builds the `production`
target when an `x.x.x` tag is pushed to the public `Mother-ofall-Demos/fsmoad-api` repository.
It publishes `tsalmas/fsmoad-api:<tag>` using the `DOCKERHUB_TOKEN` repository secret. Use the
explicit version in pull commands. The workflow publishes only the numeric tag.

### GitHub releases

The [source repository's release workflow](https://github.com/Mother-ofall-Demos/files-api/blob/master/.github/workflows/release.yml)
publishes a GitHub Release when a tag in the
format `x.x.x` (for example, `1.2.3` or `10.20.30`) is pushed. The tagged commit must already be in
`master`'s history. Tags pointing to commits outside `master` fail validation; tags with a `v` prefix
or a prerelease suffix do not trigger publication.

Before publishing, the workflow runs the shared [CI workflow](https://github.com/Mother-ofall-Demos/files-api/blob/master/.github/workflows/ci.yml)
against the tagged commit. Type checking, lint, formatting, unit tests, API tests, and integration tests must all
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

Complete the [initial setup from source](#initial-setup-from-source) and keep `NODE_ENV=development`
in `.env`. For a native server with the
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

| Setting                                                           | Default / requirement                                                                                                                                      |
| ----------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV`                                                        | `development`; use `production` for deployments.                                                                                                           |
| `ADMIN_AUTH_TOKEN`                                                | Required and nonblank. Generate with `npm run generate:token:admin`.                                                                                       |
| `APPLICATION_NAME`, `APPLICATION_PROVIDER`, `HOME_PAGE_URL`       | Application and provider metadata; defaults identify FSMOAD Api (Files API) and Mother ofall Demos.                                                        |
| `SERVER_HOST`, `SERVER_PORT`                                      | `0.0.0.0`, `8080`. Compose fixes the container listener and publishes the selected host port.                                                              |
| `POSTGRES_HOST`, `POSTGRES_PORT`                                  | `localhost`, `5432`; Compose overrides the API container's connection.                                                                                     |
| `POSTGRES_USER`, `POSTGRES_DB`                                    | Both default to `files_api`.                                                                                                                               |
| `POSTGRES_PASSWORD`                                               | `change-me` outside production; production requires a nonblank value other than `change-me`.                                                               |
| `STORAGE_PATH`                                                    | `srv/file-storage`, relative to the working directory.                                                                                                     |
| `STORAGE_QUOTA`                                                   | `*` uses available disk capacity. Set a cap such as `10GB`; units use powers of 1024.                                                                      |
| `LOG_LEVEL`, `LOG_DIRECTORY`                                      | `info`, `logs`. File logs remain enabled independently of the console threshold.                                                                           |
| `CORS_ORIGINS`                                                    | Empty by default. Comma-separated exact browser origins; `*` allows public access without cookie credentials. The example permits `http://localhost:3000`. |
| `SERVER_TRUST_PROXY`                                              | Empty by default. Comma-separated trusted proxy IPs/CIDRs.                                                                                                 |
| `SERVER_BODY_LIMIT`                                               | `10485760` bytes. Individual routes can impose their own limits.                                                                                           |
| `SERVER_REQUEST_TIMEOUT_MS`                                       | `120000` milliseconds for receiving requests; `0` disables it.                                                                                             |
| `RATE_LIMIT_MAX`, `ADMIN_RATE_LIMIT_MAX`, `HEALTH_RATE_LIMIT_MAX` | `1000`, `60`, and `120` requests respectively, per client IP and server instance.                                                                          |
| `RATE_LIMIT_WINDOW_MS`                                            | `60000` milliseconds for each budget.                                                                                                                      |
| `SWAGGER_ENABLED`, `SWAGGER_ROUTE_PREFIX`                         | `false`, `/documentation`; the example enables Swagger.                                                                                                    |
| `UNDER_PRESSURE_*`                                                | Event-loop and optional memory thresholds, plus the retry delay. See `.env.example` for each setting.                                                      |
| `DB_LOGGING`                                                      | `false`; runtime SQL logging is disabled in production.                                                                                                    |
| `DB_DIALECT`                                                      | Keep `postgres` for this setup.                                                                                                                            |
| `DB_MIGRATION_STORAGE*`, `DB_SEEDER_STORAGE*`                     | Migration/seeder history configuration; defaults use separate PostgreSQL history tables.                                                                   |

Boolean settings accept `true` or `false`. Invalid settings fail application startup. Application
and database time handling use UTC.

`FRONTEND_URL`, `BACKEND_URL`, `BACKEND_API_URL`, and `SESSION_SECRET` appear in the example file
but are currently unused. Configure browser access through `CORS_ORIGINS`; the URL entries do not
change the listener, route prefixes, or generated documentation URLs.

## Ownership and license

Created, owned, and maintained by [Mother ofall Demos](https://motherofalldemos.net).
The repository is open-source software distributed under the [MIT license](LICENSE.md).
Report bugs through the [issue tracker](https://github.com/Mother-ofall-Demos/files-api/issues).
