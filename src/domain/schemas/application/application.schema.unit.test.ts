import { describe, expect, test } from 'vitest';
import { z } from 'zod';

import { createApplicationRecord } from '../../../../test/helpers/factories/application.helper.ts';
import { APPLICATION_MAX_BYTES } from '../../constants/application.constants.ts';
import { ApplicationDTOSchema, ApplicationSchema } from './application.schema.ts';

describe('ApplicationSchema', () => {
    test('rejects malformed state and overflowing counters without precision loss', () => {
        // ARRANGE
        const valid = createApplicationRecord({
            quotaBytes: '0',
            usedBytes: APPLICATION_MAX_BYTES.toString(),
        });
        // ACT
        const actual = ApplicationSchema.safeParse(valid).success;

        // ASSERT
        expect(actual).toBe(true);
        for (const invalid of [
            { ...valid, reservedBytes: '1' },
            { ...valid, status: 'unknown' },
            { ...valid, name: '' },
            { ...valid, quotaBytes: '-1' },
            { ...valid, createdAt: '2026-11-07' },
        ]) {
            expect(ApplicationSchema.safeParse(invalid).success).toBe(false);
        }
    });

    test('describes all DTO byte counts as decimal strings for response serialization', () => {
        // ARRANGE
        const byteCount = { type: 'string', pattern: String.raw`^\d+$` };
        // ACT
        const schema = z.toJSONSchema(ApplicationDTOSchema);

        // ASSERT
        expect(schema.properties).toMatchObject({
            quotaBytes: byteCount,
            usedBytes: byteCount,
            reservedBytes: byteCount,
        });
    });

    test('normalizes DTO byte counts without losing bigint precision', () => {
        // ARRANGE
        const record = createApplicationRecord({
            quotaBytes: APPLICATION_MAX_BYTES.toString(),
            usedBytes: '09007199254740993',
            reservedBytes: '000',
        });
        const application = {
            ...record,
            createdAt: record.createdAt.toISOString(),
            updatedAt: record.updatedAt.toISOString(),
        };

        // ACT
        const actual = ApplicationDTOSchema.parse(application);

        // ASSERT
        expect(actual).toEqual({
            ...application,
            usedBytes: '9007199254740993',
            reservedBytes: '0',
        });
        expect(
            ApplicationDTOSchema.safeParse({
                ...application,
                usedBytes: APPLICATION_MAX_BYTES.toString(),
                reservedBytes: '1',
            }).success
        ).toBe(false);
    });
});
