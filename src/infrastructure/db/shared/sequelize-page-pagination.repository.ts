import type { FindAndCountOptions, Order, OrderItem } from 'sequelize';

import type { PagePaginationRepositoryPort } from '../../../domain/ports/page-pagination-repository.port.ts';
import type { RepositoryScopeArguments } from '../../../domain/ports/repository.port.ts';
import { ORDER_DIRECTIONS } from '../../../domain/schemas/order.schema.ts';
import type {
    PaginatedResult,
    PaginationInput,
} from '../../../domain/schemas/pagination.schema.ts';
import type Entity from '../../../domain/shared/entity.base.ts';
import { validateOrder } from '../../../domain/shared/order.ts';
import { createPaginatedResult, createPagination } from '../../../domain/shared/pagination.ts';
import { SequelizeGenericRepository } from './sequelize-generic.repository.ts';

export class SequelizePagePaginationRepository<
    TEntity extends Entity,
    TRecord extends object,
    TInsertArguments extends readonly unknown[] = [],
    TScope = never,
>
    extends SequelizeGenericRepository<TEntity, TRecord, TInsertArguments, TScope>
    implements PagePaginationRepositoryPort<TEntity, TInsertArguments, TScope>
{
    public async getAll(
        ...arguments_: [...RepositoryScopeArguments<TScope>, pagination?: PaginationInput]
    ): Promise<PaginatedResult<TEntity>> {
        const pagination = (this.scopeConfig ? arguments_[1] : arguments_[0]) as
            PaginationInput | undefined;
        const where = this.scopeConfig ? this.scopeConfig.where(arguments_[0] as TScope) : {};
        return this.findPage(pagination ?? {}, { where }, (record) => this.mapper.toDomain(record));
    }

    /**
     * Applies pagination in SQL and counts distinct root records so joins do not inflate totals.
     * Custom collection queries reuse this method with their filters, joins, ordering, and mapper.
     * Requested ordering overrides the collection defaults and receives a primary-key tie-breaker.
     * Without requested ordering, the collection defaults or primary-key order remain in effect.
     */
    protected async findPage<TItem>(
        input: PaginationInput,
        options: Omit<FindAndCountOptions<TRecord>, 'limit' | 'offset' | 'transaction' | 'group'>,
        mapRecord: (record: TRecord) => TItem
    ): Promise<PaginatedResult<TItem>> {
        const pagination = createPagination(input);
        const { rows, count } = await this.model.findAndCountAll({
            ...options,
            limit: pagination.limit,
            offset: pagination.offset,
            order: this.resolveOrder(pagination.order, options.order),
            // Count each root record once when joins multiply rows. This protects the count;
            // it does not change paging of joined rows.
            distinct: true,
            col: String(this.idAttribute),
            transaction: this.transaction,
        });

        return createPaginatedResult(
            rows.map((row) => mapRecord(row.get({ plain: true }))),
            count,
            pagination
        );
    }

    private resolveOrder(order: PaginationInput['order'], defaultOrder?: Order): Order {
        const idAttribute = String(this.idAttribute);
        if (!order) return defaultOrder ?? [[idAttribute, ORDER_DIRECTIONS.ASC]];

        validateOrder(order, Object.keys(this.model.getAttributes()));
        const requestedOrder: OrderItem[] = order.map(({ field, direction }) => [field, direction]);
        if (!order.some(({ field }) => field === idAttribute)) {
            requestedOrder.push([idAttribute, ORDER_DIRECTIONS.ASC]);
        }
        return requestedOrder;
    }
}
