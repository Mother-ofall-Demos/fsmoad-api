import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import { UploadSessionPartFileChunkUploadHandler } from '../../../../src/application/use-cases/uploads/upload-session-part-file-chunk-upload/upload-session-part-file-chunk-upload.handler.ts';
import { StorageEngineObjectNotFoundError } from '../../../../src/domain/errors/storage-engine.errors.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import {
    createUploadSession,
    createUploadSessionFileChunk,
} from '../../factories/upload-session.helper.ts';
import { createMockLocalStorageEngineService } from '../../services/local-storage-engine.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';
import { createUploadSessionRepositories } from './dependencies.helper.ts';

const now = new Date('2026-11-11T00:00:00.000Z');

export function createUploadSessionPartFileChunkUploadFixture(
    upload = createUploadSession({ totalSizeBytes: '3' }),
    chunk = createUploadSessionFileChunk({ initialByte: '0', lastByte: '3' })
) {
    const repositories = createUploadSessionRepositories(chunk);
    const { uploadSessionsRepository, uploadSessionFileChunksRepository } = repositories;
    uploadSessionsRepository.findByIdForUpdate.mockResolvedValue(upload);
    uploadSessionFileChunksRepository.findByPartOffset.mockResolvedValue(chunk);
    uploadSessionFileChunksRepository.insert.mockImplementation(async (_id, part) => part);
    uploadSessionFileChunksRepository.update.mockImplementation(async (_id, part) => part);
    const storage = createMockLocalStorageEngineService();
    storage.read.mockRejectedValue(new StorageEngineObjectNotFoundError());
    storage.remove.mockResolvedValue();
    const events: string[] = [];
    const dbTransaction = createMockDbTransaction(repositories, events);
    const dependencies = {
        dbTransaction,
        storageHandlerService: storage,
        storageGeneratorService: new StorageGeneratorService(),
        utcDateService: createMockUtcDateService(() => now),
    };
    return {
        ...repositories,
        chunk,
        upload,
        storage,
        events,
        dependencies,
        handler: new UploadSessionPartFileChunkUploadHandler(dependencies),
    };
}

export { now };
