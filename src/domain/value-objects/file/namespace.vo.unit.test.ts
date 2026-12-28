import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Namespace } from './namespace.vo.ts';

describe('File Namespace', () => {
    test.each(['.', '..', 'a\0b', '\uD800', '界'.repeat(34)])(
        'rejects namespace %j for new writes',
        (value) => {
            // ACT
            const write = () => Namespace.forWrite(value);

            // ASSERT
            expect(write).toThrow(DomainError);
            expect(Namespace.from(value).value).toBe(value);
        }
    );

    test.each(['a', 'documents/images', 'spaces allowed', 'x'.repeat(64)])(
        'preserves namespaces within the length bounds',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Namespace.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const namespace = Namespace.from(value);
            expect(namespace.value).toBe(value);
            expect(namespace.equals(Namespace.from(value))).toBe(true);
            expect(namespace.equals(Namespace.from('other'))).toBe(false);
        }
    );

    test.each(['', 'x'.repeat(65)])('rejects namespaces outside the length bounds', (value) => {
        // ARRANGE
        // ACT
        const actual = Namespace.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Namespace.from(value)).toThrow(DomainError);
    });
});
