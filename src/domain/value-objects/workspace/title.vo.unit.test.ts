import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Title } from './title.vo.ts';

describe('Workspace Title', () => {
    test.each(['A', 'x'.repeat(255), ' A title '])('preserves valid titles: %s', (value) => {
        // ARRANGE
        const title = Title.from(value);
        // ACT
        const actual = Title.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        expect(title.value).toBe(value);
        expect(title.equals(Title.from(value))).toBe(true);
        expect(title.equals(Title.from('other'))).toBe(false);
    });

    test.each(['', 'x'.repeat(256)])('rejects titles outside the length bounds', (value) => {
        // ARRANGE
        // ACT
        const actual = Title.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Title.from(value)).toThrow(DomainError);
    });
});
