import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Name } from './name.vo.ts';

describe('Application Name', () => {
    test('preserves nonempty names and compares their values', () => {
        // ARRANGE
        const name = Name.from('Example');
        // ACT
        const actual = Name.isValid('Example');

        // ASSERT
        expect(actual).toBe(true);
        expect(name.value).toBe('Example');
        expect(name.equals(Name.from('Example'))).toBe(true);
        expect(name.equals(Name.from('Other'))).toBe(false);
        expect(Name.from(' Example ').value).toBe(' Example ');
    });

    test('rejects empty names with a domain error', () => {
        // ARRANGE
        // ACT
        const actual = Name.isValid('');

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Name.from('')).toThrow(DomainError);
    });
});
