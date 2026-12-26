import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import {
    DiskSpaceDTOSchema,
    DiskSpaceSchema,
    QuotaStorageDTOSchema,
    ReservedStorageDTOSchema,
    StorageDTOSchema,
    StorageSchema,
    UsedStorageDTOSchema,
} from './storage.schema.ts';

describe('StorageSchema', () => {
    test('validates exact bigint counters and their sum beyond the signed 64-bit range', () => {
        // ARRANGE
        const storage = {
            totalQuotaBytes: 18_446_744_073_709_551_616n,
            usedBytes: 9_223_372_036_854_775_807n,
            reservedBytes: 1n,
            sumedUsedBytes: 9_223_372_036_854_775_808n,
        };

        // ACT
        const actual = StorageSchema.parse(storage);

        // ASSERT
        expect(actual).toEqual(storage);
        expect(
            StorageSchema.safeParse({ ...storage, sumedUsedBytes: storage.usedBytes }).success
        ).toBe(false);
        for (const field of Object.keys(storage)) {
            expect(StorageSchema.safeParse({ ...storage, [field]: -1n }).success).toBe(false);
            expect(StorageSchema.safeParse({ ...storage, [field]: 1 }).success).toBe(false);
            expect(StorageSchema.safeParse({ ...storage, [field]: undefined }).success).toBe(false);
        }
    });
});

describe('StorageDTOSchema', () => {
    const storage = {
        totalQuotaBytes: '18446744073709551616',
        usedBytes: '9007199254740993',
        reservedBytes: '2',
        sumedUsedBytes: '9007199254740995',
    };

    test('normalizes decimal strings while preserving precision and checking the sum', () => {
        // ARRANGE
        // ACT
        const actual = StorageDTOSchema.parse({ ...storage, usedBytes: `0${storage.usedBytes}` });

        // ASSERT
        expect(actual).toEqual(storage);
        expect(StorageDTOSchema.safeParse({ ...storage, sumedUsedBytes: '0' }).success).toBe(false);
        for (const field of Object.keys(storage)) {
            for (const invalid of ['-1', '1.5', '1e3', '', 'invalid', 1, 1n, undefined]) {
                expect(StorageDTOSchema.safeParse({ ...storage, [field]: invalid }).success).toBe(
                    false
                );
            }
        }
    });

    test('describes every byte count as a decimal string for response serialization', () => {
        // ARRANGE
        const byteCount = { type: 'string', pattern: String.raw`^\d+$` };
        // ACT
        const schema = z.toJSONSchema(StorageDTOSchema);

        // ASSERT
        expect(schema.properties).toMatchObject({
            totalQuotaBytes: byteCount,
            usedBytes: byteCount,
            reservedBytes: byteCount,
            sumedUsedBytes: byteCount,
        });
    });
});

describe('DiskSpaceSchema', () => {
    test.each([
        { maximum: 0n, available: 0n, used: 0n },
        { maximum: 100n, available: 100n, used: 0n },
        { maximum: 100n, available: 0n, used: 100n },
        { maximum: 100n, available: 40n, used: 50n },
        {
            maximum: 18_446_744_073_709_551_616n,
            available: 9_223_372_036_854_775_807n,
            used: 9_223_372_036_854_775_809n,
        },
    ])('accepts valid capacity and usage ($maximum, $available, $used)', (diskSpace) => {
        // ARRANGE
        // ACT
        const actual = DiskSpaceSchema.parse(diskSpace);

        // ASSERT
        expect(actual).toEqual(diskSpace);
    });

    test.each([
        { maximum: 100n, available: 101n, used: 0n },
        { maximum: 100n, available: 0n, used: 101n },
        { maximum: 100n, available: 40n, used: 61n },
        {
            maximum: 18_446_744_073_709_551_616n,
            available: 9_223_372_036_854_775_807n,
            used: 9_223_372_036_854_775_810n,
        },
    ])('rejects counters exceeding capacity ($maximum, $available, $used)', (diskSpace) => {
        // ARRANGE
        // ACT
        const result = DiskSpaceSchema.safeParse(diskSpace);

        // ASSERT
        expect(result.success).toBe(false);
        if (result.success) throw new Error('Expected invalid disk capacity');
        expect(result.error.issues).toContainEqual(
            expect.objectContaining({
                path: ['used'],
                message: 'used must be less than or equal to maximum - available',
            })
        );
    });

    test.each(['maximum', 'available', 'used'] as const)(
        'requires a nonnegative bigint for %s',
        (field) => {
            // ARRANGE
            // ACT
            // ASSERT
            for (const invalid of [-1n, 1, '1', undefined]) {
                expect(
                    DiskSpaceSchema.safeParse({
                        maximum: 100n,
                        available: 0n,
                        used: 0n,
                        [field]: invalid,
                    }).success
                ).toBe(false);
            }
        }
    );
});

describe('DiskSpaceDTOSchema', () => {
    test('normalizes decimal counters without losing precision', () => {
        // ARRANGE
        // ACT
        const actual = DiskSpaceDTOSchema.parse({
            maximum: '018446744073709551616',
            available: '09007199254740993',
            used: '000',
        });

        // ASSERT
        expect(actual).toEqual({
            maximum: '18446744073709551616',
            available: '9007199254740993',
            used: '0',
        });
    });

    test.each(['maximum', 'available', 'used'] as const)(
        'rejects invalid decimal counters for %s',
        (field) => {
            // ARRANGE
            // ACT
            // ASSERT
            for (const invalid of ['-1', '1.5', '1e3', '', 'invalid', 1, 1n, undefined]) {
                expect(
                    DiskSpaceDTOSchema.safeParse({
                        maximum: '100',
                        available: '0',
                        used: '0',
                        [field]: invalid,
                    }).success
                ).toBe(false);
            }
        }
    );

    test('describes all byte counts as decimal strings for response serialization', () => {
        // ARRANGE
        const byteCount = { type: 'string', pattern: String.raw`^\d+$` };
        // ACT
        const schema = z.toJSONSchema(DiskSpaceDTOSchema);

        // ASSERT
        expect(schema.properties).toMatchObject({
            maximum: byteCount,
            available: byteCount,
            used: byteCount,
        });
    });
});

describe('UsedStorageDTOSchema', () => {
    test('normalizes exact decimal usage and exposes only usedBytes', () => {
        // ARRANGE
        // ACT
        const actual = UsedStorageDTOSchema.parse({
            usedBytes: '018446744073709551616',
            reservedBytes: '2',
        });

        // ASSERT
        expect(actual).toEqual({
            usedBytes: '18446744073709551616',
        });
        expect(z.toJSONSchema(UsedStorageDTOSchema).properties?.usedBytes).toMatchObject({
            type: 'string',
            pattern: String.raw`^\d+$`,
        });
    });

    test.each(['-1', '1.5', '1e3', '', 'invalid', 1, 1n, undefined])(
        'rejects invalid usage (%s)',
        (usedBytes) => {
            // ARRANGE
            // ACT
            const actual = UsedStorageDTOSchema.safeParse({ usedBytes }).success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );
});

describe('ReservedStorageDTOSchema', () => {
    test('normalizes exact decimal reservations and exposes only reservedBytes', () => {
        // ARRANGE
        // ACT
        const actual = ReservedStorageDTOSchema.parse({
            reservedBytes: '018446744073709551616',
            usedBytes: '2',
        });

        // ASSERT
        expect(actual).toEqual({ reservedBytes: '18446744073709551616' });
        expect(z.toJSONSchema(ReservedStorageDTOSchema).properties?.reservedBytes).toMatchObject({
            type: 'string',
            pattern: String.raw`^\d+$`,
        });
    });

    test.each(['-1', '1.5', '1e3', '', 'invalid', 1, 1n, undefined])(
        'rejects invalid reservations (%s)',
        (reservedBytes) => {
            // ARRANGE
            // ACT
            const actual = ReservedStorageDTOSchema.safeParse({ reservedBytes }).success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );
});

describe('QuotaStorageDTOSchema', () => {
    test('normalizes exact decimal quota and exposes only quotaBytes', () => {
        // ARRANGE
        // ACT
        const actual = QuotaStorageDTOSchema.parse({
            quotaBytes: '018446744073709551616',
            usedBytes: '2',
        });

        // ASSERT
        expect(actual).toEqual({ quotaBytes: '18446744073709551616' });
        expect(z.toJSONSchema(QuotaStorageDTOSchema).properties?.quotaBytes).toMatchObject({
            type: 'string',
            pattern: String.raw`^\d+$`,
        });
    });

    test.each(['-1', '1.5', '1e3', '', 'invalid', 1, 1n, undefined])(
        'rejects invalid quota (%s)',
        (quotaBytes) => {
            // ARRANGE
            // ACT
            const actual = QuotaStorageDTOSchema.safeParse({ quotaBytes }).success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );
});
