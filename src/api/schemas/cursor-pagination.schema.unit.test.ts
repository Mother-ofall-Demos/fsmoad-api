import { describe, expect, expectTypeOf, test } from 'vitest';
import { z } from 'zod';
import { createDocument } from 'zod-openapi';

import { createCursorPaginatedResponseSchema } from '../../domain/schemas/cursor-pagination.schema.ts';
import {
    createCursorPaginationQuerySchema,
    CursorPaginationQuerySchema,
} from './cursor-pagination.schema.ts';
import { createOrderQuerySchema } from './order.schema.ts';

const cursorId = '123e4567-e89b-42d3-a456-426614174000';
const cursorCreatedAt = '2026-12-18T12:00:00+02:00';

describe('CursorPaginationQuerySchema', () => {
    test('defaults to forward navigation and coerces URL limits and ISO timestamps', () => {
        // ARRANGE
        // ACT
        const actual = CursorPaginationQuerySchema.parse({});

        // ASSERT
        expect(actual).toEqual({ direction: 'next', limit: 20 });
        expect(
            CursorPaginationQuerySchema.parse({
                cursorId: cursorId.toUpperCase(),
                cursorCreatedAt,
                direction: 'previous',
                limit: '10',
                order: 'name:ASC,createdAt:DESC,id:ASC',
            })
        ).toEqual({
            cursorId,
            cursorCreatedAt: new Date('2026-12-18T10:00:00Z'),
            direction: 'previous',
            limit: 10,
            order: [
                { field: 'name', direction: 'ASC' },
                { field: 'createdAt', direction: 'DESC' },
                { field: 'id', direction: 'ASC' },
            ],
        });
        expect(
            CursorPaginationQuerySchema.parse({
                cursorId,
                cursorCreatedAt: '2026-12-18T10:00:00Z',
            }).cursorCreatedAt
        ).toEqual(new Date('2026-12-18T10:00:00Z'));
    });

    test.each([
        { cursorId },
        { cursorCreatedAt },
        { cursorId: 'invalid', cursorCreatedAt },
        { cursorId: [cursorId], cursorCreatedAt },
        { cursorId, cursorCreatedAt: '' },
        { cursorId, cursorCreatedAt: 'invalid' },
        { cursorId, cursorCreatedAt: '2026-02-30T00:00:00Z' },
        { cursorId, cursorCreatedAt: '2026-12-18' },
        { cursorId, cursorCreatedAt: '2026-12-18T10:00:00' },
        { cursorId, cursorCreatedAt: [cursorCreatedAt] },
        { cursorId, cursorCreatedAt: 0 },
        { cursorId, cursorCreatedAt: null },
        { direction: 'NEXT' },
        { direction: ['next', 'previous'] },
        { limit: '0' },
        { limit: '1.5' },
        { limit: '101' },
        { limit: 'invalid' },
        { order: 'id:ASC,id:DESC' },
        { order: 'id:asc' },
        { order: 'id;DROP TABLE:ASC' },
    ])('rejects malformed query parameters (%j)', (query) => {
        // ARRANGE
        // ACT
        const actual = CursorPaginationQuerySchema.safeParse(query).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});

describe('createCursorPaginationQuerySchema', () => {
    test('preserves defaults and output types while parsing extensions once', () => {
        // ARRANGE
        const query = createCursorPaginationQuerySchema({
            status: z.enum(['active', 'suspended']).default('active'),
            search: z.string().transform((value) => `${value}!`),
        });
        // ACT
        const parsed = query.parse({ search: 'example' });

        // ASSERT
        expect(parsed).toEqual({
            direction: 'next',
            limit: 20,
            status: 'active',
            search: 'example!',
        });
        expectTypeOf(parsed).toEqualTypeOf<{
            cursorId?: string;
            cursorCreatedAt?: Date;
            direction: 'next' | 'previous';
            limit: number;
            order?: { field: string; direction: 'ASC' | 'DESC' }[];
            status: 'active' | 'suspended';
            search: string;
        }>();
        expect(query.safeParse({ search: 'example', status: 'unknown' }).success).toBe(false);
    });

    test('applies endpoint ordering restrictions and retains cursor validation after extension', () => {
        // ARRANGE
        const query = createCursorPaginationQuerySchema({
            order: createOrderQuerySchema(
                z.object({ id: z.string(), name: z.string() })
            ).optional(),
        });

        // ACT
        const actual = query.parse({
            cursorId,
            cursorCreatedAt,
            limit: '10',
            order: 'name:DESC,id:ASC',
        });

        // ASSERT
        expect(actual).toEqual({
            cursorId,
            cursorCreatedAt: new Date('2026-12-18T10:00:00Z'),
            direction: 'next',
            limit: 10,
            order: [
                { field: 'name', direction: 'DESC' },
                { field: 'id', direction: 'ASC' },
            ],
        });
        expect(query.parse({})).toEqual({ direction: 'next', limit: 20 });
        for (const input of [
            { cursorId },
            { cursorCreatedAt },
            { limit: '0' },
            { limit: '101' },
            { order: 'privateColumn:ASC' },
            { order: 'id:asc' },
            { order: 'id:ASC,id:DESC' },
        ]) {
            expect(query.safeParse(input).success).toBe(false);
        }
    });

    test('generates OpenAPI parameters and cursor response metadata', () => {
        // ARRANGE
        const query = createCursorPaginationQuerySchema({ status: z.string().optional() });
        // ACT
        const document = createDocument({
            openapi: '3.1.0',
            info: { title: 'Cursor pagination', version: '1' },
            paths: {
                '/items': {
                    get: {
                        requestParams: { query },
                        responses: {
                            200: {
                                description: 'OK',
                                content: {
                                    'application/json': {
                                        schema: createCursorPaginatedResponseSchema(z.string()),
                                    },
                                },
                            },
                        },
                    },
                },
            },
        });

        // ASSERT
        expect(document.paths?.['/items']?.get?.parameters).toMatchObject([
            { name: 'cursorId', in: 'query' },
            {
                name: 'cursorCreatedAt',
                in: 'query',
                schema: { type: 'string', format: 'date-time' },
            },
            { name: 'direction', in: 'query' },
            { name: 'limit', in: 'query' },
            { name: 'order', in: 'query' },
            { name: 'status', in: 'query' },
        ]);
        expect(document.components?.schemas).toMatchObject({
            CursorPaginationMetadata: {
                type: 'object',
                properties: {
                    limit: { type: 'integer', minimum: 1, maximum: 100 },
                    hasNext: { type: 'boolean' },
                    hasPrevious: { type: 'boolean' },
                    next: {
                        anyOf: [
                            { $ref: '#/components/schemas/PaginationCursor' },
                            { type: 'null' },
                        ],
                    },
                    previous: {
                        anyOf: [
                            { $ref: '#/components/schemas/PaginationCursor' },
                            { type: 'null' },
                        ],
                    },
                },
                required: ['limit', 'hasNext', 'hasPrevious', 'next', 'previous'],
                additionalProperties: false,
            },
            PaginationCursor: {
                type: 'object',
                properties: {
                    id: { type: 'string', format: 'uuid' },
                    createdAt: {
                        type: 'string',
                        format: 'date-time',
                    },
                },
                required: ['id', 'createdAt'],
            },
        });
    });
});
