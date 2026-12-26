import { setImmediate } from 'node:timers/promises';

import { describe, expect, test, vi } from 'vitest';

import { createUploadSessionsLockFixture } from '../../../../test/helpers/concurrency/upload-sessions-lock.helper.ts';

describe('UploadSessionsLockService', () => {
    const uploadId = '497774c4-99f4-4a2d-936e-a97d50d84304';
    const otherUploadId = 'b6f2e21e-f746-4766-a87d-f407a7eaa537';

    test('returns the permit after rejecting a duplicate reservation', async () => {
        // ARRANGE
        const { service } = createUploadSessionsLockFixture();

        // ACT
        const actual = Promise.all([service.reserve(uploadId), service.reserve(uploadId)]);

        // ASSERT
        await expect(actual).resolves.toEqual([true, false]);

        await service.release(uploadId);
        await expect(service.reserve(uploadId)).resolves.toBe(true);
    });

    test('allows independent reservations and makes the released upload available again', async () => {
        // ARRANGE
        const { service } = createUploadSessionsLockFixture();
        // ACT
        const actual = service.reserve(uploadId);

        // ASSERT
        await expect(actual).resolves.toBe(true);
        await expect(service.reserve(otherUploadId)).resolves.toBe(true);

        await service.release(uploadId);

        await expect(service.reserve(uploadId)).resolves.toBe(true);
        await expect(service.reserve(otherUploadId)).resolves.toBe(false);
    });

    test('releasing an unreserved upload leaves other reservations intact', async () => {
        // ARRANGE
        const { service } = createUploadSessionsLockFixture();
        // ACT
        const actual = service.reserve(otherUploadId);

        // ASSERT
        await expect(actual).resolves.toBe(true);

        await service.release(uploadId);

        await expect(service.reserve(uploadId)).resolves.toBe(true);
        await expect(service.reserve(otherUploadId)).resolves.toBe(false);
    });

    test('waits for the semaphore before reserving or releasing an upload', async () => {
        // ARRANGE
        const { semaphore, service } = createUploadSessionsLockFixture();
        // ACT
        const completed = vi.fn();
        await semaphore.acquire();

        const reservation = service.reserve(uploadId).then((reserved) => {
            completed('reserve');
            return reserved;
        });
        const release = service.release(uploadId).then(() => completed('release'));
        await setImmediate();
        // ASSERT
        expect(completed).not.toHaveBeenCalled();

        semaphore.release();
        await expect(reservation).resolves.toBe(true);
        await release;
        expect(completed.mock.calls).toEqual([['reserve'], ['release']]);
        await expect(service.reserve(uploadId)).resolves.toBe(true);
    });
});
