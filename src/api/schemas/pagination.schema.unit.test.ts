import { describe, expect, expectTypeOf, test } from 'vitest';
import { z } from 'zod';
import { createDocument } from 'zod-openapi';

import { createOrderQuerySchema } from './order.schema.ts';
import { createPaginationQuerySchema, PaginationQuerySchema } from './pagination.schema.ts';

describe('PaginationQuerySchema', () => {
    test('coerces URL strings and supplies defaults', () => {
        // ARRANGE
        // ACT
        const actual = PaginationQuerySchema.parse({ page: '3', limit: '10', order: 'id:DESC' });

        // ASSERT
        expect(actual).toEqual({
            page: 3,
            limit: 10,
            order: [{ field: 'id', direction: 'DESC' }],
        });
        expect(PaginationQuerySchema.parse({})).toEqual({ page: 1, limit: 20 });
    });

    test.each([
        { page: 0 },
        { page: 1.5 },
        { limit: 101 },
        { page: Number.MAX_SAFE_INTEGER, limit: 100 },
    ])('rejects invalid pagination or unsafe offsets (%j)', (input) => {
        // ARRANGE
        // ACT
        const actual = PaginationQuerySchema.safeParse(input).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});

describe('createPaginationQuerySchema', () => {
    test('preserves defaults and field types while parsing extensions once', () => {
        // ARRANGE
        const query = createPaginationQuerySchema({
            status: z.enum(['active', 'suspended']).default('active'),
            search: z.string().transform((value) => `${value}!`),
        });

        // ACT
        const parsed = query.parse({ search: 'example' });
        // ASSERT
        expect(parsed).toEqual({ page: 1, limit: 20, status: 'active', search: 'example!' });
        expectTypeOf(parsed).toEqualTypeOf<{
            page: number;
            limit: number;
            order?: { field: string; direction: 'ASC' | 'DESC' }[];
            status: 'active' | 'suspended';
            search: string;
        }>();
        expect(query.safeParse({ search: 'example', status: 'unknown' }).success).toBe(false);
    });

    test('applies endpoint ordering restrictions and keeps numeric query coercion', () => {
        // ARRANGE
        const query = createPaginationQuerySchema({
            order: createOrderQuerySchema(
                z.object({ id: z.string(), name: z.string() })
            ).optional(),
        });

        // ACT
        const actual = query.parse({ page: '2', limit: '10', order: 'name:DESC,id:ASC' });

        // ASSERT
        expect(actual).toEqual({
            page: 2,
            limit: 10,
            order: [
                { field: 'name', direction: 'DESC' },
                { field: 'id', direction: 'ASC' },
            ],
        });
        expect(query.parse({})).toEqual({ page: 1, limit: 20 });
        for (const order of ['privateColumn:ASC', 'id:asc', 'id:ASC,id:DESC']) {
            expect(query.safeParse({ order }).success).toBe(false);
        }
    });

    test('retains pagination bounds and offset validation after extension', () => {
        // ARRANGE
        // ACT
        const query = createPaginationQuerySchema({ status: z.string().optional() });

        // ASSERT
        for (const input of [
            { page: '0' },
            { page: '1.5' },
            { limit: '101' },
            { page: String(Number.MAX_SAFE_INTEGER), limit: '100' },
        ]) {
            expect(query.safeParse({ ...input, status: 'active' }).success).toBe(false);
        }
    });

    test('generates OpenAPI parameters for pagination and added fields', () => {
        // ARRANGE
        const query = createPaginationQuerySchema({ status: z.string().optional() });
        // ACT
        const document = createDocument({
            openapi: '3.1.0',
            info: { title: 'Pagination', version: '1' },
            paths: {
                '/items': {
                    get: {
                        requestParams: { query },
                        responses: { 200: { description: 'OK' } },
                    },
                },
            },
        });

        // ASSERT
        expect(document.paths?.['/items']?.get?.parameters).toMatchObject([
            { name: 'page', in: 'query' },
            { name: 'limit', in: 'query' },
            { name: 'order', in: 'query' },
            { name: 'status', in: 'query' },
        ]);
    });
});
