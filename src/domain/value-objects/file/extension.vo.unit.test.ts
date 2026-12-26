import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Extension } from './extension.vo.ts';

describe('File Extension', () => {
    test.each(['a', 'PDF', 'jpeg-2000', 'file_type', 'a'.repeat(20)])(
        'accepts and preserves valid extensions',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Extension.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const extension = Extension.from(value);
            expect(extension.value).toBe(value);
            expect(extension.equals(Extension.from(value))).toBe(true);
            expect(extension.equals(Extension.from('other'))).toBe(false);
        }
    );

    test.each(['', '.pdf', '-pdf', '_pdf', 'a'.repeat(21), 'two words', 'é', 'pdf\n'])(
        'rejects invalid extensions: %j',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Extension.isValid(value);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => Extension.from(value)).toThrow(DomainError);
        }
    );
});
