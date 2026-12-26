import { describe, expect, test } from 'vitest';

import { ValueObject } from './value-object.base.ts';

describe('value-object.base', () => {
    class Data extends ValueObject<object> {
        constructor(properties: object) {
            super(properties);
        }
    }

    test('distinguishes array lengths and arrays from objects with an array prototype', () => {
        // ARRANGE
        const arrayLike = Object.create(Array.prototype) as object;
        // ACT
        const actual = new Data({ value: [] }).equals(new Data({ value: [1] }));

        // ASSERT
        expect(actual).toBe(false);
        expect(new Data({ value: [] }).equals(new Data({ value: arrayLike }))).toBe(false);
        expect(new Data({ value: arrayLike }).equals(new Data({ value: [] }))).toBe(false);
    });

    test('compares null-prototype records and refuses unsupported object types', () => {
        // ARRANGE
        const first = Object.assign(Object.create(null) as object, { bytes: 10n });
        const second = Object.assign(Object.create(null) as object, { bytes: 10n });
        // ACT
        const actual = new Data({ value: first }).equals(new Data({ value: second }));

        // ASSERT
        expect(actual).toBe(true);
        expect(new Data({ value: new Map() }).equals(new Data({ value: new Map() }))).toBe(false);
    });

    test('value equality compares structured data and dates without serializing away distinctions', () => {
        // ARRANGE
        class Details extends ValueObject<{
            at: Date;
            values: { bytes: bigint; optional?: string }[];
        }> {
            constructor(at: Date, optional?: string) {
                super({ at, values: [{ bytes: 10n, optional }] });
            }
        }
        const first = new Details(new Date('2026-01-01T00:00:00Z'));
        // ACT
        const actual = first.equals(new Details(new Date('2026-01-01T00:00:00Z')));

        // ASSERT
        expect(actual).toBe(true);
        expect(first.equals(new Details(new Date('2026-01-02T00:00:00Z')))).toBe(false);
        expect(first.equals(new Details(new Date('2026-01-01T00:00:00Z'), 'present'))).toBe(false);
        expect(first.equals()).toBe(false);
        expect(first.toString()).toContain('10');
    });

    test('value equality retains array holes and symbol-keyed properties', () => {
        // ARRANGE
        class Details extends ValueObject<object> {
            constructor(properties: object) {
                super(properties);
            }
        }
        const key = Symbol('identity');
        // ACT
        const actual = new Details({ [key]: 1 }).equals(new Details({ [key]: 2 }));

        // ASSERT
        expect(actual).toBe(false);
        const sparse: unknown[] = Array.from({ length: 1 });
        delete sparse[0];
        expect(new Details({ values: sparse }).equals(new Details({ values: [undefined] }))).toBe(
            false
        );
    });
});
