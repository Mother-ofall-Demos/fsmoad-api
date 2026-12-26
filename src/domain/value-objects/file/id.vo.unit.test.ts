import { describe, expect, test, vi } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Id as WorkspaceId } from '../workspace/id.vo.ts';
import { Id } from './id.vo.ts';

describe('File Id', () => {
    const uuid = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

    test('generates a canonical file ID and preserves its value-object type', () => {
        // ARRANGE
        const generate = vi.fn(() => uuid.toUpperCase());
        // ACT
        const id = Id.generate({ generate });

        // ASSERT
        expect(id).toBeInstanceOf(Id);
        expect(id.value).toBe(uuid);
        expect(Id.isValid(uuid)).toBe(true);
        expect(id.equals(Id.from(uuid))).toBe(true);
        expect(id.equals(WorkspaceId.from(uuid))).toBe(false);
    });

    test.each(['', 'invalid', `${uuid}\n`])('rejects an invalid ID: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = Id.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Id.from(value)).toThrow(DomainError);
        expect(() => Id.generate({ generate: () => value })).toThrow(DomainError);
    });
});
