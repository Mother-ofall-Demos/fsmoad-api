import type { UploadSessionFileChunksRepositoryPort } from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as UploadSessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';
import type { GetUploadCommittedOffsetCommand } from './get-upload-committed-offset.command.ts';
import type { GetUploadCommittedOffsetResult } from './get-upload-committed-offset.result.ts';
import type { GetUploadCommittedOffsetUseCase } from './get-upload-committed-offset.usecase.ts';

export class GetUploadCommittedOffsetHandler implements GetUploadCommittedOffsetUseCase {
    private readonly uploadSessionsRepository: UploadSessionsRepositoryPort;
    private readonly uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;

    constructor({
        uploadSessionsRepository,
        uploadSessionFileChunksRepository,
    }: {
        uploadSessionsRepository: UploadSessionsRepositoryPort;
        uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
    }) {
        this.uploadSessionsRepository = uploadSessionsRepository;
        this.uploadSessionFileChunksRepository = uploadSessionFileChunksRepository;
    }

    async execute(
        command: GetUploadCommittedOffsetCommand
    ): Promise<GetUploadCommittedOffsetResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const uploadSessionId = UploadSessionId.from(command.uploadId);

        const uploadSession = await this.uploadSessionsRepository.findById(
            { applicationId },
            uploadSessionId
        );
        if (!uploadSession) {
            return failure(UPLOAD_SESSION_NOT_FOUND);
        }

        const committedFileChunks =
            await this.uploadSessionFileChunksRepository.getUploadPartsWithOffsetContent(
                uploadSessionId
            );

        const committedOffset = committedFileChunks.reduce(
            (offset, chunk) => offset + BigInt(chunk.totalCommittedOffset.value),
            0n
        );

        return success({
            uploadOffset: committedOffset,
            uploadLength: uploadSession.totalSizeBytes.value,
        });
    }
}
