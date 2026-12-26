import { describe, expect, test } from 'vitest';

import { apiErrorSchema } from './error.schema.ts';

describe('API error schema', () => {
    test('accepts the shared error contract and rejects invalid status or correlation fields', () => {
        // ARRANGE
        const valid = {
            statusCode: 400,
            error: 'Bad Request',
            message: 'Invalid',
            requestId: 'request-1',
        };
        // ACT
        const actual = apiErrorSchema.parse(valid);

        // ASSERT
        expect(actual).toEqual(valid);
        expect(apiErrorSchema.safeParse({ ...valid, statusCode: 200 }).success).toBe(false);
        expect(apiErrorSchema.safeParse({ ...valid, requestId: undefined }).success).toBe(false);
    });
});
