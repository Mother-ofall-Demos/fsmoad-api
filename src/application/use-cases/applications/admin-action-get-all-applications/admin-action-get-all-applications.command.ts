import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';
import type { ApplicationStatus } from '../../../../domain/types/application/status.type.ts';

interface AdminActionGetAllApplicationsFilters {
    status?: ApplicationStatus | '*';
}

export interface AdminActionGetAllApplicationsCommand {
    pagination: PaginationInput;
    filters: AdminActionGetAllApplicationsFilters;
}
