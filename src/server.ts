import type { FastifyInstance } from 'fastify';

import { buildApp } from './build-app.ts';

// Use the same configuration resolution and plugin registration as embedded applications.
export const fastifyApp: FastifyInstance = buildApp();

let startup: Promise<void> | undefined;
let shutdown: Promise<void> | undefined;

async function bootstrapServer() {
    try {
        await fastifyApp.ready();
        // A shutdown signal during plugin initialization must not be followed by a new listener.
        if (shutdown) return;
        fastifyApp.log.info('Server is ready to accept requests');

        const address = await fastifyApp.listen({
            port: fastifyApp.environment.SERVER_PORT,
            host: fastifyApp.environment.SERVER_HOST,
        });
        // Use the actual bound address, including the assigned port when SERVER_PORT is zero.
        fastifyApp.log.info(`Server is running at ${address}`);
    } catch (error) {
        fastifyApp.log.error({ err: error }, 'Error starting the server');
        process.exitCode = 1;
        await stopServer();
    }
}

// Share startup work so concurrent callers do not register the application or listen twice.
export async function startServer(): Promise<void> {
    startup ??= bootstrapServer();
    await startup;
}

async function closeServer() {
    try {
        // Closing Fastify drains requests and disposes request/application DI resources.
        await fastifyApp.close();
        fastifyApp.log.info('Server stopped successfully');
    } catch (error) {
        fastifyApp.log.error({ err: error }, 'Error stopping the server');
        process.exitCode = 1;
    }
}

// Explicit stops, startup failures, and both shutdown signals share the same cleanup operation.
export async function stopServer(): Promise<void> {
    shutdown ??= closeServer();
    await shutdown;
}

function handleShutdownSignal(signal: NodeJS.Signals): void {
    if (shutdown) return;
    fastifyApp.log.info({ signal }, 'Stopping the server');
    void stopServer();
}

process.once('SIGINT', handleShutdownSignal);
process.once('SIGTERM', handleShutdownSignal);

await startServer();
