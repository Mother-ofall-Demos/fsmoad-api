import { DEFAULT_FILE_STATUS_FILTER } from '../../../../domain/constants/file.constants.ts';
import type {
    FileFilters,
    FilesRepositoryPort,
} from '../../../../domain/ports/files-repository.port.ts';
import { mapPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import { MimeType } from '../../../../domain/value-objects/file/mime-type.vo.ts';
import { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import { Status } from '../../../../domain/value-objects/file/status.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import type { GetAllApplicationFilesCommand } from './get-all-application-files.command.ts';
import type { GetAllApplicationFilesResult } from './get-all-application-files.result.ts';
import type { GetAllApplicationFilesUseCase } from './get-all-application-files.usecase.ts';

export class GetAllApplicationFilesHandler implements GetAllApplicationFilesUseCase {
    private readonly filesRepository: FilesRepositoryPort;

    constructor({ filesRepository }: { filesRepository: FilesRepositoryPort }) {
        this.filesRepository = filesRepository;
    }

    async execute(command: GetAllApplicationFilesCommand): Promise<GetAllApplicationFilesResult> {
        const { applicationId, q, workspaceId, namespace, mimeType, extension, status } =
            command.filters;
        const scope = { applicationId: ApplicationId.from(applicationId) };
        const filters: FileFilters = {};
        if (q !== undefined) filters.q = q;
        if (workspaceId !== undefined) filters.workspaceId = WorkspaceId.from(workspaceId);
        if (namespace !== undefined) filters.namespace = Namespace.from(namespace);
        if (mimeType !== undefined) filters.mimeType = MimeType.from(mimeType);
        if (extension !== undefined) filters.extension = Extension.from(extension);
        filters.status = Status.from(status === undefined ? DEFAULT_FILE_STATUS_FILTER : status);

        const files = await this.filesRepository.getAll(scope, command.pagination, filters);

        return mapPaginatedResult(files, toFileDTO);
    }
}
