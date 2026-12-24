import { DomainError } from '../errors/domain.error.ts';
import {
    type CursorPaginatedResult,
    type CursorPagination,
    type CursorPaginationInput,
    type CursorPaginationMetadata,
    CursorPaginationMetadataSchema,
    CursorPaginationSchema,
} from '../schemas/cursor-pagination.schema.ts';

/** Internal and HTTP callers share cursor validation, defaults, and bounds. */
export function createCursorPagination(input: CursorPaginationInput = {}): CursorPagination {
    const parsed = CursorPaginationSchema.safeParse(input);
    if (!parsed.success) throw new DomainError('Invalid cursor pagination');
    return parsed.data;
}

/** Repositories supply navigation flags and boundary cursors in collection order. */
export function createCursorPaginatedResult<TItem>(
    data: TItem[],
    { hasNext, hasPrevious, next, previous }: Omit<CursorPaginationMetadata, 'limit'>,
    { limit }: CursorPagination
): CursorPaginatedResult<TItem> {
    const cursors = data.length > 0 ? { next, previous } : { next: null, previous: null };
    const parsed = CursorPaginationMetadataSchema.safeParse({
        limit,
        hasNext,
        hasPrevious,
        ...cursors,
    });
    if (!parsed.success) throw new DomainError('Invalid cursor pagination metadata');
    return { data, pagination: parsed.data };
}

export function mapCursorPaginatedResult<TItem, TMappedItem>(
    result: CursorPaginatedResult<TItem>,
    mapItem: (item: TItem) => TMappedItem
): CursorPaginatedResult<TMappedItem> {
    return { data: result.data.map((item) => mapItem(item)), pagination: result.pagination };
}
