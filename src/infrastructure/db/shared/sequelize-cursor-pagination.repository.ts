import type { FindOptions, Order, WhereOptions } from 'sequelize';
import { Op } from 'sequelize';

import { DomainError, InvalidPaginationCursorError } from '../../../domain/errors/domain.error.ts';
import type { CursorPaginationRepositoryPort } from '../../../domain/ports/cursor-pagination-repository.port.ts';
import type { RepositoryScopeArguments } from '../../../domain/ports/repository.port.ts';
import {
    type CursorPaginatedResult,
    type CursorPaginationInput,
    PaginationCursorSchema,
} from '../../../domain/schemas/cursor-pagination.schema.ts';
import type { OrderClause, OrderDirection } from '../../../domain/schemas/order.schema.ts';
import {
    createCursorPaginatedResult,
    createCursorPagination,
} from '../../../domain/shared/cursor-pagination.ts';
import type Entity from '../../../domain/shared/entity.base.ts';
import { validateOrder } from '../../../domain/shared/order.ts';
import { SequelizeGenericRepository } from './sequelize-generic.repository.ts';

type CursorFindOptions<TRecord extends object> = Omit<
    FindOptions<TRecord>,
    'limit' | 'offset' | 'transaction' | 'order' | 'attributes' | 'group' | 'rejectOnEmpty'
> & { order?: OrderClause[] };

export class SequelizeCursorPaginationRepository<
    TEntity extends Entity,
    TRecord extends object,
    TInsertArguments extends readonly unknown[] = [],
    TScope = never,
>
    extends SequelizeGenericRepository<TEntity, TRecord, TInsertArguments, TScope>
    implements CursorPaginationRepositoryPort<TEntity, TInsertArguments, TScope>
{
    /** Override when the record stores its creation time under a different attribute. */
    protected readonly cursorCreatedAtAttribute: keyof TRecord = 'createdAt' as keyof TRecord;

    public async getAll(
        ...arguments_: [...RepositoryScopeArguments<TScope>, pagination?: CursorPaginationInput]
    ): Promise<CursorPaginatedResult<TEntity>> {
        const pagination = (this.scopeConfig ? arguments_[1] : arguments_[0]) as
            CursorPaginationInput | undefined;
        const where = this.scopeConfig ? this.scopeConfig.where(arguments_[0] as TScope) : {};
        return this.findCursorPage(pagination ?? {}, { where }, (record) =>
            this.mapper.toDomain(record)
        );
    }

    /**
     * Query root records in traversal order, then restore the collection order for previous pages.
     * Cursor lookup shares all collection filters and joins so it cannot cross collection scopes.
     * Resolve other sort values from that record and compare the entire order lexicographically.
     */
    protected async findCursorPage<TItem>(
        input: CursorPaginationInput,
        options: CursorFindOptions<TRecord>,
        mapRecord: (record: TRecord) => TItem
    ): Promise<CursorPaginatedResult<TItem>> {
        const pagination = createCursorPagination(input);
        const { where = {}, order: defaultOrder, ...queryOptions } = options;
        const order = this.resolveOrder(pagination.order ?? defaultOrder);
        const previous = pagination.direction === 'previous';
        let cursor: TRecord | undefined;

        if (pagination.cursorId !== undefined) {
            const row = await this.model.findOne({
                ...queryOptions,
                where: {
                    [Op.and]: [
                        where,
                        {
                            [this.idAttribute]: pagination.cursorId,
                            [this.cursorCreatedAtAttribute]: pagination.cursorCreatedAt,
                        } as WhereOptions<TRecord>,
                    ],
                },
                transaction: this.transaction,
            });
            if (!row) throw new InvalidPaginationCursorError();
            cursor = row.get({ plain: true });
        }

        const rows = await this.model.findAll({
            ...queryOptions,
            where: cursor
                ? { [Op.and]: [where, this.cursorWhere(cursor, order, previous)] }
                : where,
            order: order.map(({ field, direction }) => [
                field,
                previous ? this.reverseDirection(direction) : direction,
            ]) as Order,
            limit: pagination.limit + 1,
            transaction: this.transaction,
        });

        const hasMore = rows.length > pagination.limit;
        const page = rows.slice(0, pagination.limit);
        if (previous) page.reverse();
        // A validated cursor belongs to this collection and proves there is a record on
        // the opposite side, even when the requested traversal returns an empty page.
        const availability = previous
            ? { hasNext: cursor !== undefined, hasPrevious: hasMore }
            : { hasNext: hasMore, hasPrevious: cursor !== undefined };

        const records = page.map((row) => row.get({ plain: true }));
        const createCursor = (record: TRecord | undefined) =>
            record === undefined
                ? null
                : PaginationCursorSchema.parse({
                      id: record[this.idAttribute],
                      createdAt: record[this.cursorCreatedAtAttribute],
                  });
        const cursors = {
            next: availability.hasNext ? createCursor(records.at(-1)) : null,
            previous: availability.hasPrevious ? createCursor(records[0]) : null,
        };

        return createCursorPaginatedResult(
            records.map((record) => mapRecord(record)),
            {
                ...availability,
                ...cursors,
            },
            pagination
        );
    }

    private resolveOrder(input?: OrderClause[]): OrderClause[] {
        const idAttribute = String(this.idAttribute);
        const order = input ?? [{ field: idAttribute, direction: 'ASC' }];
        validateOrder(order, Object.keys(this.model.getAttributes()));
        const clauses = order.map((clause) => ({ ...clause }));
        if (!clauses.some(({ field }) => field === idAttribute)) {
            clauses.push({ field: idAttribute, direction: 'ASC' });
        }
        return clauses;
    }

    private cursorWhere(
        cursor: TRecord,
        order: OrderClause[],
        previous: boolean
    ): WhereOptions<TRecord> {
        const alternatives: WhereOptions<TRecord>[] = [];
        const prefix: WhereOptions<TRecord>[] = [];
        for (const { field, direction } of order) {
            const value = cursor[field as keyof TRecord];
            if (value === undefined) {
                throw new DomainError('Cursor ordering requires values for all sort fields');
            }
            const comparison = this.comparisonWhere(
                field,
                value,
                previous ? this.reverseDirection(direction) : direction
            );
            if (comparison) alternatives.push({ [Op.and]: [...prefix, comparison] });
            prefix.push({ [field]: { [Op.eq]: value } } as WhereOptions<TRecord>);
        }
        return { [Op.or]: alternatives };
    }

    /** PostgreSQL sorts NULL last for ASC and first for DESC; reversal also reverses that order. */
    private comparisonWhere(
        field: string,
        value: unknown,
        direction: OrderDirection
    ): WhereOptions<TRecord> | null {
        if (value === null) {
            return direction === 'ASC'
                ? null
                : ({ [field]: { [Op.ne]: null } } as WhereOptions<TRecord>);
        }
        if (direction === 'DESC') return { [field]: { [Op.lt]: value } } as WhereOptions<TRecord>;
        return {
            [Op.or]: [{ [field]: { [Op.gt]: value } }, { [field]: null }],
        } as WhereOptions<TRecord>;
    }

    private reverseDirection(direction: OrderDirection): OrderDirection {
        return direction === 'ASC' ? 'DESC' : 'ASC';
    }
}
