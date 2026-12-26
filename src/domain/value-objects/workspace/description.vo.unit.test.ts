import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Description } from './description.vo.ts';

describe('Workspace Description', () => {
    test.each(['A', 'x'.repeat(1024), ' A description '])(
        'preserves valid descriptions: %s',
        (value) => {
            // ARRANGE
            const description = Description.from(value);
            // ACT
            const actual = Description.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(description.value).toBe(value);
            expect(description.equals(Description.from(value))).toBe(true);
            expect(description.equals(Description.from('other'))).toBe(false);
        }
    );

    test.each(['', 'x'.repeat(1025)])('rejects descriptions outside the length bounds', (value) => {
        // ARRANGE
        // ACT
        const actual = Description.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Description.from(value)).toThrow(DomainError);
    });
});
