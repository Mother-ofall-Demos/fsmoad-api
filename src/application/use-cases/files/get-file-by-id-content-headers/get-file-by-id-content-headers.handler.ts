import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { toFileContentHeadersDTO } from '../../../dtos/file/content/file-content-headers.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import type { GetFileByIdContentHeadersCommand } from './get-file-by-id-content-headers.command.ts';
import type { GetFileByIdContentHeadersResult } from './get-file-by-id-content-headers.result.ts';
import type { GetFileByIdContentHeadersUseCase } from './get-file-by-id-content-headers.usecase.ts';

export class GetFileByIdContentHeadersHandler implements GetFileByIdContentHeadersUseCase {
    private readonly filesRepository: FilesRepositoryPort;

    constructor({ filesRepository }: { filesRepository: FilesRepositoryPort }) {
        this.filesRepository = filesRepository;
    }

    async execute(
        command: GetFileByIdContentHeadersCommand
    ): Promise<GetFileByIdContentHeadersResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const fileId = FileId.from(command.fileId);
        const file = await this.filesRepository.findByIdForApplication(applicationId, fileId);

        if (!file || !file.isAvailable()) {
            return failure(FILE_NOT_FOUND);
        }

        return success(
            toFileContentHeadersDTO({
                mimeType: file.mimeType.value,
                sizeBytes: file.sizeBytes.value,
                fileName: file.name.value,
                fileExtension: file.extension.value,
                disposition: command.disposition,
            })
        );
    }
}
