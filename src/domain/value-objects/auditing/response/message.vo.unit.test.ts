import { describe, expect, test } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { ContentType } from './content-type.vo.ts';
import { Message } from './message.vo.ts';

describe('Response Message', () => {
    test.each([
        'a',
        'OK',
        'File not found',
        'Αποτυχία λήψης',
        'Error\nAdditional context',
        ' Message ',
        ' ',
    ])('preserves a nonempty message exactly as supplied: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = Message.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        const message = Message.from(value);
        expect(message).toBeInstanceOf(Message);
        expect(message.value).toBe(value);
        expect(message.equals(Message.from(value))).toBe(true);
    });

    test.each(['', null, undefined, 42, true, 1n, {}, []])(
        'rejects an invalid message: %o',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Message.isValid(value as string);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => Message.from(value as string)).toThrow(DomainError);
            expect(() => Message.from(value as string)).toThrow('Invalid message');
        }
    );

    test('compares both the message value and the concrete value-object type', () => {
        // ARRANGE
        const message = Message.from('OK');
        // ACT
        const actual = message.equals(Message.from('Not Found'));

        // ASSERT
        expect(actual).toBe(false);
        expect(message.equals(ContentType.from('OK'))).toBe(false);
        expect(message.equals()).toBe(false);
    });
});
