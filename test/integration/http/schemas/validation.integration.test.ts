import type { FastifyZodOpenApiTypeProvider } from 'fastify-zod-openapi';
import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import { apiErrorSchema } from '../../../../src/schemas/error.schema.ts';
import { buildTestApp } from '../../../helpers/http/app.helper.ts';

describe('validation', () => {
    test('shared Zod schemas validate requests, strip extra output fields, and reject invalid responses', async (context) => {
        const app = await buildTestApp({
            routes: async function validationTestRoutes(routes) {
                const metadataSchema = z.object({ name: z.string().min(1) });
                const typedRoutes = routes.withTypeProvider<FastifyZodOpenApiTypeProvider>();
                typedRoutes.post(
                    '/test/zod',
                    {
                        schema: {
                            body: metadataSchema,
                            response: { 200: metadataSchema, 400: apiErrorSchema },
                        },
                    },
                    async (request) => ({
                        name: request.body.name,
                        hidden: 'not part of the response schema',
                    })
                );
                // Leave this handler untyped so it can deliberately return an invalid response.
                routes.get(
                    '/test/invalid-zod-response',
                    {
                        schema: {
                            response: {
                                200: z.object({ name: z.string() }),
                                default: apiErrorSchema,
                            },
                        },
                    },
                    async () => ({ name: 42 })
                );
                typedRoutes.post(
                    '/test/metadata',
                    {
                        schema: {
                            body: metadataSchema,
                            response: { 200: metadataSchema, default: apiErrorSchema },
                        },
                    },
                    async (request) => request.body
                );
            },
        });
        context.onTestFinished(() => app.close());
        const valid = await app.inject({
            method: 'POST',
            url: '/test/zod',
            payload: { name: 'report.pdf' },
        });
        expect(valid.statusCode).toBe(200);
        expect(valid.json()).toEqual({ name: 'report.pdf' });
        const invalid = await app.inject({
            method: 'POST',
            url: '/test/zod',
            payload: { name: 42 },
        });
        expect(invalid.statusCode).toBe(400);
        expect(invalid.json().message).toBe('Request validation failed');
        expect(invalid.json().requestId).toBe(invalid.headers['x-request-id']);
        const invalidResponse = await app.inject('/test/invalid-zod-response');
        expect(invalidResponse.statusCode).toBe(500);
        expect(invalidResponse.json().message).toBe('Internal Server Error');
        const metadata = await app.inject({
            method: 'POST',
            url: '/test/metadata',
            payload: { name: 'photo.jpg', hidden: 'private' },
        });
        expect(metadata.statusCode).toBe(200);
        expect(metadata.json()).toEqual({ name: 'photo.jpg' });
        const invalidMetadata = await app.inject({
            method: 'POST',
            url: '/test/metadata',
            payload: {},
        });
        expect(invalidMetadata.statusCode).toBe(400);
    });
});
