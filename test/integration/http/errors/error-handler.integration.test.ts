import type { FastifyZodOpenApiTypeProvider } from 'fastify-zod-openapi';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import { apiErrorSchema } from '../../../../src/schemas/error.schema.ts';
import { expectApiErrorBody } from '../../../helpers/http/api.helper.ts';
import { buildTestApp } from '../../../helpers/http/app.helper.ts';

describe('error-handler', () => {
    test('replaces a pending download content type with the JSON error format', async (context) => {
        const app = await buildTestApp({
            routes: async function errorTestRoutes(routes) {
                routes.get(
                    '/test/download-failure',
                    { schema: { response: { 500: apiErrorSchema } } },
                    async (_request, reply) => {
                        reply.raw.setHeader('Content-Type', 'application/pdf');
                        throw new Error('Download failed before the headers were sent');
                    }
                );
            },
        });
        context.onTestFinished(() => app.close());

        const response = await app.inject('/test/download-failure');

        expect(response.statusCode).toBe(500);
        expect(response.headers['content-type']).toContain('application/json');
        expectApiErrorBody(response, 500, 'Internal Server Error');
    });

    test('errors hide internal messages, preserve HTTP headers, and use the same shape for validation and body limits', async (context) => {
        const app = await buildTestApp({
            environment: { SERVER_BODY_LIMIT: 128 },
            routes: async function errorTestRoutes(routes) {
                const metadataSchema = z.object({ name: z.string().min(1) });
                routes.withTypeProvider<FastifyZodOpenApiTypeProvider>().post(
                    '/test/metadata',
                    {
                        schema: {
                            body: metadataSchema,
                            response: { 200: metadataSchema, default: apiErrorSchema },
                        },
                    },
                    async (request) => request.body
                );
                routes.get(
                    '/test/failure',
                    { schema: { response: { default: apiErrorSchema } } },
                    async () => {
                        throw new Error('private database credentials and stack details');
                    }
                );
                routes.get(
                    '/test/retry',
                    { schema: { response: { default: apiErrorSchema } } },
                    async () => {
                        throw Object.assign(new Error('private upstream failure'), {
                            statusCode: 503,
                            headers: { 'Retry-After': '11' },
                        });
                    }
                );
            },
        });
        context.onTestFinished(() => app.close());
        const failed = await app.inject('/test/failure');
        expect(failed.statusCode).toBe(500);
        expect(failed.json().message).toBe('Internal Server Error');
        expect(failed.json().requestId).toBe(failed.headers['x-request-id']);
        expect(!failed.body.includes('credentials')).toBeTruthy();
        expect(failed.headers['cache-control']).toBe('no-store');
        const retry = await app.inject('/test/retry');
        expect(retry.statusCode).toBe(503);
        expect(retry.headers['retry-after']).toBe('11');
        expect(retry.json().message).toBe('Service Unavailable');
        const invalid = await app.inject({ method: 'POST', url: '/test/metadata', payload: {} });
        expect(invalid.statusCode).toBe(400);
        expect(invalid.json().message).toBe('Request validation failed');
        expect(invalid.json().requestId).toBe(invalid.headers['x-request-id']);
        const tooLarge = await app.inject({
            method: 'POST',
            url: '/test/metadata',
            payload: { name: 'x'.repeat(256) },
        });
        expect(tooLarge.statusCode).toBe(413);
        expect(tooLarge.json().statusCode).toBe(413);
        expect(tooLarge.json().requestId).toBe(tooLarge.headers['x-request-id']);
    });
});
