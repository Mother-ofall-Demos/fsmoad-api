import { describe, expect, test, vi } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { Id as ApplicationId } from '../../application/id.vo.ts';
import { Id } from './id.vo.ts';

describe('Request Log Id', () => {
    const uuid = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

    test('generates a canonical ID while retaining the request log identity type', () => {
        // ARRANGE
        const generate = vi.fn(() => uuid.toUpperCase());
        // ACT
        const id = Id.generate({ generate });

        // ASSERT
        expect(id).toBeInstanceOf(Id);
        expect(id.value).toBe(uuid);
        expect(Id.isValid(id.value)).toBe(true);
        expect(id.equals(Id.from(uuid))).toBe(true);
        expect(id.equals(ApplicationId.from(uuid))).toBe(false);
    });

    test('rehydrates an uppercase UUID as a canonical request log ID', () => {
        // ARRANGE
        // ACT
        const actual = Id.isValid(uuid.toUpperCase());

        // ASSERT
        expect(actual).toBe(true);
        const id = Id.from(uuid.toUpperCase());

        expect(id).toBeInstanceOf(Id);
        expect(id.value).toBe(uuid);
        expect(id.equals(Id.from('8b376e46-c2fc-4f75-a224-5e11f8cf0101'))).toBe(false);
    });

    test.each(['', 'invalid', `request-${uuid}`, `${uuid}\n`, ` ${uuid}`, `${uuid} `])(
        'rejects an invalid ID from persisted or generated input: %j',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Id.isValid(value);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => Id.from(value)).toThrow(DomainError);
            expect(() => Id.generate({ generate: () => value })).toThrow(DomainError);
        }
    );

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
