# FSMOAD Files API

Give your applications a shared HTTP API for storing and serving files. Each application has its
own access tokens, storage quota, and workspaces. Upload files up to 5 MiB in a single request,
or use an upload session to send larger files in parts and retry individual parts.

The API stores file contents on the local filesystem and metadata in PostgreSQL. It supports
range requests for downloads, tracks used and reserved storage, and records request and response
audits.

[Source code](https://github.com/Mother-ofall-Demos/fsmoad-api) ·
[Image tags](https://hub.docker.com/r/tsalmas/fsmoad-api/tags) ·
[TypeScript client](https://www.npmjs.com/package/@mother-ofall-demos/fsmoad-client-interceptor)

## Set environment variables with Docker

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

For a new database, follow the Compose quick start below. It also shows how to generate
an administrator token with OpenSSL.

## Run locally with Docker Compose

This example uses Docker Compose v2, Git, and OpenSSL. It runs the published API image on
`http://localhost:8080` and keeps PostgreSQL 16 on the private Compose network.

### 1. Get the matching release and generate credentials

The production image starts the API. To initialize a new database, build the separate
`migrations` target from the same release. The commands below create a fresh directory and
write a database password and administrator token to a private `.env` file.

```sh
git clone --branch 0.1.2 --depth 1 https://github.com/Mother-ofall-Demos/fsmoad-api.git
cd fsmoad-api
umask 077
cat > .env <<EOF
COMPOSE_FILE=compose.yaml
POSTGRES_PASSWORD=$(openssl rand -hex 32)
ADMIN_AUTH_TOKEN=fsmoad-admin_$(openssl rand -hex 8)_$(openssl rand -hex 32)
EOF
```

### 2. Configure the services

Save this example as `compose.yaml` in the same directory. Compose reads `.env` and substitutes
the password and administrator token into the services' `environment` blocks. To change API
settings, edit that block or add a variable to `.env` and reference it there. For example, add
`STORAGE_QUOTA=100GB` to `.env` and `STORAGE_QUOTA: ${STORAGE_QUOTA}` under `api.environment`.
Run `docker compose up -d --force-recreate api` to apply the changes.

The named volumes retain the database, file contents, upload staging data, and logs across
container replacements.

```yaml
services:
    db:
        image: postgres:16
        environment:
            POSTGRES_DB: files_api
            POSTGRES_USER: files_api
            POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
        volumes:
            - database:/var/lib/postgresql/data
        healthcheck:
            test: ['CMD', 'pg_isready', '-U', 'files_api', '-d', 'files_api']
            interval: 5s
            timeout: 5s
            retries: 12

    migrations:
        profiles: [setup]
        build:
            context: .
            target: migrations
        environment:
            POSTGRES_HOST: db
            POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}

    api:
        image: tsalmas/fsmoad-api:0.1.2
        init: true
        environment:
            POSTGRES_HOST: db
            POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
            ADMIN_AUTH_TOKEN: ${ADMIN_AUTH_TOKEN:?Set ADMIN_AUTH_TOKEN in .env}
            SWAGGER_ENABLED: 'true'
        ports:
            - '127.0.0.1:8080:8080'
        volumes:
            - storage:/fsmoad-api/srv/file-storage
            - logs:/fsmoad-api/logs
        stop_grace_period: 30s

volumes:
    database:
    storage:
    logs:
```

### 3. Apply migrations and start the API

Run these commands in order. Wait for the migration command to succeed before starting the API.

```sh
docker compose up -d --wait db
docker compose run --rm --build migrations
docker compose pull api
docker compose up -d --wait api
curl -fsS http://localhost:8080/health/ready
```

The image checks `/health/ready` automatically. HTTP 200 confirms that the API can serve requests
and that its database and storage checks pass. Use `docker compose down` to stop the stack and
keep the named volumes.

## Make your first request

Open [Swagger UI](http://localhost:8080/documentation) and select **Authorize**. Paste the
`ADMIN_AUTH_TOKEN` value from `.env` into `adminToken` without the `Bearer` prefix.

1. Use `POST /v1/admin/applications` to create an application with a 1 GiB quota. Send
   `{"name":"Demo","status":"active","quotaBytes":"1073741824"}` and copy the returned `id`.
2. Use `POST /v1/admin/applications/{applicationId}/tokens` with that ID and
   `{"name":"Demo client"}`. Save the returned `token` securely.
3. Authorize with that token under `applicationToken` and call `GET /v1/workspaces` to list
   the application's workspaces.

For TypeScript projects, use the [FSMOAD client](https://www.npmjs.com/package/@mother-ofall-demos/fsmoad-client-interceptor)
for typed requests, authentication, and file transfers. Configure it with the application token
and the API origin. For this local HTTP example, set `useHttps: false`.

## Production settings

- Serve the API over HTTPS through a reverse proxy. Set `SERVER_TRUST_PROXY` to the proxy's
  actual IP addresses or CIDRs. Set `CORS_ORIGINS` to the browser origins that need access.
- Set `SWAGGER_ENABLED=false` to disable the documentation routes. Set `STORAGE_QUOTA` to a
  limit such as `100GB` or use the default `*` to base capacity on available disk space.
- Keep the storage and log directories writable by UID/GID `1000:1000` when using bind mounts.
  Back up PostgreSQL and file storage together.
- For upgrades, match the source tag to the image tag and apply pending migrations before
  starting the new API version.

Created and maintained by [Mother ofall Demos](https://motherofalldemos.net) under the
[MIT license](https://github.com/Mother-ofall-Demos/fsmoad-api/blob/0.1.2/LICENSE.md).
