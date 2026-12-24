import { DomainError } from '../errors/domain.error.ts';
import {
    type PaginatedResult,
    type Pagination,
    type PaginationInput,
    PaginationMetadataSchema,
    PaginationSchema,
} from '../schemas/pagination.schema.ts';

/** Internal and HTTP callers share the domain schema's defaults and bounds. */
export function createPagination(input: PaginationInput = {}): Pagination & { offset: number } {
    const parsed = PaginationSchema.safeParse(input);
    if (!parsed.success) throw new DomainError('Invalid pagination');
    const pagination = parsed.data;
    return { ...pagination, offset: (pagination.page - 1) * pagination.limit };
}

/** Empty collections have zero pages; out-of-range requests retain their requested page. */
export function createPaginatedResult<TItem>(
    data: TItem[],
    totalRecords: number,
    { page, limit }: Pagination
): PaginatedResult<TItem> {
    createPagination({ page, limit });
    if (!PaginationMetadataSchema.shape.totalRecords.safeParse(totalRecords).success) {
        throw new DomainError('Invalid record count');
    }
    const totalPages = Math.ceil(totalRecords / limit);
    return {
        data,
        pagination: {
            page,
            limit,
            totalPages,
            totalRecords,
            hasNext: page < totalPages,
            hasPrevious: page > 1 && totalPages > 0,
        },
    };
}

export function mapPaginatedResult<TItem, TMappedItem>(
    result: PaginatedResult<TItem>,
    mapItem: (item: TItem) => TMappedItem
): PaginatedResult<TMappedItem> {
    return { data: result.data.map((item) => mapItem(item)), pagination: result.pagination };
}
