import { describe, expect, test } from 'vitest';

import { createApplicationRecord } from '../../../../test/helpers/factories/application.helper.ts';
import { toApplicationDTO } from '../../../application/dtos/application/application.dto.ts';
import { createApplicationMapper } from './application.mapper.ts';

describe('application.mapper', () => {
    const mapper = createApplicationMapper(toApplicationDTO);

    test('mapping preserves exact large counters and rehydration identity while DTOs remain JSON-safe', () => {
        // ARRANGE
        const record = createApplicationRecord({
            name: 'Suspended application',
            status: 'suspended',
            // Lowering a quota below current usage is valid and must not discard charged bytes.
            quotaBytes: '0',
            usedBytes: '9007199254740993',
            reservedBytes: '2',
        });
        // ACT
        const application = mapper.toDomain(record);
        // ASSERT
        expect(application).toMatchObject({
            id: {
                value: record.id,
            },
            usedBytes: {
                value: 9_007_199_254_740_993n,
            },
        });

        expect(mapper.toPersistence(application)).toEqual(record);
        expect(application.createdAt).not.toBe(record.createdAt);
        const dto = mapper.toDTO(application);
        const serialized = JSON.stringify(dto);
        expect(JSON.parse(serialized)).toEqual({
            ...record,
            createdAt: record.createdAt.toISOString(),
            updatedAt: record.updatedAt.toISOString(),
        });
        expect(dto.usedBytes).toBe('9007199254740993');
    });
});
