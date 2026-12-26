import { describe, expect, test, vi } from 'vitest';

import { createMockReply } from '../../../test/helpers/http/fastify.helper.ts';
import { failure, success } from '../../domain/shared/result.shared.ts';
import { replyFromResult } from './respond.ts';

describe('replyFromResult', () => {
    test.each([undefined, 201])(
        'maps success with status %s and awaits serialization',
        async (status) => {
            // ARRANGE
            const { reply, httpReply } = createMockReply();
            const mapSuccess = vi.fn(async (value: string) => ({ name: value }));
            // ACT
            const actual = await replyFromResult({
                reply: httpReply,
                result: success('stored'),
                failureMap: {},
                mapSuccess,
                successStatusCode: status,
            });

            // ASSERT
            expect(actual).toBe(reply);
            expect(mapSuccess).toHaveBeenCalledWith('stored');
            expect(reply.code).toHaveBeenCalledWith(status ?? 200);
            expect(reply.send).toHaveBeenCalledWith({ name: 'stored' });
        }
    );

    test.each([undefined, { 'Retry-After': '7' }])(
        'maps expected failures and protocol headers %j',
        async (headers) => {
            // ARRANGE
            const { reply, httpReply } = createMockReply();
            const mapSuccess = vi.fn();
            // ACT
            await replyFromResult({
                reply: httpReply,
                result: failure('unavailable'),
                failureMap: {
                    unavailable: {
                        statusCode: 503,
                        body: { error: true, message: 'private' },
                        headers,
                    },
                },
                mapSuccess,
            });
            // ASSERT
            expect(reply.code).toHaveBeenCalledWith(503);
            expect(reply.header).toHaveBeenCalledWith('Cache-Control', 'no-store');
            expect(reply.send).toHaveBeenCalledWith({
                statusCode: 503,
                error: 'Service Unavailable',
                message: 'Service Unavailable',
                requestId: 'request-1',
            });
            expect(reply.headers.mock.calls).toEqual(headers ? [[headers]] : []);
            expect(mapSuccess).not.toHaveBeenCalled();
        }
    );

    test('rejects a missing runtime failure mapping', async () => {
        // ARRANGE
        const { httpReply } = createMockReply();
        // ACT
        const actual = replyFromResult({
            reply: httpReply,
            result: failure('missing'),
            failureMap: {} as Record<'missing', never>,
            mapSuccess: vi.fn(),
        });

        // ASSERT
        await expect(actual).rejects.toThrow('Unmapped use-case failure');
    });

    test('propagates serializer exceptions without sending a partial success', async () => {
        // ARRANGE
        const { reply, httpReply } = createMockReply();
        const error = new Error('mapping failed');
        // ACT
        const actual = replyFromResult({
            reply: httpReply,
            result: success('stored'),
            failureMap: {},
            mapSuccess: async () => {
                throw error;
            },
        });

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(reply.send).not.toHaveBeenCalled();
    });
});
