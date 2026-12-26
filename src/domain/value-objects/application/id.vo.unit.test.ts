import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Id as BaseId } from '../id.vo.ts';
import { Id } from './id.vo.ts';

describe('Application Id', () => {
    const identity = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

    test('rehydrates and generates canonical application identities', () => {
        // ARRANGE
        // ACT
        const generated = Id.generate({ generate: () => identity.toUpperCase() });
        // ASSERT
        expect(generated).toBeInstanceOf(Id);
        expect(generated.value).toBe(identity);
        expect(generated.equals(Id.from(identity))).toBe(true);
        expect(generated.equals(BaseId.from(identity))).toBe(false);
        expect(Id.isValid(identity)).toBe(true);
    });

    test('rejects malformed identities from persistence and generators', () => {
        // ARRANGE
        // ACT
        const actual = Id.isValid('invalid');

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Id.from('invalid')).toThrow(DomainError);
        expect(() => Id.generate({ generate: () => 'invalid' })).toThrow(DomainError);
    });
});
