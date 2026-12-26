import { describe, expect, test } from 'vitest';

import { createApiErrorResponse } from './error-response.ts';

describe('createApiErrorResponse', () => {
    test.each([399, 600, 400.5, Number.NaN])('rejects invalid status %s', (status) => {
        // ARRANGE
        // ACT
        const act = createApiErrorResponse.bind(undefined, status, 'private', 'request-1');

        // ASSERT
        expect(act).toThrow(RangeError);
    });

    test('preserves client messages and correlation while redacting server messages', () => {
        // ARRANGE
        // ACT
        const actual = createApiErrorResponse(404, 'File missing', 'request-1');

        // ASSERT
        expect(actual).toEqual({
            statusCode: 404,
            error: 'Not Found',
            message: 'File missing',
            requestId: 'request-1',
        });
        expect(createApiErrorResponse(400, '', 'request-1').message).toBe('Bad Request');
        expect(createApiErrorResponse(503, 'private credentials', 'request-1').message).toBe(
            'Service Unavailable'
        );
        expect(createApiErrorResponse(599, 'private', 'request-1')).toMatchObject({
            error: 'Internal Server Error',
            message: 'Internal Server Error',
        });
    });
});
