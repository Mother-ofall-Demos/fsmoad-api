import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import { replyFromResult } from '../../../../src/api/shared/respond.ts';
import { failure, type Result, success } from '../../../../src/domain/shared/result.shared.ts';
import { apiErrorSchema } from '../../../../src/schemas/error.schema.ts';
import { buildTestApp } from '../../../helpers/http/app.helper.ts';

describe('respond', () => {
    type ExampleResult = Result<{ name: string }, 'notFound' | 'unavailable'>;

    test('Result mapping preserves success serialization and the correlated, redacted error contract', async (context) => {
        const app = await buildTestApp({
            routes: async function resultRoutes(routes) {
                routes.get<{ Params: { outcome: string } }>(
                    '/test/results/:outcome',
                    {
                        schema: {
                            response: {
                                201: z.object({ name: z.string() }),
                                default: apiErrorSchema,
                            },
                        },
                    },
                    async (request, reply) => {
                        const outcome = request.params.outcome;
                        const reason = outcome === 'missing' ? 'notFound' : 'unavailable';
                        const result: ExampleResult =
                            outcome === 'success' ? success({ name: 'stored' }) : failure(reason);
                        return replyFromResult({
                            reply,
                            result,
                            successStatusCode: 201,
                            mapSuccess: async (value) => ({ ...value, hidden: 'not in schema' }),
                            failureMap: {
                                notFound: {
                                    statusCode: 404,
                                    body: { error: true, message: 'File not found' },
                                },
                                unavailable: {
                                    statusCode: 503,
                                    body: {
                                        error: true,
                                        message: 'private filesystem path and credentials',
                                    },
                                    headers: { 'Retry-After': '7' },
                                },
                            },
                        });
                    }
                );
                routes.get('/test/result-mapper-error', async (_request, reply) =>
                    replyFromResult({
                        reply,
                        result: success<null, never>(null),
                        failureMap: {},
                        mapSuccess: () => {
                            throw new Error('private mapper failure');
                        },
                    })
                );
            },
        });
        context.onTestFinished(() => app.close());
        const created = await app.inject('/test/results/success');
        expect(created.statusCode).toBe(201);
        expect(created.json()).toEqual({ name: 'stored' });
        const missing = await app.inject('/test/results/missing');
        expect(missing.statusCode).toBe(404);
        expect(missing.headers['cache-control']).toBe('no-store');
        expect(missing.json()).toEqual({
            statusCode: 404,
            error: 'Not Found',
            message: 'File not found',
            requestId: missing.headers['x-request-id'],
        });
        const unavailable = await app.inject('/test/results/unavailable');
        expect(unavailable.statusCode).toBe(503);
        expect(unavailable.headers['retry-after']).toBe('7');
        expect(unavailable.json().message).toBe('Service Unavailable');
        expect(unavailable.body).not.toContain('private');
        const unexpected = await app.inject('/test/result-mapper-error');
        expect(unexpected.statusCode).toBe(500);
        expect(unexpected.json().message).toBe('Internal Server Error');
    });
});
