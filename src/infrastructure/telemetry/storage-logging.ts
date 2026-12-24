import type { Readable } from 'node:stream';

import { DomainError } from '../../domain/errors/domain.error.ts';
import type { DiskSpacePort } from '../../domain/ports/disk-space.port.ts';
import type { HealthCheckPort } from '../../domain/ports/health-check.port.ts';
import type { LoggerPort } from '../../domain/ports/logger.port.ts';
import type { StorageEnginePort } from '../../domain/ports/storage/handler.port.ts';

type Fields = Record<string, unknown>;

function logFailure(logger: LoggerPort, fields: Fields, error: unknown): void {
    const rejected =
        (error instanceof DomainError &&
            'statusCode' in error &&
            typeof error.statusCode === 'number' &&
            error.statusCode < 500) ||
        (error instanceof Error && 'code' in error && error.code === 'EEXIST');
    logger[rejected ? 'warn' : 'error'](
        { ...fields, err: error },
        rejected ? 'Storage operation rejected' : 'Storage operation failed'
    );
}

async function observe<T>(
    logger: LoggerPort,
    fields: Fields,
    operation: () => Promise<T>
): Promise<T> {
    try {
        const result = await operation();
        logger.info(fields, 'Storage operation completed');
        return result;
    } catch (error) {
        logFailure(logger, fields, error);
        throw error;
    }
}

function observeStream(logger: LoggerPort, fields: Fields, stream: Readable): Readable {
    let settled = false;
    stream.once('end', () => {
        settled = true;
        logger.info(fields, 'Storage range read completed');
    });
    stream.once('error', (error: unknown) => {
        settled = true;
        logFailure(logger, fields, error);
    });
    stream.once('close', () => {
        if (!settled) logger.warn(fields, 'Storage range read interrupted');
    });
    return stream;
}

/** Observe the port boundary without changing filesystem operations or stream consumption. */
export function withStorageLogging(
    engine: StorageEnginePort,
    logger: LoggerPort
): StorageEnginePort {
    return {
        write: (file, objectName, partition) =>
            observe(
                logger,
                { operation: 'write', objectName, partition, sizeBytes: file.length },
                () => engine.write(file, objectName, partition)
            ),
        read: (objectName, partition) =>
            observe(logger, { operation: 'read', objectName, partition }, () =>
                engine.read(objectName, partition)
            ),
        remove: (objectName, partition) =>
            observe(logger, { operation: 'remove', objectName, partition }, () =>
                engine.remove(objectName, partition)
            ),
        async readRange(objectName, partition, range) {
            const fields = {
                operation: 'readRange',
                objectName,
                partition,
                initialByte: range.initialByte.toString(),
                lastByte: range.lastByte.toString(),
            };
            try {
                return observeStream(
                    logger,
                    fields,
                    await engine.readRange(objectName, partition, range)
                );
            } catch (error) {
                logFailure(logger, fields, error);
                throw error;
            }
        },
        mergeUploadParts: (uploadId, totalParts) =>
            observe(logger, { operation: 'mergeUploadParts', uploadId, totalParts }, () =>
                engine.mergeUploadParts(uploadId, totalParts)
            ),
        prepareUpload: (uploadId, totalParts) =>
            observe(logger, { operation: 'prepareUpload', uploadId, totalParts }, () =>
                engine.prepareUpload(uploadId, totalParts)
            ),
        releaseUpload: (uploadId, objectName, expected) =>
            observe(logger, { operation: 'releaseUpload', uploadId, objectName }, () =>
                engine.releaseUpload(uploadId, objectName, expected)
            ),
        deleteUploadParts: (uploadId) =>
            observe(logger, { operation: 'deleteUploadParts', uploadId }, () =>
                engine.deleteUploadParts(uploadId)
            ),
    };
}

export function withDiskSpaceLogging(service: DiskSpacePort, logger: LoggerPort): DiskSpacePort {
    return {
        getTotalDiskSpace: () =>
            observe(logger, { operation: 'getTotalDiskSpace' }, () => service.getTotalDiskSpace()),
        getAvailableDiskSpace: () =>
            observe(logger, { operation: 'getAvailableDiskSpace' }, () =>
                service.getAvailableDiskSpace()
            ),
        getSpace: () => observe(logger, { operation: 'getSpace' }, () => service.getSpace()),
    };
}

export function withStorageHealthLogging(
    service: HealthCheckPort,
    logger: LoggerPort,
    partition: string
): HealthCheckPort {
    return {
        check: () =>
            observe(logger, { operation: 'healthCheck', partition }, () => service.check()),
    };
}
