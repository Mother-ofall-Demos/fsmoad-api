import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Method } from './method.vo.ts';
import { Action } from './request/action.vo.ts';

describe('Auditing Method', () => {
    test.each(['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD', 'TRACE', 'QUERY'])(
        'accepts the supported HTTP method %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Method.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const method = Method.from(value);
            expect(method).toBeInstanceOf(Method);
            expect(method.value).toBe(value);
            expect(method.equals(Method.from(value))).toBe(true);
        }
    );

    test.each(['', 'get', 'post', 'CONNECT', ' GET', 'GET ', 'GET\n', null, undefined, 42])(
        'rejects an invalid method: %j',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Method.isValid(value as string);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => Method.from(value as string)).toThrow(DomainError);
            expect(() => Method.from(value as string)).toThrow(`Invalid request method: ${value}`);
        }
    );

    test('compares both the method value and the concrete value-object type', () => {
        // ARRANGE
        const method = Method.from('GET');
        // ACT
        const actual = method.equals(Method.from('POST'));

        // ASSERT
        expect(actual).toBe(false);
        expect(Action.from('GET').equals(method)).toBe(false);
    });
});
