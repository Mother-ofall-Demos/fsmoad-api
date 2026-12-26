import { describe, expect, test } from 'vitest';

import { createMockStorageRepository } from '../../../../../test/helpers/repositories/storage.helper.ts';
import { AdminActionGetQuotaStorageHandler } from './admin-action-get-quota-storage.handler.ts';

describe('AdminActionGetQuotaStorageHandler', () => {
    test.each([0n, 18_446_744_073_709_551_616n])(
        'returns only total quota bytes without rounding (%s)',
        async (quotaBytes) => {
            // ARRANGE
            const storageRepository = createMockStorageRepository();
            storageRepository.getTotalQuotaBytes.mockResolvedValue(quotaBytes);
            const handler = new AdminActionGetQuotaStorageHandler({ storageRepository });

            // ACT
            const actual = await handler.execute({});

            // ASSERT
            expect(actual).toEqual({ quotaBytes: quotaBytes.toString() });
            expect(storageRepository.getTotalQuotaBytes).toHaveBeenCalledExactlyOnceWith();
            expect(storageRepository.getTotalBytes).not.toHaveBeenCalled();
            expect(storageRepository.getTotalUsedQuotaBytes).not.toHaveBeenCalled();
            expect(storageRepository.getTotalReservedBytes).not.toHaveBeenCalled();
        }
    );

    test('propagates repository errors without reporting zero quota', async () => {
        // ARRANGE
        const storageRepository = createMockStorageRepository();
        const error = new Error('Storage query failed');
        storageRepository.getTotalQuotaBytes.mockRejectedValue(error);
        const handler = new AdminActionGetQuotaStorageHandler({ storageRepository });

        // ACT
        const actual = handler.execute({});

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
