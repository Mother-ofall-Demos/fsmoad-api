import { describe, expect, expectTypeOf, test } from 'vitest';
import { z } from 'zod';

import {
    createCursorPaginatedResponseSchema,
    type CursorPaginatedResult,
    CursorPaginationMetadataSchema,
    CursorPaginationSchema,
    PaginationCursorSchema,
} from './cursor-pagination.schema.ts';

const cursorId = '123e4567-e89b-42d3-a456-426614174000';
const cursorCreatedAt = new Date('2026-12-18T10:00:00Z');

describe('CursorPaginationSchema', () => {
    test('defaults to forward navigation and the same bounds as page pagination', () => {
        // ARRANGE
        // ACT
        const actual = CursorPaginationSchema.parse({});

        // ASSERT
        expect(actual).toEqual({ direction: 'next', limit: 20 });
        expect(CursorPaginationSchema.parse({ limit: 1 }).limit).toBe(1);
        expect(CursorPaginationSchema.parse({ limit: 100 }).limit).toBe(100);
    });

    test('normalizes IDs and preserves dates, navigation, and multiple order clauses', () => {
        // ARRANGE
        const order = [
            { field: 'name', direction: 'ASC' },
            { field: 'createdAt', direction: 'DESC' },
            { field: 'id', direction: 'ASC' },
        ];
        // ACT
        const actual = CursorPaginationSchema.parse({
            cursorId: cursorId.toUpperCase(),
            cursorCreatedAt,
            direction: 'previous',
            limit: 10,
            order,
        });

        // ASSERT
        expect(actual).toEqual({
            cursorId,
            cursorCreatedAt,
            direction: 'previous',
            limit: 10,
            order,
        });
    });

    test.each([
        { cursorId },
        { cursorCreatedAt },
        { cursorId: 'invalid', cursorCreatedAt },
        { cursorId: null, cursorCreatedAt },
        { cursorId, cursorCreatedAt: null },
        { cursorId, cursorCreatedAt: new Date(Number.NaN) },
        { cursorId, cursorCreatedAt: cursorCreatedAt.toISOString() },
        { direction: 'NEXT' },
        { direction: 'backward' },
        { direction: null },
        { limit: '10' },
        { limit: 0 },
        { limit: -1 },
        { limit: 1.5 },
        { limit: 101 },
        { limit: Number.NaN },
        { limit: Number.POSITIVE_INFINITY },
        { order: [] },
        { order: 'id:ASC' },
        { order: [{ field: 'id;DROP TABLE', direction: 'ASC' }] },
        { order: [{ field: 'id', direction: 'asc' }] },
        {
            order: [
                { field: 'id', direction: 'ASC' },
                { field: 'id', direction: 'DESC' },
            ],
        },
    ])('rejects invalid domain inputs without HTTP coercion (%j)', (input) => {
        // ARRANGE
        // ACT
        const actual = CursorPaginationSchema.safeParse(input).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test('reports the missing part of an incomplete cursor', () => {
        // ARRANGE
        const missingDate = CursorPaginationSchema.safeParse({ cursorId });
        // ACT
        const missingId = CursorPaginationSchema.safeParse({ cursorCreatedAt });
        // ASSERT
        expect(missingDate.error?.issues[0]?.path).toEqual(['cursorCreatedAt']);
        expect(missingId.error?.issues[0]?.path).toEqual(['cursorId']);
    });
});

describe('cursor pagination response schemas', () => {
    test('normalizes cursor IDs and serializes native dates as ISO UTC timestamps', () => {
        // ARRANGE
        const cursor = { id: cursorId, createdAt: cursorCreatedAt.toISOString() };
        // ACT
        const actual = PaginationCursorSchema.parse({
            id: cursorId.toUpperCase(),
            createdAt: cursorCreatedAt,
        });

        // ASSERT
        expect(actual).toEqual(cursor);
        expect(PaginationCursorSchema.parse(cursor)).toEqual(cursor);
    });

    test('validates collection items and exposes only the agreed metadata fields', () => {
        // ARRANGE
        const schema = createCursorPaginatedResponseSchema(z.object({ id: z.number() }));
        const result = {
            data: [{ id: 1 }],
            pagination: {
                limit: 10,
                hasNext: true,
                hasPrevious: false,
                next: { id: cursorId, createdAt: cursorCreatedAt.toISOString() },
                previous: null,
            },
        };

        // ACT
        const actual = schema.parse(result);

        // ASSERT
        expect(actual).toEqual(result);
        expectTypeOf(schema.parse(result)).toEqualTypeOf<CursorPaginatedResult<{ id: number }>>();
        expect(schema.safeParse({ ...result, data: [{ id: 'invalid' }] }).success).toBe(false);
        const empty = {
            data: [],
            pagination: {
                limit: 10,
                hasNext: false,
                hasPrevious: false,
                next: null,
                previous: null,
            },
        };
        expect(schema.parse(empty)).toEqual(empty);
        expect(Object.keys(CursorPaginationMetadataSchema.shape)).toEqual([
            'limit',
            'hasNext',
            'hasPrevious',
            'next',
            'previous',
        ]);
    });

    test.each([
        { limit: 0, hasNext: false, hasPrevious: false },
        { limit: 101, hasNext: false, hasPrevious: false },
        { limit: 1.5, hasNext: false, hasPrevious: false },
        { limit: '10', hasNext: false, hasPrevious: false },
        { limit: 10, hasNext: 'true', hasPrevious: false },
        { limit: 10, hasNext: false, hasPrevious: 1 },
        { limit: 10, hasNext: true },
        { hasNext: false, hasPrevious: false },
    ])('rejects malformed or incomplete metadata (%j)', (input) => {
        // ARRANGE
        // ACT
        const actual = CursorPaginationMetadataSchema.safeParse({
            next: null,
            previous: null,
            ...input,
        }).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test.each([
        { next: { id: 'invalid', createdAt: cursorCreatedAt.toISOString() }, hasNext: true },
        { next: { id: cursorId, createdAt: 'invalid' }, hasNext: true },
        { previous: { id: cursorId }, hasPrevious: true },
        { next: { id: cursorId, createdAt: cursorCreatedAt.toISOString() } },
        { previous: { id: cursorId, createdAt: cursorCreatedAt.toISOString() } },
    ])('rejects malformed or unavailable boundary cursors (%j)', (input) => {
        // ARRANGE
        // ACT
        const actual = CursorPaginationMetadataSchema.safeParse({
            limit: 10,
            hasNext: false,
            hasPrevious: false,
            next: null,
            previous: null,
            ...input,
        }).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test('requires both cursor fields even when navigation is unavailable', () => {
        // ARRANGE
        // ACT
        const actual = CursorPaginationMetadataSchema.safeParse({
            limit: 10,
            hasNext: false,
            hasPrevious: false,
        }).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
