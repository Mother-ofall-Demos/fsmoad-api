import type { FastifyRequest } from 'fastify';

/** Matched route patterns excluded from both request and response audit logs. */
export const EXCLUDED_ENDPOINTS: string[] = [
    '/documentation',
    '/documentation/',
    '/documentation/json',
    '/documentation/yaml',
    '/documentation/static/index.html',
    '/documentation/static/swagger-initializer.js',
    '/documentation/static/*',
    '/v1/admin/logs/requests',
    '/v1/admin/logs/requests/:requestLogId',
    '/v1/admin/logs/requests/statistics',
    '/v1/admin/logs/responses',
    '/v1/admin/logs/responses/:responseLogId',
    '/v1/admin/logs/responses/statistics',
    '/v1/admin/logs/statistics',
];

export function shouldLog(request: FastifyRequest): boolean {
    const swaggerPrefix = request.server.environment.SWAGGER_ROUTE_PREFIX.replace(/\/$/, '');
    // Documentation entries use the default prefix; deployments can configure their own.
    return !EXCLUDED_ENDPOINTS.some(
        (endpoint) =>
            endpoint.replace(/^\/documentation(?=\/|$)/, swaggerPrefix) === request.routeOptions.url
    );
}
