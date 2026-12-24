import type { SemaphorePort } from '../../../domain/ports/concurrency/semaphore.port.ts';
import type { UploadSessionsLockPort } from '../../../domain/ports/upload-sessions-lock.port.ts';

export class UploadSessionsLockService implements UploadSessionsLockPort {
    private readonly semaphore: SemaphorePort;
    private locks: string[];

    constructor({ semaphore }: { semaphore: SemaphorePort }) {
        this.semaphore = semaphore;
        this.locks = [];
    }

    async reserve(uploadId: string): Promise<boolean> {
        await this.semaphore.acquire();
        try {
            if (this.locks.includes(uploadId)) {
                return false;
            }
            this.locks.push(uploadId);
            return true;
        } finally {
            this.semaphore.release();
        }
    }

    async release(uploadId: string): Promise<void> {
        await this.semaphore.acquire();
        try {
            const index = this.locks.indexOf(uploadId);
            if (index !== -1) {
                this.locks.splice(index, 1);
            }
        } finally {
            this.semaphore.release();
        }
    }
}
