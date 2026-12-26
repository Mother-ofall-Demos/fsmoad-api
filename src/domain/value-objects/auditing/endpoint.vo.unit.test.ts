import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Endpoint } from './endpoint.vo.ts';

describe('Auditing Endpoint', () => {
    test.each([
        '/',
        '*',
        '//files',
        '/files/',
        '/files//42',
        '/a',
        '/files',
        '/files/42',
        '/workspaces/:workspaceId/files/:fileId',
        '/files/{fileId}',
        '/v1/my-file.json',
    ])('accepts a valid endpoint: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = Endpoint.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        const endpoint = Endpoint.from(value);
        expect(endpoint).toBeInstanceOf(Endpoint);
        expect(endpoint.value).toBe(value);
        expect(endpoint.equals(Endpoint.from(value))).toBe(true);
    });

    test.each([' /files ', '\t/files\n'])(
        'validates trimmed input while preserving its original value: %j',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Endpoint.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(Endpoint.from(value).value).toBe(value);
        }
    );

    test.each([
        '',
        ' ',
        'files',
        '/files/a b',
        '/files/a\tb',
        '/files/a\nb',
        null,
        undefined,
        42,
        {},
        [],
    ])('rejects an invalid endpoint: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = Endpoint.isValid(value as string);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Endpoint.from(value as string)).toThrow(DomainError);
        expect(() => Endpoint.from(value as string)).toThrow(`Invalid request endpoint: ${value}`);
    });

    test('distinguishes different endpoint values', () => {
        // ARRANGE
        // ACT
        const actual = Endpoint.from('/files').equals(Endpoint.from('/workspaces'));

        // ASSERT
        expect(actual).toBe(false);
    });
});
