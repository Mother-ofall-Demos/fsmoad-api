import type { Cradle } from '@fastify/awilix';
import { asValue, type AwilixContainer } from 'awilix';
import type { FastifyRequest } from 'fastify';

/**
 * Runs an audit write in a dedicated dependency-injection scope.
 *
 * Early rejections may happen before Fastify creates the request scope, so this
 * function creates its own scope for audit writes. It registers the request's
 * logger and ID, invokes the provided write callback, and disposes of the scope
 * afterward, even if the callback fails.
 */
export async function withAuditScope(
    request: FastifyRequest,
    write: (scope: AwilixContainer<Cradle>) => Promise<void>
): Promise<void> {
    // Early rejections can precede request scope setup. Audit writes use their own transaction context.
    const scope = request.server.diContainer.createScope();
    try {
        scope.register({
            logger: asValue(request.log),
            requestId: asValue(request.id),
        });
        await write(scope);
    } finally {
        await scope.dispose();
    }
}
