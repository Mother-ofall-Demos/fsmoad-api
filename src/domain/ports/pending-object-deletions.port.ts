import type { FileScope } from './files-repository.port.ts';

export interface PendingObjectDeletion {
    fileId: string;
    objectId: string;
}

export interface PendingObjectDeletionsPort {
    enqueueWorkspace(scope: FileScope): Promise<void>;
    nextForUpdate(): Promise<PendingObjectDeletion | null>;
    complete(object: PendingObjectDeletion): Promise<void>;
    defer(object: PendingObjectDeletion): Promise<void>;
}
