import { describe, expect, test } from 'vitest';

import { FileNameConflictQuerySchema } from './file-name-conflict.schema.ts';

describe('FileNameConflictQuerySchema', () => {
    test.each([
        [{}, false],
        [{ autoConfigName: 'false' }, false],
        [{ autoConfigName: 'true' }, true],
    ])('parses %j as %s', (query, autoConfigName) => {
        // ARRANGE
        // ACT
        const actual = FileNameConflictQuerySchema.parse(query);

        // ASSERT
        expect(actual).toEqual({ autoConfigName });
    });

    test('rejects invalid values', () => {
        // ARRANGE
        // ACT
        const actual = FileNameConflictQuerySchema.safeParse({ autoConfigName: 'yes' }).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
