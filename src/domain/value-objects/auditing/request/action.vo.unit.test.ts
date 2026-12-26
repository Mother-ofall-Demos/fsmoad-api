import { describe, expect, test } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { Endpoint } from '../endpoint.vo.ts';
import { Action } from './action.vo.ts';

describe('Request Action', () => {
    test.each(['a', 'upload-simple-file', 'files.create', 'GET_FILE_BY_ID', ' File created ', ' '])(
        'preserves a nonempty action: %j',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Action.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const action = Action.from(value);
            expect(action).toBeInstanceOf(Action);
            expect(action.value).toBe(value);
            expect(action.equals(Action.from(value))).toBe(true);
        }
    );

    test.each(['', null, undefined, 42, true, {}, []])('rejects an invalid action: %j', (value) => {
        // ARRANGE
        // ACT
        const actual = Action.isValid(value as string);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => Action.from(value as string)).toThrow(DomainError);
        expect(() => Action.from(value as string)).toThrow(`Invalid request action: ${value}`);
    });

    test('compares both the action value and the concrete value-object type', () => {
        // ARRANGE
        const action = Action.from('/files');
        // ACT
        const actual = action.equals(Action.from('upload-file'));

        // ASSERT
        expect(actual).toBe(false);
        expect(action.equals(Endpoint.from('/files'))).toBe(false);
        expect(action.equals()).toBe(false);
    });
});
