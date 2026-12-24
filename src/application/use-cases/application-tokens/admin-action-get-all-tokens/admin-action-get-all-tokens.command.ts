import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';

export interface AdminActionGetAllTokensCommand {
    pagination: PaginationInput;
}
