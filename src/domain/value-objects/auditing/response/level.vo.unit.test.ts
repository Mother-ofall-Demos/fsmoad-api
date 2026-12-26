import { describe, expect, test } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { Level } from './level.vo.ts';
import { Message } from './message.vo.ts';

describe('Response Level', () => {
    test.each(['trace', 'debug', 'info', 'warn', 'error', 'fatal'])(
        'accepts the supported response level %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Level.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const level = Level.from(value);
            expect(level).toBeInstanceOf(Level);
            expect(level.value).toBe(value);
            expect(level.equals(Level.from(value))).toBe(true);
        }
    );

    test.each([
        '',
        'TRACE',
        'Info',
        'warning',
        'critical',
        ' info',
        'info ',
        'info\n',
        null,
        undefined,
        42,
        true,
        {},
        [],
    ])('rejects an unsupported level or non-string value: %o', (value) => {
        // ARRANGE
        // ACT
        const actual = Level.isValid(value as string);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Level.from(value as string)).toThrow(DomainError);
        expect(() => Level.from(value as string)).toThrow(`Invalid response level: ${value}`);
    });

    test('compares both the level value and the concrete value-object type', () => {
        // ARRANGE
        const level = Level.from('info');
        // ACT
        const actual = level.equals(Level.from('debug'));

        // ASSERT
        expect(actual).toBe(false);
        expect(Message.from('info').equals(level)).toBe(false);
        expect(level.equals()).toBe(false);
    });
});
