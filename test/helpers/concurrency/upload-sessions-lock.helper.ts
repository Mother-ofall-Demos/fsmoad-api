import { Semaphore } from '../../../src/infrastructure/runtime/locks/concurrency/semaphore.service.ts';
import { UploadSessionsLockService } from '../../../src/infrastructure/runtime/locks/upload-sessions-lock.service.ts';

export function createUploadSessionsLockFixture() {
    const semaphore = new Semaphore();
    return { semaphore, service: new UploadSessionsLockService({ semaphore }) };
}
