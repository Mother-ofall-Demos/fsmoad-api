import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import { UploadSimpleFileHandler } from '../../../../src/application/use-cases/files/upload-simple-file/upload-simple-file.handler.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import { createMockFilesRepository } from '../../repositories/files.helper.ts';
import { createMockUploadSessionsRepository } from '../../repositories/upload-sessions.helper.ts';
import { createMockDigitsGenerator } from '../../services/digits-generator.helper.ts';
import { createMockIdGenerator } from '../../services/id-generator.helper.ts';
import { createMockLocalStorageEngineService } from '../../services/local-storage-engine.helper.ts';
import { createMockStorageLock } from '../../services/storage-lock.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';
import {
    createApplicationWorkspaceData,
    createApplicationWorkspaceDependencies,
} from '../application-workspace.helper.ts';
import { createSystemQuotaFixture } from '../system-quota.helper.ts';

export function createSimpleUploadData() {
    return createApplicationWorkspaceData({
        quotaBytes: '100',
        usedBytes: '10',
        reservedBytes: '20',
    });
}

const fileId = '550e8400-e29b-41d4-a716-446655440000';

export function createUploadSimpleFileFixture(commitError?: Error) {
    const { application, workspace } = createSimpleUploadData();
    const { applicationsRepository, workspacesRepository } = createApplicationWorkspaceDependencies(
        { application, workspace }
    );
    applicationsRepository.findByIdForUpdate.mockResolvedValue(application);
    const filesRepository = createMockFilesRepository();
    const uploadSessionsRepository = createMockUploadSessionsRepository();
    filesRepository.findById.mockResolvedValue(null);
    filesRepository.insert.mockImplementation(async (_scope, file) => file);
    const storageGeneratorService = new StorageGeneratorService();
    const storageHandlerService = createMockLocalStorageEngineService();
    storageHandlerService.remove.mockResolvedValue();
    storageHandlerService.read.mockImplementation(() => Promise.resolve(Buffer.from('payload')));
    const storageLock = createMockStorageLock();
    const { systemQuotaService, diskSpaceService } = createSystemQuotaFixture();
    diskSpaceService.getSpace.mockResolvedValue({ usedBytes: 10n, availableBytes: 90n });
    const events: string[] = [];
    const transaction = createMockDbTransaction(
        { applicationsRepository, filesRepository, uploadSessionsRepository, storageLock },
        events
    );

    const handler = new UploadSimpleFileHandler({
        applicationsRepository,
        workspacesRepository,
        filesRepository,
        storageGeneratorService,
        storageHandlerService,
        systemQuotaService,
        idGenerator: createMockIdGenerator(() => fileId),
        digitsGenerator: createMockDigitsGenerator('1234'),
        utcDateService: createMockUtcDateService(() => new Date('2026-01-01T00:00:00.000Z')),
        dbTransaction: {
            async execute(operation) {
                const result = await transaction.execute(operation);
                if (commitError) throw commitError;
                return result;
            },
        },
    });

    return {
        handler,
        applicationsRepository,
        workspacesRepository,
        filesRepository,
        storageHandlerService,
        storageLock,
        uploadSessionsRepository,
        diskSpaceService,
        events,
    };
}

export { fileId };
