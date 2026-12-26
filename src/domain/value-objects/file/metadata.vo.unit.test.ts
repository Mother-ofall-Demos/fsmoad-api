import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Metadata } from './metadata.vo.ts';

describe('File Metadata', () => {
    test('parses nested JSON objects and compares their values', () => {
        // ARRANGE
        const value = { title: 'example', nested: { tags: ['one', 2, null], enabled: true } };
        const metadata = Metadata.from(JSON.stringify(value));
        // ACT
        const actual = Metadata.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        expect(metadata.value).toEqual(value);
        expect(metadata.equals(Metadata.from(JSON.stringify(value)))).toBe(true);
        expect(metadata.equals(Metadata.from('{}'))).toBe(false);
    });

    test('accepts an empty object', () => {
        // ARRANGE
        // ACT
        const actual = Metadata.from('{}').value;

        // ASSERT
        expect(actual).toEqual({});
    });

    test.each(['null', '[]', '"text"', '42', 'true'])(
        'rejects JSON values that are not objects: %s',
        (value) => {
            // ARRANGE
            // ACT
            const act = Metadata.from.bind(Metadata, value);

            // ASSERT
            expect(act).toThrow(DomainError);
        }
    );

    test('rejects malformed JSON and non-JSON metadata values', () => {
        // ARRANGE
        // ACT
        const act = Metadata.from.bind(Metadata, '{invalid');

        // ASSERT
        expect(act).toThrow(SyntaxError);
        expect(Metadata.isValid({ value: 1n })).toBe(false);
        expect(Metadata.isValid({ value: undefined })).toBe(false);
    });
});
