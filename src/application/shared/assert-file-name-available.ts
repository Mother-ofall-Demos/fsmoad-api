import type { File } from '../../domain/entities/file/file.entity.ts';
import { FileNameAlreadyExistsError } from '../../domain/errors/file.errors.ts';
import type { FilesRepositoryPort } from '../../domain/ports/files-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../domain/ports/upload-sessions-repository.port.ts';

export interface FileNameRepositories {
    filesRepository: FilesRepositoryPort;
    uploadSessionsRepository: UploadSessionsRepositoryPort;
}

/** Call while holding the application's row lock, before saving each candidate name. */
export async function assertFileNameAvailable(
    file: Pick<File, 'applicationId' | 'workspaceId' | 'namespace' | 'name'>,
    { filesRepository, uploadSessionsRepository }: FileNameRepositories,
    excludingFileId?: File['id']
): Promise<void> {
    const scope = { applicationId: file.applicationId, workspaceId: file.workspaceId };
    const [fileExists, uploadExists] = await Promise.all([
        filesRepository.existsByName(scope, file.namespace, file.name, excludingFileId),
        uploadSessionsRepository.existsByName(scope, file.namespace, file.name),
    ]);
    if (fileExists || uploadExists) {
        throw new FileNameAlreadyExistsError();
    }
}
