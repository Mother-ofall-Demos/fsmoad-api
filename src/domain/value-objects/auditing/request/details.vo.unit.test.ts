import { describe, expect, test } from 'vitest';

import type { JsonType } from '../../../schemas/json.schema.ts';
import { Details } from './details.vo.ts';

describe('Request Details', () => {
    const properties = {
        actualEndpoint: '/files/42',
        pathParams: { fileId: '42' },
        queryParams: { fields: ['id', 'name'], includeDeleted: false, page: 1, filter: null },
        body: { nested: { tags: ['example', 2, true, null] } },
    };

    test('rehydrates the actual endpoint and each JSON section', () => {
        // ARRANGE
        // ACT
        const actual = Details.isValid(properties);

        // ASSERT
        expect(actual).toBe(true);
        const details = Details.from(properties);

        expect(details).toBeInstanceOf(Details);
        expect({
            actualEndpoint: details.actualEndpoint,
            pathParams: details.pathParams,
            queryParams: details.queryParams,
            body: details.body,
        }).toEqual(properties);
    });

    test('copies the properties so replacing input fields does not change the details', () => {
        // ARRANGE
        const input = { ...properties };
        const details = Details.from(input);

        input.actualEndpoint = '/files/99';
        input.pathParams = { fileId: '99' };
        input.queryParams = { ...properties.queryParams, page: 2 };
        // ACT
        input.body = { nested: { tags: ['changed'] } };

        // ASSERT
        expect({
            actualEndpoint: details.actualEndpoint,
            pathParams: details.pathParams,
            queryParams: details.queryParams,
            body: details.body,
        }).toEqual(properties);
    });

    test('preserves endpoint whitespace when rehydrating validated input', () => {
        // ARRANGE
        const input = { ...properties, actualEndpoint: ' /files/42 ' };
        // ACT
        const actual = Details.isValid(input);

        // ASSERT
        expect(actual).toBe(true);
        expect(Details.from(input).actualEndpoint).toBe(input.actualEndpoint);
    });

    const jsonValues: JsonType[] = [
        null,
        true,
        false,
        0,
        -1.5,
        '',
        'text',
        [],
        {},
        ['text', 1, false, null],
        { nested: { values: [1, 'text', null], enabled: true } },
    ];

    test.each(jsonValues)('accepts JSON values in every request section: %j', (value) => {
        // ARRANGE
        const input = {
            actualEndpoint: '/files',
            pathParams: value,
            queryParams: value,
            body: value,
        };
        // ACT
        const actual = Details.isValid(input);

        // ASSERT
        expect(actual).toBe(true);

        const details = Details.from(input);
        expect({
            actualEndpoint: details.actualEndpoint,
            pathParams: details.pathParams,
            queryParams: details.queryParams,
            body: details.body,
        }).toEqual(input);
    });

    describe.each(['pathParams', 'queryParams', 'body'] as const)('%s validation', (field) => {
        test.each([
            { description: 'undefined', value: undefined },
            { description: 'bigint', value: 1n },
            { description: 'NaN', value: Number.NaN },
            { description: 'infinity', value: Number.POSITIVE_INFINITY },
            { description: 'a function', value: () => 'value' },
            { description: 'a symbol', value: Symbol('value') },
            { description: 'a Date', value: new Date('2026-12-16T10:00:00.000Z') },
            { description: 'a Map', value: new Map() },
            { description: 'a nested undefined property', value: { nested: { value: undefined } } },
            { description: 'an undefined array entry', value: [undefined] },
        ])('rejects $description', ({ value }) => {
            // ARRANGE
            // ACT
            const actual = Details.isValid({ ...properties, [field]: value });

            // ASSERT
            expect(actual).toBe(false);
        });
    });

    test.each(['', ' ', 'files', '/files/a b'])(
        'rejects an invalid actual endpoint: %j',
        (actualEndpoint) => {
            // ARRANGE
            // ACT
            const actual = Details.isValid({ ...properties, actualEndpoint });

            // ASSERT
            expect(actual).toBe(false);
        }
    );

    test.each(['actualEndpoint', 'pathParams', 'queryParams', 'body'] as const)(
        'rejects details missing the required %s field',
        (field) => {
            // ARRANGE
            const input = { ...properties };
            Reflect.deleteProperty(input, field);
            // ACT
            const actual = Details.isValid(input);

            // ASSERT
            expect(actual).toBe(false);
        }
    );

    test.each([null, undefined, 'details', 42, [], {}])(
        'rejects an invalid details record: %j',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Details.isValid(value as Parameters<typeof Details.isValid>[0]);

            // ASSERT
            expect(actual).toBe(false);
        }
    );

    test('compares nested JSON by value rather than by reference', () => {
        // ARRANGE
        const details = Details.from(properties);
        // ACT
        const copy = structuredClone(properties);

        // ASSERT
        expect(copy.body).not.toBe(properties.body);
        expect(details.equals(Details.from(copy))).toBe(true);
        expect(details.equals()).toBe(false);
    });

    test.each(['actualEndpoint', 'pathParams', 'queryParams', 'body'] as const)(
        'includes %s in value equality',
        (field) => {
            // ARRANGE
            const different = {
                ...properties,
                [field]: field === 'actualEndpoint' ? '/files/99' : { changed: true },
            };

            // ACT
            const actual = Details.from(properties).equals(Details.from(different));

            // ASSERT
            expect(actual).toBe(false);
        }
    );
});
