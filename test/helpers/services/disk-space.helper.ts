import type { DiskSpacePort } from '../../../src/domain/ports/disk-space.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockDiskSpaceService() {
    return createMockPort<DiskSpacePort>({
        getTotalDiskSpace: true,
        getAvailableDiskSpace: true,
        getSpace: true,
    });
}
