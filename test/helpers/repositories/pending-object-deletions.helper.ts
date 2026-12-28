import type { PendingObjectDeletionsPort } from '../../../src/domain/ports/pending-object-deletions.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockPendingObjectDeletions() {
    return createMockPort<PendingObjectDeletionsPort>({
        enqueueWorkspace: true,
        nextForUpdate: true,
        complete: true,
        defer: true,
    });
}
