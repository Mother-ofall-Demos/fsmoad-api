import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import { createOrderQuerySchema } from './order.schema.ts';

describe('createOrderQuerySchema', () => {
    test('rejects SQL fragments, repeated keys, and nonpublic fields', () => {
        // ARRANGE
        const query = createOrderQuerySchema(z.object({ id: z.string(), name: z.string() }));
        // ACT
        const actual = query.parse('name:DESC,id:ASC');

        // ASSERT
        expect(actual).toEqual([
            { field: 'name', direction: 'DESC' },
            { field: 'id', direction: 'ASC' },
        ]);
        for (const value of ['id:DESC,id:ASC', 'id:asc', 'password:ASC', 'id;DROP TABLE:ASC']) {
            expect(query.safeParse(value).success).toBe(false);
        }
    });
});
