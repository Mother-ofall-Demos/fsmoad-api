import { describe, expect, test } from 'vitest';

import { StorageObjectNameSchema } from './object.schema.ts';

const objectId = '550e8400-e29b-41d4-a716-446655440000';
const fileId = '018fe618-6036-7e30-832a-fc1f45d61d7d';

describe('storage object names', () => {
    test('accepts exactly two UUIDs in object and file order', () => {
        // ARRANGE
        const name = `${objectId}_${fileId}`;

        // ACT
        const actual = StorageObjectNameSchema.parse(name);

        // ASSERT
        expect(actual).toBe(name);
    });

    test.each([
        '',
        objectId,
        `${objectId}_`,
        `_${fileId}`,
        `invalid_${fileId}`,
        `${objectId}_invalid`,
        `${objectId}_${fileId}_extra`,
        `${objectId}/${fileId}`,
        null,
    ])('rejects invalid object names (%j)', (name) => {
        // ARRANGE
        // ACT
        const actual = StorageObjectNameSchema.safeParse(name).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
