import { describe, expect, test, vi } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Id as ChunkId } from './chunk-id.vo.ts';
import { Id } from './session-id.vo.ts';

describe('Upload session ID', () => {
    const uuid = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

    test('generates and rehydrates a canonical session ID', () => {
        // ARRANGE
        const generate = vi.fn(() => uuid.toUpperCase());
        const id = Id.generate({ generate });

        // ACT
        const actual = Id.isValid(uuid.toUpperCase());

        // ASSERT
        expect(actual).toBe(true);
        expect(id).toBeInstanceOf(Id);
        expect(id.value).toBe(uuid);
        expect(id.equals(Id.from(uuid))).toBe(true);
        expect(id.equals(ChunkId.from(uuid))).toBe(false);
    });

    test.each(['', 'invalid', `${uuid}\n`])('rejects an invalid session ID (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = Id.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Id.from(value)).toThrow(DomainError);
        expect(() => Id.generate({ generate: () => value })).toThrow(DomainError);
    });
});
