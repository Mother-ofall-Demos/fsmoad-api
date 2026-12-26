import type { File } from '../../../../src/domain/entities/file/file.entity.ts';
import { createApplication } from '../../factories/application.helper.ts';
import { createMockApplicationsRepository } from '../../repositories/applications.helper.ts';
import { createMockFilesRepository } from '../../repositories/files.helper.ts';
import { createMockUploadSessionsRepository } from '../../repositories/upload-sessions.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';

type FileLookup = 'findByIdForUpdate' | 'findByIdForApplication';

export function createFileLookupDependencies(file: File, lookup: FileLookup) {
    const filesRepository = createMockFilesRepository();
    filesRepository[lookup].mockResolvedValue(file);
    return { file, filesRepository };
}

export function createFileCommand(file: File, { uppercase = false } = {}) {
    const applicationId = file.applicationId.value;
    const fileId = file.id.value;
    return {
        applicationId: uppercase ? applicationId.toUpperCase() : applicationId,
        fileId: uppercase ? fileId.toUpperCase() : fileId,
    };
}

export function createFileMutationDependencies(file: File, lookup: FileLookup) {
    const dependencies = createFileLookupDependencies(file, lookup);
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.findByIdForUpdate.mockResolvedValue(
        createApplication({ id: file.applicationId.value })
    );
    const uploadSessionsRepository = createMockUploadSessionsRepository();
    const now = new Date('2026-11-12T10:00:00.000Z');
    const utcDateService = createMockUtcDateService(now);
    return {
        ...dependencies,
        applicationsRepository,
        uploadSessionsRepository,
        now,
        utcDateService,
    };
}
