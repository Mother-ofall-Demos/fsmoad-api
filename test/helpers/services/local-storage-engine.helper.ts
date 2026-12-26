import type { StorageEnginePort } from '../../../src/domain/ports/storage/handler.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockLocalStorageEngineService() {
    return createMockPort<StorageEnginePort>({
        write: true,
        remove: true,
        read: true,
        readRange: true,
        mergeUploadParts: true,
        prepareUpload: true,
        releaseUpload: true,
        deleteUploadParts: true,
    });
}
