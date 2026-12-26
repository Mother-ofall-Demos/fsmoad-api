import type { UpdateSessionFileChunk } from '../../../../src/domain/entities/upload-session/file-chunk.entity.ts';
import type { UploadSession } from '../../../../src/domain/entities/upload-session/session.entity.ts';
import { createApplication } from '../../factories/application.helper.ts';
import { createMockApplicationsRepository } from '../../repositories/applications.helper.ts';
import { createMockUploadSessionFileChunksRepository } from '../../repositories/upload-session-file-chunks.helper.ts';
import { createMockUploadSessionsRepository } from '../../repositories/upload-sessions.helper.ts';

export function createUploadSessionRepositories(chunk?: UpdateSessionFileChunk) {
    const uploadSessionsRepository = createMockUploadSessionsRepository();
    const uploadSessionFileChunksRepository = createMockUploadSessionFileChunksRepository();
    if (chunk) {
        uploadSessionFileChunksRepository.findByPartSign.mockResolvedValue(chunk);
        uploadSessionFileChunksRepository.findById.mockResolvedValue(chunk);
    }
    return { uploadSessionsRepository, uploadSessionFileChunksRepository };
}

export function createUploadTransactionDependencies(upload: UploadSession, applicationId: string) {
    const application = createApplication({
        id: applicationId,
        usedBytes: 17n,
        reservedBytes: 12n,
    });
    const applicationsRepository = createMockApplicationsRepository();
    const uploadSessionsRepository = createMockUploadSessionsRepository();
    applicationsRepository.findByIdForUpdate.mockResolvedValue(application);
    uploadSessionsRepository.findByIdForUpdate.mockResolvedValue(upload);
    return { application, repositories: { applicationsRepository, uploadSessionsRepository } };
}
