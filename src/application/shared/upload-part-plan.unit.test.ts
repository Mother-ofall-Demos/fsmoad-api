import { describe, expect, test } from 'vitest';

import { createUploadSession } from '../../../test/helpers/factories/upload-session.helper.ts';
import { StorageGeneratorService } from '../services/storage/generator.service.ts';
import { plannedPart, plannedPartNumber, plannedPartPage } from './upload-part-plan.ts';

describe('Upload part planning', () => {
    test('resolves the last part by number, UUID and exact offset beyond ten digits', () => {
        // ARRANGE
        const upload = createUploadSession({
            totalSizeBytes: '52428800000000001',
            partsOnDemand: true,
        });
        const generator = new StorageGeneratorService();
        const number = 10_000_000_001;

        // ACT
        const part = plannedPart(upload, number, generator);
        const page = plannedPartPage(upload, 100_000_001, generator, []);

        // ASSERT
        expect(page.data).toEqual([part]);
        expect(part.initialByte.value).toBe(52_428_800_000_000_000n);
        expect(part.lastByte.value).toBe(52_428_800_000_000_001n);
        expect(part.objectId.value).toBe(`${upload.id.value}/upload-10000000001.part`);
        expect(plannedPartNumber(upload, { partNumber: number })).toBe(number);
        expect(plannedPartNumber(upload, { partId: part.id.value })).toBe(number);
        expect(plannedPartNumber(upload, { partOffset: part.initialByte.value })).toBe(number);
    });

    test('rejects foreign IDs, unaligned offsets and parts outside the on-demand range', () => {
        // ARRANGE
        const upload = createUploadSession({ totalSizeBytes: '524288001', partsOnDemand: true });
        const other = createUploadSession({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc83',
            totalSizeBytes: '524288001',
            partsOnDemand: true,
        });
        const foreign = plannedPart(other, 101, new StorageGeneratorService());

        // ACT
        const results = [
            plannedPartNumber(upload, { partId: foreign.id.value }),
            plannedPartNumber(upload, { partOffset: 524_288_001n }),
            plannedPartNumber(upload, { partNumber: 100 }),
            plannedPartNumber(upload, { partNumber: 102 }),
            plannedPartNumber(upload, {}),
        ];

        // ASSERT
        expect(results).toEqual([null, null, null, null, null]);
    });
});
