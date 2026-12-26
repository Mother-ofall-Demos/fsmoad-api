import { describe, expect, test } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { ContentType } from './content-type.vo.ts';
import { Message } from './message.vo.ts';

describe('Response ContentType', () => {
    test.each([
        'application/json',
        'application/json; charset=utf-8',
        'text/plain',
        'application/octet-stream',
        'Multipart/Form-Data; boundary=example',
        ' text/html ',
        'custom-type',
        ' ',
    ])('preserves a nonempty content type exactly as supplied: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = ContentType.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        const contentType = ContentType.from(value);
        expect(contentType).toBeInstanceOf(ContentType);
        expect(contentType.value).toBe(value);
        expect(contentType.equals(ContentType.from(value))).toBe(true);
    });

    test.each(['', null, undefined, 42, true, 1n, {}, []])(
        'rejects an invalid content type: %o',
        (value) => {
            // ARRANGE
            // ACT
            const actual = ContentType.isValid(value as string);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => ContentType.from(value as string)).toThrow(DomainError);
            expect(() => ContentType.from(value as string)).toThrow('Invalid content type');
        }
    );

    test('compares both the content type value and its concrete value-object type', () => {
        // ARRANGE
        const contentType = ContentType.from('application/json');
        // ACT
        const actual = contentType.equals(ContentType.from('text/plain'));

        // ASSERT
        expect(actual).toBe(false);
        expect(contentType.equals(ContentType.from('Application/Json'))).toBe(false);
        expect(contentType.equals(Message.from('application/json'))).toBe(false);
        expect(contentType.equals()).toBe(false);
    });
});
