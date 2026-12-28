import type { LoggerPort } from '../../../domain/ports/logger.port.ts';
import type { PendingObjectDeletionsPort } from '../../../domain/ports/pending-object-deletions.port.ts';
import type { StorageGeneratorPort } from '../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../domain/ports/storage/handler.port.ts';
import { success } from '../../../domain/shared/result.shared.ts';

/** Only the queue row stays locked. A crash after unlinking leaves an idempotent retry. */
export async function removePendingObject({
    pendingObjectDeletions,
    storageGeneratorService,
    storageHandlerService,
    logger,
}: {
    pendingObjectDeletions: PendingObjectDeletionsPort;
    storageGeneratorService: StorageGeneratorPort;
    storageHandlerService: StorageEnginePort;
    logger: LoggerPort;
}) {
    const object = await pendingObjectDeletions.nextForUpdate();
    if (!object) {
        return success(false);
    }

    const name = storageGeneratorService.generateFinalSystemObjectId(
        object.objectId,
        object.fileId
    );
    try {
        await storageHandlerService.remove(name, 'objects');
    } catch (error) {
        logger.error({ err: error, ...object }, 'Object removal failed, scheduling a retry');
        await pendingObjectDeletions.defer(object);
        return success(true);
    }
    await pendingObjectDeletions.complete(object);
    return success(true);
}
