import { Readable } from 'node:stream';

import { onTestFinished } from 'vitest';

import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import type { GetUploadPartContentCommand } from '../../../../src/application/use-cases/uploads/get-upload-part-content/get-upload-part-content.command.ts';
import { GetUploadPartContentHandler } from '../../../../src/application/use-cases/uploads/get-upload-part-content/get-upload-part-content.handler.ts';
import { createFile } from '../../factories/file.helper.ts';
import {
    createUploadSession,
    createUploadSessionFileChunk,
} from '../../factories/upload-session.helper.ts';
import { createMockFilesRepository } from '../../repositories/files.helper.ts';
import { createMockLocalStorageEngineService } from '../../services/local-storage-engine.helper.ts';
import { createUploadSessionRepositories } from './dependencies.helper.ts';

const filePublicationMetadata = {
    fileId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc80',
    objectId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc82',
    checksum: 'a'.repeat(64),
};

export function createGetUploadPartContentFixture(
    chunk = createUploadSessionFileChunk({
        initialByte: '9007199254740993',
        lastByte: '9007199254740997',
        status: 'completed',
        totalCommittedOffset: '4',
        completedAt: new Date('2026-11-10T10:02:00.000Z'),
    }),
    upload = createUploadSession({
        totalSizeBytes: '9007199254740997',
        status: 'completed',
        filePublicationMetadata,
    })
) {
    const file = createFile({
        id: filePublicationMetadata.fileId,
        objectId: filePublicationMetadata.objectId,
        applicationId: upload.applicationId.value,
        workspaceId: upload.workspaceId.value,
        sizeBytes: upload.totalSizeBytes.value,
    });
    const filesRepository = createMockFilesRepository();
    filesRepository.findByIdForApplication.mockResolvedValue(file);
    const { uploadSessionsRepository, uploadSessionFileChunksRepository } =
        createUploadSessionRepositories(chunk);
    const storage = createMockLocalStorageEngineService();
    uploadSessionsRepository.findById.mockResolvedValue(upload);
    const content = Readable.from([Buffer.from('part')]);
    onTestFinished(() => {
        content.destroy();
    });
    storage.readRange.mockResolvedValue(content);
    const command: GetUploadPartContentCommand = {
        applicationId: upload.applicationId.value,
        uploadSessionId: upload.id.value,
        partNumber: chunk.partSign.value,
    };

    return {
        handler: new GetUploadPartContentHandler({
            filesRepository,
            uploadSessionsRepository,
            uploadSessionFileChunksRepository,
            storageGeneratorService: new StorageGeneratorService(),
            storageHandlerService: storage,
        }),
        command,
        file,
        filesRepository,
        upload,
        chunk,
        content,
        uploadSessionsRepository,
        uploadSessionFileChunksRepository,
        storage,
    };
}

export { filePublicationMetadata };
