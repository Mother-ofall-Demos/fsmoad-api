import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';
import type { UploadSessionStatus } from '../../../../domain/types/upload-session/session-status.types.ts';

interface GetAllApplicationUploadsFilters {
    applicationId: string;
    q?: string;
    workspaceId?: string;
    namespace?: string;
    mimeType?: string;
    extension?: string;
    status?: UploadSessionStatus;
}

export interface GetAllApplicationUploadsCommand {
    pagination: PaginationInput;
    filters: GetAllApplicationUploadsFilters;
}
