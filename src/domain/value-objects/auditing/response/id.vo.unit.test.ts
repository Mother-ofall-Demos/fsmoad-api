import { describe, expect, test, vi } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { Id as ApplicationId } from '../../application/id.vo.ts';
import { Id as RequestLogId } from '../request/id.vo.ts';
import { Id } from './id.vo.ts';

describe('Response Log Id', () => {
    const uuid = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

    test('generates a canonical UUID while retaining the response log identity type', () => {
        // ARRANGE
        const generate = vi.fn(() => uuid.toUpperCase());
        // ACT
        const id = Id.generate({ generate });

        // ASSERT
        expect(id).toBeInstanceOf(Id);
        expect(id.value).toBe(uuid);
        expect(Id.isValid(id.value)).toBe(true);
        expect(id.equals(Id.from(uuid))).toBe(true);
        expect(id.equals(RequestLogId.from(uuid))).toBe(false);
        expect(id.equals(ApplicationId.from(uuid))).toBe(false);
    });

    test.each([uuid, uuid.toUpperCase()])('rehydrates a canonical response log ID: %s', (value) => {
        // ARRANGE
        // ACT
        const actual = Id.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        const id = Id.from(value);
        expect(id).toBeInstanceOf(Id);
        expect(id.value).toBe(uuid);
    });

    test('distinguishes different UUIDs and a missing value object', () => {
        // ARRANGE
        const id = Id.from(uuid);
        // ACT
        const actual = id.equals(Id.from('8b376e46-c2fc-4f75-a224-5e11f8cf0101'));

        // ASSERT
        expect(actual).toBe(false);
        expect(id.equals()).toBe(false);
    });

    test.each([
        '',
        'invalid',
        `request-${uuid}`,
        uuid.slice(0, -1),
        `${uuid}\n`,
        ` ${uuid}`,
        `${uuid} `,
        null,
        undefined,
        42,
        true,
        {},
        [],
    ])('rejects an invalid persisted or generated ID: %o', (value) => {
        // ARRANGE
        // ACT
        const actual = Id.isValid(value as string);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Id.from(value as string)).toThrow(DomainError);
        expect(() => Id.from(value as string)).toThrow('Invalid ID');
        expect(() => Id.generate({ generate: () => value as string })).toThrow(DomainError);
    });

    test('propagates ID generator failures', () => {
        // ARRANGE
        const error = new Error('ID generation failed');
        const generate = vi.fn(() => {
            throw error;
        });

        // ACT
        const act = Id.generate.bind(Id, { generate });

        // ASSERT
        expect(act).toThrow(error);
    });
});
