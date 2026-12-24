import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import type { GetFileByIdCommand } from './get-file-by-id.command.ts';
import { type GetFileByIdResult } from './get-file-by-id.result.ts';
import type { GetFileByIdUseCase } from './get-file-by-id.usecase.ts';

export class GetFileByIdHandler implements GetFileByIdUseCase {
    private readonly filesRepository: FilesRepositoryPort;

    constructor({ filesRepository }: { filesRepository: FilesRepositoryPort }) {
        this.filesRepository = filesRepository;
    }

    async execute(command: GetFileByIdCommand): Promise<GetFileByIdResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const fileId = FileId.from(command.fileId);
        const file = await this.filesRepository.findByIdForApplication(applicationId, fileId);

        return file && file.isAvailable() ? success(toFileDTO(file)) : failure(FILE_NOT_FOUND);
    }
}
