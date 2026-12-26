import { describe, expect, test, vi } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { ObjectId } from './object-id.vo.ts';

describe('File ObjectId', () => {
    const uuid = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

    test('generates and rehydrates object IDs', () => {
        // ARRANGE
        const generateObjectId = vi.fn(() => uuid);
        // ACT
        const id = ObjectId.generate({ generateObjectId });

        // ASSERT
        expect(id.value).toBe(uuid);
        expect(ObjectId.isValid(uuid)).toBe(true);
        expect(id.equals(ObjectId.from(uuid))).toBe(true);
        expect(id.equals(ObjectId.from('c4a5d97b-7b50-46df-9889-c8f5fc17cc89'))).toBe(false);
    });

    test.each(['', 'invalid', `${uuid}\n`])('rejects invalid IDs: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = ObjectId.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => ObjectId.from(value)).toThrow(DomainError);
    });
});
