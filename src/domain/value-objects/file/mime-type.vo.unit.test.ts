import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { MimeType } from './mime-type.vo.ts';

describe('File MimeType', () => {
    test.each(['text/plain', 'application/pdf', 'application/vnd.api+json', 'IMAGE/SVG+XML'])(
        'accepts and preserves MIME types: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = MimeType.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const mimeType = MimeType.from(value);
            expect(mimeType.value).toBe(value);
            expect(mimeType.equals(MimeType.from(value))).toBe(true);
            expect(mimeType.equals(MimeType.from('image/png'))).toBe(false);
        }
    );

    test.each([
        '',
        'text',
        '/plain',
        'text/',
        'text/plain; charset=utf-8',
        'text /plain',
        '*/plain',
        'text/plain\n',
    ])('rejects invalid MIME types: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = MimeType.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => MimeType.from(value)).toThrow(DomainError);
    });
});
