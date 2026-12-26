import { describe, expect, test } from 'vitest';

import { createMockStorageRepository } from '../../../../../test/helpers/repositories/storage.helper.ts';
import { AdminActionGetReservedStorageHandler } from './admin-action-get-reserved-storage.handler.ts';

describe('AdminActionGetReservedStorageHandler', () => {
    test.each([0n, 18_446_744_073_709_551_616n])(
        'returns only total reserved bytes without rounding (%s)',
        async (reservedBytes) => {
            // ARRANGE
            const storageRepository = createMockStorageRepository();
            storageRepository.getTotalReservedBytes.mockResolvedValue(reservedBytes);
            const handler = new AdminActionGetReservedStorageHandler({ storageRepository });

            // ACT
            const actual = await handler.execute({});

            // ASSERT
            expect(actual).toEqual({ reservedBytes: reservedBytes.toString() });
            expect(storageRepository.getTotalReservedBytes).toHaveBeenCalledExactlyOnceWith();
            expect(storageRepository.getTotalBytes).not.toHaveBeenCalled();
            expect(storageRepository.getTotalUsedQuotaBytes).not.toHaveBeenCalled();
            expect(storageRepository.getTotalQuotaBytes).not.toHaveBeenCalled();
        }
    );

    test('propagates repository errors without reporting zero reservations', async () => {
        // ARRANGE
        const storageRepository = createMockStorageRepository();
        const error = new Error('Storage query failed');
        storageRepository.getTotalReservedBytes.mockRejectedValue(error);
        const handler = new AdminActionGetReservedStorageHandler({ storageRepository });

        // ACT
        const actual = handler.execute({});

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
