import { describe, expect, test } from 'vitest';

import { createMockPendingObjectDeletions } from '../../../../test/helpers/repositories/pending-object-deletions.helper.ts';
import { createMockLocalStorageEngineService } from '../../../../test/helpers/services/local-storage-engine.helper.ts';
import { createMockPort } from '../../../../test/helpers/shared/mock-port.helper.ts';
import type { LoggerPort } from '../../../domain/ports/logger.port.ts';
import { success } from '../../../domain/shared/result.shared.ts';
import { StorageGeneratorService } from './generator.service.ts';
import { removePendingObject } from './remove-pending-object.ts';

function createFixture() {
    return {
        pendingObjectDeletions: createMockPendingObjectDeletions(),
        storageGeneratorService: new StorageGeneratorService(),
        storageHandlerService: createMockLocalStorageEngineService(),
        logger: createMockPort<LoggerPort>({ info: true, warn: true, error: true }),
    };
}

describe('removePendingObject', () => {
    const object = {
        fileId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc80',
        objectId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc81',
    };

    test('reports an empty queue without accessing storage', async () => {
        // ARRANGE
        const fixture = createFixture();
        fixture.pendingObjectDeletions.nextForUpdate.mockResolvedValue(null);

        // ACT
        const result = await removePendingObject(fixture);

        // ASSERT
        expect(result).toEqual(success(false));
        expect(fixture.storageHandlerService.remove).not.toHaveBeenCalled();
    });

    test('acknowledges removal only after storage succeeds', async () => {
        // ARRANGE
        const fixture = createFixture();
        const { pendingObjectDeletions, storageHandlerService } = fixture;
        pendingObjectDeletions.nextForUpdate.mockResolvedValue(object);

        // ACT
        const result = await removePendingObject(fixture);

        // ASSERT
        expect(result).toEqual(success(true));
        expect(storageHandlerService.remove).toHaveBeenCalledExactlyOnceWith(
            `${object.objectId}_${object.fileId}`,
            'objects'
        );
        expect(storageHandlerService.remove).toHaveBeenCalledBefore(
            pendingObjectDeletions.complete
        );
        expect(pendingObjectDeletions.complete).toHaveBeenCalledExactlyOnceWith(object);
    });

    test('defers a failed removal so other entries can proceed', async () => {
        // ARRANGE
        const fixture = createFixture();
        const { pendingObjectDeletions, storageHandlerService, logger } = fixture;
        const error = new Error('disk unavailable');
        pendingObjectDeletions.nextForUpdate.mockResolvedValue(object);
        storageHandlerService.remove.mockRejectedValue(error);

        // ACT
        const result = await removePendingObject(fixture);

        // ASSERT
        expect(result).toEqual(success(true));
        expect(pendingObjectDeletions.complete).not.toHaveBeenCalled();
        expect(pendingObjectDeletions.defer).toHaveBeenCalledExactlyOnceWith(object);
        expect(logger.error).toHaveBeenCalledWith({ err: error, ...object }, expect.any(String));
    });
});
