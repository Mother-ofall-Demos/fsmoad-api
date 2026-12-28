import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as UploadSessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { toUploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';
import { getUploadPartPage } from '../../../shared/get-upload-part-page.ts';
import type { GetUploadSessionMetadataCommand } from './get-upload-session-metadata.command.ts';
import { type GetUploadSessionMetadataResult } from './get-upload-session-metadata.result.ts';
import type { GetUploadSessionMetadataUseCase } from './get-upload-session-metadata.usecase.ts';

export class GetUploadSessionMetadataHandler implements GetUploadSessionMetadataUseCase {
    private readonly storageGeneratorService: StorageGeneratorPort;
    private readonly uploadSessionsRepository: UploadSessionsRepositoryPort;
    private readonly uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;

    constructor({
        storageGeneratorService,
        uploadSessionsRepository,
        uploadSessionFileChunksRepository,
    }: {
        storageGeneratorService: StorageGeneratorPort;
        uploadSessionsRepository: UploadSessionsRepositoryPort;
        uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
    }) {
        this.storageGeneratorService = storageGeneratorService;
        this.uploadSessionsRepository = uploadSessionsRepository;
        this.uploadSessionFileChunksRepository = uploadSessionFileChunksRepository;
    }

    async execute(
        command: GetUploadSessionMetadataCommand
    ): Promise<GetUploadSessionMetadataResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const uploadSessionId = UploadSessionId.from(command.uploadId);

        const uploadSession = await this.uploadSessionsRepository.findById(
            { applicationId },
            uploadSessionId
        );

        if (!uploadSession) {
            return failure(UPLOAD_SESSION_NOT_FOUND);
        }

        const parts = await getUploadPartPage(
            this.uploadSessionFileChunksRepository,
            uploadSession,
            command.page ?? 1,
            this.storageGeneratorService
        );
        const lastId = uploadSession.lastChunkUploadedId;
        const lastChunk = lastId
            ? (parts.data.find((part) => part.id.equals(lastId)) ??
              (await this.uploadSessionFileChunksRepository.findById(uploadSessionId, lastId)))
            : null;
        return success(toUploadSessionDTO(uploadSession, parts, lastChunk));
    }
}
