import { describe, expect, test } from 'vitest';
import { ZodError } from 'zod';

import {
    toDiskSpaceDTO,
    toQuotaStorageDTO,
    toReservedStorageDTO,
    toStorageDTO,
    toUsedStorageDTO,
} from './storage.dto.ts';

describe('toStorageDTO', () => {
    test('computes the sum with bigint precision and returns JSON-safe decimal strings', () => {
        // ARRANGE
        const dto = toStorageDTO({
            totalQuotaBytes: 18_446_744_073_709_551_616n,
            usedBytes: 9_007_199_254_740_993n,
            reservedBytes: 2n,
        });
        const serialized = JSON.stringify(dto);

        // ACT
        const actual = JSON.parse(serialized);

        // ASSERT
        expect(actual).toEqual({
            totalQuotaBytes: '18446744073709551616',
            usedBytes: '9007199254740993',
            reservedBytes: '2',
            sumedUsedBytes: '9007199254740995',
        });
    });

    test('supports empty storage with zero quota', () => {
        // ARRANGE
        // ACT
        const actual = toStorageDTO({ totalQuotaBytes: 0n, usedBytes: 0n, reservedBytes: 0n });

        // ASSERT
        expect(actual).toEqual({
            totalQuotaBytes: '0',
            usedBytes: '0',
            reservedBytes: '0',
            sumedUsedBytes: '0',
        });
    });
});

describe('toDiskSpaceDTO', () => {
    test('serializes bigint byte counts without losing precision', () => {
        // ARRANGE
        const dto = toDiskSpaceDTO({
            available: 9_007_199_254_740_993n,
            maximum: 18_446_744_073_709_551_616n,
            used: 9_223_372_036_854_775_808n,
        });
        const serialized = JSON.stringify(dto);

        // ACT
        const actual = JSON.parse(serialized);

        // ASSERT
        expect(actual).toEqual({
            available: '9007199254740993',
            maximum: '18446744073709551616',
            used: '9223372036854775808',
        });
    });

    test('supports zero available space and zero capacity', () => {
        // ARRANGE
        // ACT
        const actual = toDiskSpaceDTO({ available: 0n, maximum: 0n, used: 0n });

        // ASSERT
        expect(actual).toEqual({
            available: '0',
            maximum: '0',
            used: '0',
        });
    });

    test.each(['available', 'maximum', 'used'] as const)(
        'rejects negative %s byte counts',
        (field) => {
            // ARRANGE
            // ACT
            const act = toDiskSpaceDTO.bind(undefined, {
                available: 0n,
                maximum: 100n,
                used: 0n,
                [field]: -1n,
            });

            // ASSERT
            expect(act).toThrow(ZodError);
        }
    );
});

describe('toUsedStorageDTO', () => {
    test.each([0n, 18_446_744_073_709_551_616n])(
        'serializes only exact used bytes (%s)',
        (usedBytes) => {
            // ARRANGE
            const serialized = JSON.stringify(toUsedStorageDTO(usedBytes));

            // ACT
            const actual = JSON.parse(serialized);

            // ASSERT
            expect(actual).toEqual({ usedBytes: usedBytes.toString() });
        }
    );

    test('rejects negative usage', () => {
        // ARRANGE
        // ACT
        const act = toUsedStorageDTO.bind(undefined, -1n);

        // ASSERT
        expect(act).toThrow(ZodError);
    });
});

describe('toReservedStorageDTO', () => {
    test.each([0n, 18_446_744_073_709_551_616n])(
        'serializes only exact reserved bytes (%s)',
        (reservedBytes) => {
            // ARRANGE
            const serialized = JSON.stringify(toReservedStorageDTO(reservedBytes));

            // ACT
            const actual = JSON.parse(serialized);

            // ASSERT
            expect(actual).toEqual({ reservedBytes: reservedBytes.toString() });
        }
    );

    test('rejects negative reservations', () => {
        // ARRANGE
        // ACT
        const act = toReservedStorageDTO.bind(undefined, -1n);

        // ASSERT
        expect(act).toThrow(ZodError);
    });
});

describe('toQuotaStorageDTO', () => {
    test.each([0n, 18_446_744_073_709_551_616n])(
        'serializes only exact quota bytes (%s)',
        (quotaBytes) => {
            // ARRANGE
            const serialized = JSON.stringify(toQuotaStorageDTO(quotaBytes));

            // ACT
            const actual = JSON.parse(serialized);

            // ASSERT
            expect(actual).toEqual({ quotaBytes: quotaBytes.toString() });
        }
    );

    test('rejects negative quota', () => {
        // ARRANGE
        // ACT
        const act = toQuotaStorageDTO.bind(undefined, -1n);

        // ASSERT
        expect(act).toThrow(ZodError);
    });
});
