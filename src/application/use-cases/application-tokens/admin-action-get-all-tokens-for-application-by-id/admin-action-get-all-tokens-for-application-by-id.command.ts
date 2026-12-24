import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';

export interface AdminActionGetAllTokensForApplicationByIdCommand {
    applicationId: string;
    pagination: PaginationInput;
}
