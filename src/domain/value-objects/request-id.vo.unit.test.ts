import { describe, expect, test } from 'vitest';

import { DomainError } from '../errors/domain.error.ts';
import { Id } from './id.vo.ts';
import { RequestId } from './request-id.vo.ts';

describe('RequestId', () => {
    const uuid = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

    test('prefixes a fresh cryptographic UUID for every generated request ID', () => {
        // ARRANGE
        // ACT
        const first = RequestId.generate();
        const second = RequestId.generate();
        // ASSERT
        expect(first).toBeInstanceOf(RequestId);
        expect(second).toBeInstanceOf(RequestId);
        expect(first.value).toMatch(/^request-[a-f0-9-]{36}$/);
        expect(second.value).toMatch(/^request-[a-f0-9-]{36}$/);
        expect(RequestId.isValid(first.value)).toBe(true);
        expect(RequestId.isValid(second.value)).toBe(true);
        expect(first.equals(RequestId.from(first.value))).toBe(true);
        expect(first.equals(second)).toBe(false);
    });

    test.each([`request-${uuid}`, `request-${uuid.toUpperCase()}`])(
        'rehydrates a valid request ID without changing its case: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = RequestId.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const requestId = RequestId.from(value);
            expect(requestId).toBeInstanceOf(RequestId);
            expect(requestId.value).toBe(value);
            expect(requestId.equals(RequestId.from(value))).toBe(true);
        }
    );

    test.each([
        '',
        uuid,
        'request-',
        'request-not-a-uuid',
        `other-${uuid}`,
        `REQUEST-${uuid}`,
        `request-request-${uuid}`,
        ` request-${uuid}`,
        `request-${uuid} `,
        `request-${uuid}\n`,
        `request-${uuid}-extra`,
        null,
        undefined,
        42,
        {},
        [],
    ])('rejects an invalid request ID: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = RequestId.isValid(value as string);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => RequestId.from(value as string)).toThrow(DomainError);
        expect(() => RequestId.from(value as string)).toThrow('Invalid RequestId');
    });

    test('distinguishes the HTTP request ID from a plain UUID', () => {
        // ARRANGE
        // ACT
        const actual = RequestId.from(`request-${uuid}`).equals(Id.from(uuid));

        // ASSERT
        expect(actual).toBe(false);
    });
});
