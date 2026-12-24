import { DEFAULT_UPLOAD_SESSION_STATUS } from '../../../../domain/constants/upload-session.constants.ts';
import type {
    UploadSessionFilters,
    UploadSessionsRepositoryPort,
} from '../../../../domain/ports/upload-sessions-repository.port.ts';
import { mapPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import { MimeType } from '../../../../domain/value-objects/file/mime-type.vo.ts';
import { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import { UploadSessionStatus } from '../../../../domain/value-objects/upload-session/session-status.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toUploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import type { GetAllApplicationUploadsCommand } from './get-all-application-uploads.command.ts';
import type { GetAllApplicationUploadsResult } from './get-all-application-uploads.result.ts';
import type { GetAllApplicationUploadsUseCase } from './get-all-application-uploads.usecase.ts';

export class GetAllApplicationUploadsHandler implements GetAllApplicationUploadsUseCase {
    private readonly uploadSessionsRepository: UploadSessionsRepositoryPort;

    constructor({
        uploadSessionsRepository,
    }: {
        uploadSessionsRepository: UploadSessionsRepositoryPort;
    }) {
        this.uploadSessionsRepository = uploadSessionsRepository;
    }

    async execute(
        command: GetAllApplicationUploadsCommand
    ): Promise<GetAllApplicationUploadsResult> {
        const { applicationId, q, workspaceId, namespace, mimeType, extension, status } =
            command.filters;
        const listScope = { applicationId: ApplicationId.from(applicationId) };

        const filters: UploadSessionFilters = {};
        if (q !== undefined) filters.q = q;
        if (workspaceId !== undefined) filters.workspaceId = WorkspaceId.from(workspaceId);
        if (namespace !== undefined) filters.namespace = Namespace.from(namespace);
        if (mimeType !== undefined) filters.mimeType = MimeType.from(mimeType);
        if (extension !== undefined) filters.extension = Extension.from(extension);
        filters.status = UploadSessionStatus.from(
            status === undefined ? DEFAULT_UPLOAD_SESSION_STATUS : status
        );

        const uploadSessions = await this.uploadSessionsRepository.getAll(
            listScope,
            command.pagination,
            filters
        );

        return mapPaginatedResult(uploadSessions, toUploadSessionDTO);
    }
}
