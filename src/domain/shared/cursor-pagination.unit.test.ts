import { describe, expect, test } from 'vitest';

import { DomainError } from '../errors/domain.error.ts';
import type { CursorPaginationInput } from '../schemas/cursor-pagination.schema.ts';
import {
    createCursorPaginatedResult,
    createCursorPagination,
    mapCursorPaginatedResult,
} from './cursor-pagination.ts';

const cursorId = '123e4567-e89b-42d3-a456-426614174000';
const cursorCreatedAt = new Date('2026-12-18T10:00:00Z');
const boundary = { id: cursorId, createdAt: cursorCreatedAt.toISOString() };

describe('createCursorPagination', () => {
    test('defaults to forward navigation without a page or offset', () => {
        // ARRANGE
        // ACT
        const actual = createCursorPagination();

        // ASSERT
        expect(actual).toEqual({ direction: 'next', limit: 20 });
    });

    test('validates and preserves the cursor and multi-field ordering', () => {
        // ARRANGE
        const input: CursorPaginationInput = {
            cursorId: cursorId.toUpperCase(),
            cursorCreatedAt,
            direction: 'previous',
            limit: 10,
            order: [
                { field: 'name', direction: 'DESC' },
                { field: 'createdAt', direction: 'ASC' },
                { field: 'id', direction: 'DESC' },
            ],
        };

        // ACT
        const actual = createCursorPagination(input);

        // ASSERT
        expect(actual).toEqual({ ...input, cursorId });
    });

    test.each<CursorPaginationInput>([
        { cursorId },
        { cursorCreatedAt },
        { cursorId: 'invalid', cursorCreatedAt },
        { cursorId, cursorCreatedAt: new Date(Number.NaN) },
        { limit: 0 },
        { limit: 1.5 },
        { limit: 101 },
        { order: [] },
        { order: [{ field: 'id;DROP TABLE', direction: 'ASC' }] },
    ])('raises a domain error for invalid pagination (%j)', (input) => {
        // ARRANGE
        // ACT
        const act = createCursorPagination.bind(undefined, input);

        // ASSERT
        expect(act).toThrow(DomainError);
        expect(() => createCursorPagination(input)).toThrow('Invalid cursor pagination');
    });
});

describe('createCursorPaginatedResult', () => {
    test.each([
        { hasNext: false, hasPrevious: false, next: null, previous: null },
        { hasNext: true, hasPrevious: false, next: boundary, previous: null },
        { hasNext: false, hasPrevious: true, next: null, previous: boundary },
        { hasNext: true, hasPrevious: true, next: boundary, previous: boundary },
    ])('uses the repository navigation flags without inferring them (%j)', (availability) => {
        // ARRANGE
        const pagination = createCursorPagination({ limit: 2 });
        const data = [{ id: 2 }, { id: 1 }];

        // ACT
        const actual = createCursorPaginatedResult(data, availability, pagination);

        // ASSERT
        expect(actual).toEqual({
            data,
            pagination: { limit: 2, ...availability },
        });
    });

    test('preserves empty result availability and backward traversal order', () => {
        // ARRANGE
        const pagination = createCursorPagination({
            cursorId,
            cursorCreatedAt,
            direction: 'previous',
            limit: 2,
        });
        const availability = { hasNext: true, hasPrevious: false, next: null, previous: null };

        // ACT
        const actual = createCursorPaginatedResult([], availability, pagination);

        // ASSERT
        expect(actual).toEqual({
            data: [],
            pagination: { limit: 2, ...availability },
        });
        expect(
            createCursorPaginatedResult([2, 1], { ...availability, next: boundary }, pagination)
                .data
        ).toEqual([2, 1]);
        expect(
            createCursorPaginatedResult([], { ...availability, next: boundary }, pagination)
                .pagination.next
        ).toBeNull();
    });

    test('rejects invalid limits when building metadata', () => {
        // ARRANGE
        // ACT
        const act = createCursorPaginatedResult.bind(
            undefined,
            [],
            { hasNext: false, hasPrevious: false, next: null, previous: null },
            { limit: 0, direction: 'next' }
        );

        // ASSERT
        expect(act).toThrow('Invalid cursor pagination metadata');
    });

    test('rejects missing and malformed navigation flags from untyped callers', () => {
        // ARRANGE
        const pagination = createCursorPagination();
        const invalidAvailability = JSON.parse(
            '{"hasNext":"true","hasPrevious":false,"next":null,"previous":null}'
        );
        const missingAvailability = JSON.parse('{"hasNext":true,"next":null,"previous":null}');

        // ACT
        const act = createCursorPaginatedResult.bind(
            undefined,
            [],
            invalidAvailability,
            pagination
        );

        // ASSERT
        expect(act).toThrow(DomainError);
        expect(() => createCursorPaginatedResult([], missingAvailability, pagination)).toThrow(
            'Invalid cursor pagination metadata'
        );
    });
});

describe('mapCursorPaginatedResult', () => {
    test('maps only data, preserving order and the metadata object', () => {
        // ARRANGE
        const result = createCursorPaginatedResult(
            [2, 1],
            { hasNext: true, hasPrevious: false, next: boundary, previous: null },
            createCursorPagination({ limit: 2 })
        );
        // ACT
        const mapped = mapCursorPaginatedResult(result, String);

        // ASSERT
        expect(mapped).toEqual({ data: ['2', '1'], pagination: result.pagination });
        expect(mapped.pagination).toBe(result.pagination);
        expect(result.data).toEqual([2, 1]);
    });

    test('preserves metadata when mapping an empty collection', () => {
        // ARRANGE
        const result = createCursorPaginatedResult<number>(
            [],
            { hasNext: false, hasPrevious: true, next: null, previous: null },
            createCursorPagination()
        );

        // ACT
        const actual = mapCursorPaginatedResult(result, String);

        // ASSERT
        expect(actual).toEqual(result);
    });
});
