import {
    DEFAULT_CONCURRENT_CURRENT_SEMAPHORE,
    MAX_CONCURRENT_SEMAPHORE,
} from '../../../../domain/constants/concurrency/semaphore.constants.ts';
import type { SemaphorePort } from '../../../../domain/ports/concurrency/semaphore.port.ts';

export class Semaphore implements SemaphorePort {
    private readonly maxConcurrent: number;
    private current: number;
    private readonly queue: (() => void)[];

    constructor() {
        this.maxConcurrent = MAX_CONCURRENT_SEMAPHORE;
        this.current = DEFAULT_CONCURRENT_CURRENT_SEMAPHORE;
        this.queue = [];
    }

    async acquire(): Promise<void> {
        if (this.current < this.maxConcurrent) {
            this.current++;
            return;
        }

        return new Promise<void>((resolve) => {
            this.queue.push(resolve);
        });
    }

    release(): void {
        this.current--;

        if (this.queue.length > 0 && this.current < this.maxConcurrent) {
            this.current++;

            const next = this.queue.shift();
            next?.();
        }
    }
}
