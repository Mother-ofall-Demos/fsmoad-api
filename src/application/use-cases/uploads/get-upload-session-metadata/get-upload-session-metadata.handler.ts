import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as UploadSessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { toUploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';
import type { GetUploadSessionMetadataCommand } from './get-upload-session-metadata.command.ts';
import { type GetUploadSessionMetadataResult } from './get-upload-session-metadata.result.ts';
import type { GetUploadSessionMetadataUseCase } from './get-upload-session-metadata.usecase.ts';

export class GetUploadSessionMetadataHandler implements GetUploadSessionMetadataUseCase {
    private readonly uploadSessionsRepository: UploadSessionsRepositoryPort;

    constructor({
        uploadSessionsRepository,
    }: {
        uploadSessionsRepository: UploadSessionsRepositoryPort;
    }) {
        this.uploadSessionsRepository = uploadSessionsRepository;
    }

    async execute(
        command: GetUploadSessionMetadataCommand
    ): Promise<GetUploadSessionMetadataResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const uploadSessionId = UploadSessionId.from(command.uploadId);

        const uploadSession = await this.uploadSessionsRepository.findByIdWithChunks(
            applicationId,
            uploadSessionId
        );

        if (!uploadSession) {
            return failure(UPLOAD_SESSION_NOT_FOUND);
        }

        return success(toUploadSessionDTO(uploadSession));
    }
}
