import { describe, expect, test } from 'vitest';

import { FILE_CONTENT_RANGE_HEADER } from '../../domain/constants/storage-engine/file-content.constants.ts';
import { FileContentRequestHeadersSchema } from './file-content-request-headers.schema.ts';

describe('FileContentRequestHeadersSchema', () => {
    test('accepts an omitted range and preserves other request headers', () => {
        // ARRANGE
        const headers = { authorization: 'Bearer token', 'x-request-id': 'request-1' };

        // ACT
        const actual = FileContentRequestHeadersSchema.parse(headers);

        // ASSERT
        expect(actual).toEqual(headers);
    });

    test.each([
        { value: 'bytes=0-1', initialByte: 0n, lastByte: 1n },
        { value: 'Bytes=2-', initialByte: 2n, lastByte: undefined },
        { value: '0-0', initialByte: 0n, lastByte: 0n },
        { value: '1-1023', initialByte: 1n, lastByte: 1023n },
        { value: '0001-0010', initialByte: 1n, lastByte: 10n },
        { value: '0-', initialByte: 0n, lastByte: undefined },
        { value: '1024-', initialByte: 1024n, lastByte: undefined },
        { value: '9007199254740993-', initialByte: 9_007_199_254_740_993n, lastByte: undefined },
        {
            value: '9007199254740993-9007199254740995',
            initialByte: 9_007_199_254_740_993n,
            lastByte: 9_007_199_254_740_995n,
        },
    ])('parses $value into exact bigint bounds', ({ value, initialByte, lastByte }) => {
        // ARRANGE
        // ACT
        const actual = FileContentRequestHeadersSchema.parse({
            [FILE_CONTENT_RANGE_HEADER]: value,
        });

        // ASSERT
        expect(actual).toEqual({
            [FILE_CONTENT_RANGE_HEADER]: { initialByte, lastByte },
        });
    });

    test.each([0n, 1n, 9_007_199_254_740_993n])('parses a suffix of %s bytes', (suffixLength) => {
        // ARRANGE
        const headers = { range: `bytes=-${suffixLength}` };

        // ACT
        const actual = FileContentRequestHeadersSchema.parse(headers);

        // ASSERT
        expect(actual.range).toEqual({ suffixLength });
    });

    test('passes reversed bounds to the handler for semantic validation', () => {
        // ARRANGE
        // ACT
        const actual = FileContentRequestHeadersSchema.parse({
            [FILE_CONTENT_RANGE_HEADER]: '2-1',
        });

        // ASSERT
        expect(actual).toEqual({
            [FILE_CONTENT_RANGE_HEADER]: { initialByte: 2n, lastByte: 1n },
        });
    });

    test.each(
        [
            '',
            'bytes=-',
            'bytes=0-1,2-3',
            'items=0-1',
            '0--',
            '-1',
            '-1-2',
            '0-1,2-3',
            '1.5-2',
            ' 0-1',
            '0 - 1',
            'a-b',
            12,
            null,
            ['0-1', '2-3'],
        ].map((value) => ({ value }))
    )('rejects malformed or repeated range header $value', ({ value }) => {
        // ARRANGE
        // ACT
        const actual = FileContentRequestHeadersSchema.safeParse({
            [FILE_CONTENT_RANGE_HEADER]: value,
        }).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
