import type { StorageLockPort } from '../../../src/domain/ports/storage-lock.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockStorageLock(events?: string[]) {
    const port = createMockPort<StorageLockPort>({ acquire: true });
    if (events) {
        port.acquire.mockImplementation(async () => {
            events.push('lock');
        });
    }
    return port;
}
