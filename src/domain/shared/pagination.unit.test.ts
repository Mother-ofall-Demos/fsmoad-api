import { describe, expect, test } from 'vitest';

import { DomainError } from '../errors/domain.error.ts';
import { createPaginatedResult, createPagination, mapPaginatedResult } from './pagination.ts';

describe('pagination', () => {
    test('uses the default first page and rejects invalid record totals', () => {
        // ARRANGE
        // ACT
        const actual = createPagination();

        // ASSERT
        expect(actual).toEqual({ page: 1, limit: 20, offset: 0 });
        expect(() => createPaginatedResult([], -1, { page: 1, limit: 20 })).toThrow(
            'Invalid record count'
        );
        expect(createPaginatedResult([1], 1, { page: 1, limit: 20 }).pagination.hasPrevious).toBe(
            false
        );
        expect(createPaginatedResult([2], 2, { page: 2, limit: 1 }).pagination).toMatchObject({
            hasPrevious: true,
            hasNext: false,
        });
    });
    test('calculates an offset and preserves ordering', () => {
        // ARRANGE
        // ACT
        const actual = createPagination({
            page: 3,
            limit: 10,
            order: [{ field: 'id', direction: 'DESC' }],
        });

        // ASSERT
        expect(actual).toEqual({
            page: 3,
            limit: 10,
            offset: 20,
            order: [{ field: 'id', direction: 'DESC' }],
        });
    });

    test.each([
        { page: 0 },
        { page: 1.5 },
        { limit: 101 },
        { page: Number.MAX_SAFE_INTEGER, limit: 100 },
    ])('rejects invalid pagination or unsafe offsets (%j)', (input) => {
        // ARRANGE
        // ACT
        const act = createPagination.bind(undefined, input);

        // ASSERT
        expect(act).toThrow(DomainError);
    });

    test('preserves empty and out-of-range pagination semantics', () => {
        // ARRANGE
        // ACT
        const actual = createPaginatedResult([], 0, { page: 3, limit: 10 }).pagination;

        // ASSERT
        expect(actual).toEqual({
            page: 3,
            limit: 10,
            totalRecords: 0,
            totalPages: 0,
            hasPrevious: false,
            hasNext: false,
        });
        const page = createPaginatedResult([1, 2], 12, { page: 2, limit: 10 });
        expect(mapPaginatedResult(page, String)).toEqual({
            data: ['1', '2'],
            pagination: page.pagination,
        });
    });
});
