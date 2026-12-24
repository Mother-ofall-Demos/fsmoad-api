import type {
    CursorPaginatedResult,
    CursorPaginationInput,
} from '../schemas/cursor-pagination.schema.ts';
import type Entity from '../shared/entity.base.ts';
import type { RepositoryPort, RepositoryScopeArguments } from './repository.port.ts';

export interface CursorPaginationRepositoryPort<
    TEntity extends Entity,
    TInsertArguments extends readonly unknown[] = [],
    TScope = never,
> extends RepositoryPort<TEntity, TInsertArguments, TScope> {
    getAll(
        ...arguments_: [...RepositoryScopeArguments<TScope>, pagination?: CursorPaginationInput]
    ): Promise<CursorPaginatedResult<TEntity>>;
}
