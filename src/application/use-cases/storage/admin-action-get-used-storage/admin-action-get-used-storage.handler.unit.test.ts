import { describe, expect, test } from 'vitest';

import { createMockStorageRepository } from '../../../../../test/helpers/repositories/storage.helper.ts';
import { AdminActionGetUsedStorageHandler } from './admin-action-get-used-storage.handler.ts';

describe('AdminActionGetUsedStorageHandler', () => {
    test.each([0n, 18_446_744_073_709_551_616n])(
        'returns only total used bytes without rounding (%s)',
        async (usedBytes) => {
            // ARRANGE
            const storageRepository = createMockStorageRepository();
            storageRepository.getTotalUsedQuotaBytes.mockResolvedValue(usedBytes);
            const handler = new AdminActionGetUsedStorageHandler({ storageRepository });

            // ACT
            const actual = await handler.execute({});

            // ASSERT
            expect(actual).toEqual({ usedBytes: usedBytes.toString() });
            expect(storageRepository.getTotalUsedQuotaBytes).toHaveBeenCalledExactlyOnceWith();
            expect(storageRepository.getTotalBytes).not.toHaveBeenCalled();
            expect(storageRepository.getTotalReservedBytes).not.toHaveBeenCalled();
            expect(storageRepository.getTotalQuotaBytes).not.toHaveBeenCalled();
        }
    );

    test('propagates repository errors without reporting zero usage', async () => {
        // ARRANGE
        const storageRepository = createMockStorageRepository();
        const error = new Error('Storage query failed');
        storageRepository.getTotalUsedQuotaBytes.mockRejectedValue(error);
        const handler = new AdminActionGetUsedStorageHandler({ storageRepository });

        // ACT
        const actual = handler.execute({});

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
