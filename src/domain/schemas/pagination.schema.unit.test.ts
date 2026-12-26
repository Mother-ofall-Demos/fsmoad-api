import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import { createPaginatedResult } from '../shared/pagination.ts';
import { createPaginatedResponseSchema, PaginationSchema } from './pagination.schema.ts';

describe('pagination schemas', () => {
    test('accepts numeric domain inputs without HTTP string coercion', () => {
        // ARRANGE
        // ACT
        const actual = PaginationSchema.safeParse({ page: 3, limit: 10 }).success;

        // ASSERT
        expect(actual).toBe(true);
        expect(PaginationSchema.safeParse({ page: '3', limit: '10' }).success).toBe(false);
    });

    test('validates the item type in paginated collections', () => {
        // ARRANGE
        const page = createPaginatedResult([1, 2], 12, { page: 2, limit: 10 });
        const collectionSchema = createPaginatedResponseSchema(z.number());
        // ACT
        const actual = collectionSchema.parse(page);

        // ASSERT
        expect(actual).toEqual(page);
        expect(collectionSchema.safeParse({ ...page, data: ['wrong type'] }).success).toBe(false);
    });
});
