import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import { CompleteUploadSessionHandler } from '../../../../src/application/use-cases/uploads/complete-upload-session/complete-upload-session.handler.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import {
    createUploadSession,
    createUploadSessionFileChunk,
    createUploadSessionRecord,
} from '../../factories/upload-session.helper.ts';
import { createMockFilesRepository } from '../../repositories/files.helper.ts';
import { createMockUploadSessionFileChunksRepository } from '../../repositories/upload-session-file-chunks.helper.ts';
import { createMockIdGenerator } from '../../services/id-generator.helper.ts';
import { createMockLocalStorageEngineService } from '../../services/local-storage-engine.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';
import { createUploadTransactionDependencies } from './dependencies.helper.ts';

const fileId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc83';

const { id: uploadId, applicationId, workspaceId } = createUploadSessionRecord();

const filePublicationMetadata = { fileId, objectId: workspaceId, checksum: 'a'.repeat(64) };

const now = new Date('2026-11-11T00:00:00.000Z');

export function createCompleteUploadSessionFixture(
    upload = createUploadSession({ totalSizeBytes: '3' }, [
        createUploadSessionFileChunk({ initialByte: '0', lastByte: '3', status: 'completed' }),
    ])
) {
    const transactionDependencies = createUploadTransactionDependencies(upload, applicationId);
    const { application } = transactionDependencies;
    const repositories = {
        ...transactionDependencies.repositories,
        filesRepository: createMockFilesRepository(),
        uploadSessionFileChunksRepository: createMockUploadSessionFileChunksRepository(),
    };
    const { uploadSessionFileChunksRepository, filesRepository } = repositories;
    const events: string[] = [];
    const generator = new StorageGeneratorService();
    const storage = createMockLocalStorageEngineService();
    const handler = new CompleteUploadSessionHandler({
        dbTransaction: createMockDbTransaction(repositories, events),
        idGenerator: createMockIdGenerator(() => filePublicationMetadata.fileId),
        storageGeneratorService: generator,
        storageHandlerService: storage,
        utcDateService: createMockUtcDateService(() => now),
    });
    uploadSessionFileChunksRepository.getPartRange.mockResolvedValue(upload.fileChunks);
    filesRepository.insert.mockImplementation(async (_scope, file) => {
        filesRepository.findByIdForApplication.mockResolvedValue(file);
        return file;
    });
    storage.prepareUpload.mockResolvedValue({
        sizeBytes: 3n,
        checksumSha256: filePublicationMetadata.checksum,
    });
    return { handler, ...repositories, storage, upload, application, events };
}

export { applicationId, filePublicationMetadata, now, uploadId };

export { fileId };
