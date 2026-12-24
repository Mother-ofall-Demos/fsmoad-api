import type Entity from '../shared/entity.base.ts';

/** A scoped repository requires its scope as the first argument of every operation. */
export type RepositoryScopeArguments<TScope> = [TScope] extends [never] ? [] : [scope: TScope];

export interface RepositoryPort<
    TEntity extends Entity,
    TInsertArguments extends readonly unknown[] = [],
    TScope = never,
> {
    findById(
        ...arguments_: [...RepositoryScopeArguments<TScope>, id: TEntity['id']]
    ): Promise<TEntity | null>;
    insert(
        ...arguments_: [
            ...RepositoryScopeArguments<TScope>,
            entity: TEntity,
            ...insertArguments: TInsertArguments,
        ]
    ): Promise<TEntity>;
    update(...arguments_: [...RepositoryScopeArguments<TScope>, entity: TEntity]): Promise<TEntity>;
    delete(...arguments_: [...RepositoryScopeArguments<TScope>, id: TEntity['id']]): Promise<void>;
}
