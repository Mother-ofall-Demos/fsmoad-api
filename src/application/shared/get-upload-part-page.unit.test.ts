import { describe, expect, test } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
} from '../../../test/helpers/factories/upload-session.helper.ts';
import { createMockUploadSessionFileChunksRepository } from '../../../test/helpers/repositories/upload-session-file-chunks.helper.ts';
import { createPaginatedResult } from '../../domain/shared/pagination.ts';
import { StorageGeneratorService } from '../services/storage/generator.service.ts';
import { getUploadPartPage } from './get-upload-part-page.ts';

describe('getUploadPartPage', () => {
    const generator = new StorageGeneratorService();

    test('returns the stored page in part-sign order for a preallocated session', async () => {
        // ARRANGE
        const repository = createMockUploadSessionFileChunksRepository();
        const upload = createUploadSession({ partsOnDemand: false });
        const part = createUploadSessionFileChunk({ uploadId: upload.id.value, partSign: 101 });
        const stored = createPaginatedResult([part], 101, { page: 2, limit: 100 });
        repository.getAll.mockResolvedValue(stored);

        // ACT
        const result = await getUploadPartPage(repository, upload, 2, generator);

        // ASSERT
        expect(result).toEqual(stored);
        expect(repository.getAll).toHaveBeenCalledExactlyOnceWith(upload.id, {
            page: 2,
            limit: 100,
            order: [{ field: 'partSign', direction: 'ASC' }],
        });
        expect(repository.getPartRange).not.toHaveBeenCalled();
    });

    test('preserves stored progress and fills the missing final part on demand', async () => {
        // ARRANGE
        const repository = createMockUploadSessionFileChunksRepository();
        const upload = createUploadSession({ partsOnDemand: true, totalSizeBytes: '529530881' });
        const committed = createUploadSessionFileChunk({
            uploadId: upload.id.value,
            partSign: 101,
            initialByte: '524288000',
            lastByte: '529530880',
            totalCommittedOffset: '5242880',
            status: 'completed',
            objectId: `${upload.id.value}/upload-0000000101.part`,
        });
        repository.getPartRange.mockResolvedValue([committed]);

        // ACT
        const result = await getUploadPartPage(repository, upload, 2, generator);

        // ASSERT
        expect(repository.getPartRange).toHaveBeenCalledExactlyOnceWith(upload.id, 101, 100);
        expect(repository.getAll).not.toHaveBeenCalled();
        expect(result.data[0]).toBe(committed);
        expect(result.data[1]).toMatchObject({
            partSign: { value: 102 },
            initialByte: { value: 529_530_880n },
            lastByte: { value: 529_530_881n },
            status: { value: 'created' },
        });
        expect(result.pagination).toMatchObject({ page: 2, totalRecords: 102, hasNext: false });
    });

    test('skips repository reads when the page starts exactly at the part count', async () => {
        // ARRANGE
        const repository = createMockUploadSessionFileChunksRepository();
        const upload = createUploadSession({ partsOnDemand: true, totalSizeBytes: '1048576000' });

        // ACT
        const result = await getUploadPartPage(repository, upload, 3, generator);

        // ASSERT
        expect(result).toEqual(createPaginatedResult([], 200, { page: 3, limit: 100 }));
        expect(repository.getPartRange).not.toHaveBeenCalled();
        expect(repository.getAll).not.toHaveBeenCalled();
    });
});
