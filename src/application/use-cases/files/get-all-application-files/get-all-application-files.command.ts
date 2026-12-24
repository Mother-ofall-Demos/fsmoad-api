import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';
import type { FileStatus } from '../../../../domain/types/file/status.type.ts';

interface GetAllApplicationFilesFilters {
    applicationId: string;
    q?: string;
    workspaceId?: string;
    namespace?: string;
    mimeType?: string;
    extension?: string;
    status?: FileStatus;
}

export interface GetAllApplicationFilesCommand {
    pagination: PaginationInput;
    filters: GetAllApplicationFilesFilters;
}
