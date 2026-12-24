import type { CreationAttributes, Model, ModelStatic, Transaction, WhereOptions } from 'sequelize';
import { Op } from 'sequelize';

import { EntityNotFoundError } from '../../../domain/errors/domain.error.ts';
import type {
    RepositoryPort,
    RepositoryScopeArguments,
} from '../../../domain/ports/repository.port.ts';
import type Entity from '../../../domain/shared/entity.base.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';

/**
 * Scoped repositories supply a scope filter and a write-scope assertion. Unscoped
 * repositories use the existing global operations.
 *
 * Common persistence operations with an optional transaction supplied by the DI scope.
 * Every query forwards the bound transaction, including reads of uncommitted changes.
 * Subclasses overriding query methods must also pass this.transaction explicitly.
 * Transaction ownership remains with dbTransaction; repositories never commit or roll back.
 */
export class SequelizeGenericRepository<
    TEntity extends Entity,
    TRecord extends object,
    TInsertArguments extends readonly unknown[] = [],
    TScope = never,
> implements RepositoryPort<TEntity, TInsertArguments, TScope> {
    protected readonly model: ModelStatic<Model<TRecord, TRecord>>;
    protected readonly mapper: EntityMapper<TEntity, TRecord>;
    /** Undefined for ordinary scopes; shared across repositories inside a transaction scope. */
    protected readonly transaction?: Transaction;
    protected readonly idAttribute: keyof TRecord;
    protected readonly scopeConfig?: {
        where: (scope: TScope) => WhereOptions<TRecord>;
        assertEntity: (scope: TScope, entity: TEntity) => void;
    };

    /** Stores the optional transaction used by all operations on this repository instance. */
    protected constructor(
        model: ModelStatic<Model<TRecord, TRecord>>,
        mapper: EntityMapper<TEntity, TRecord>,
        idAttribute: keyof TRecord,
        transaction?: Transaction,
        ...scopeConfig: [TScope] extends [never]
            ? []
            : [
                  {
                      where: (scope: TScope) => WhereOptions<TRecord>;
                      assertEntity: (scope: TScope, entity: TEntity) => void;
                  },
              ]
    ) {
        this.model = model;
        this.mapper = mapper;
        this.idAttribute = idAttribute;
        this.transaction = transaction;
        this.scopeConfig = scopeConfig[0];
    }

    public async findById(
        ...arguments_: [...RepositoryScopeArguments<TScope>, id: TEntity['id']]
    ): Promise<TEntity | null> {
        const id = (this.scopeConfig ? arguments_[1] : arguments_[0]) as TEntity['id'];
        const row = this.scopeConfig
            ? await this.model.findOne({
                  where: this.scopedIdWhere(id, arguments_[0] as TScope),
                  transaction: this.transaction,
              })
            : await this.model.findByPk(id.value, { transaction: this.transaction });
        return row ? this.mapper.toDomain(row.get({ plain: true })) : null;
    }

    public async insert(
        ...arguments_: [
            ...RepositoryScopeArguments<TScope>,
            entity: TEntity,
            ...insertArguments: TInsertArguments,
        ]
    ): Promise<TEntity> {
        const entity = (this.scopeConfig ? arguments_[1] : arguments_[0]) as TEntity;
        if (this.scopeConfig) this.scopeConfig.assertEntity(arguments_[0] as TScope, entity);
        try {
            const row = await this.model.create(
                this.mapper.toPersistence(entity) as unknown as CreationAttributes<
                    Model<TRecord, TRecord>
                >,
                // Preserve domain timestamps on creation, just as update() does below.
                { transaction: this.transaction, silent: true }
            );
            return this.mapper.toDomain(row.get({ plain: true }));
        } catch (error) {
            throw this.mapWriteError(error);
        }
    }

    public async update(
        ...arguments_: [...RepositoryScopeArguments<TScope>, entity: TEntity]
    ): Promise<TEntity> {
        const entity = (this.scopeConfig ? arguments_[1] : arguments_[0]) as TEntity;
        if (this.scopeConfig) this.scopeConfig.assertEntity(arguments_[0] as TScope, entity);
        try {
            const [updatedRows] = await this.model.update(this.mapper.toPersistence(entity), {
                where: this.scopedIdWhere(entity.id, arguments_[0] as TScope),
                transaction: this.transaction,
                // Domain timestamps come from the injected clock; Sequelize must preserve them.
                silent: true,
            });

            if (updatedRows === 0) {
                throw new EntityNotFoundError(this.model.name, entity.id.value);
            }
            return entity;
        } catch (error) {
            throw this.mapWriteError(error);
        }
    }

    /** Subclasses translate known insert/update failures; deletes retain parent restrictions. */
    protected mapWriteError(error: unknown): unknown {
        return error;
    }

    public async delete(
        ...arguments_: [...RepositoryScopeArguments<TScope>, id: TEntity['id']]
    ): Promise<void> {
        const id = (this.scopeConfig ? arguments_[1] : arguments_[0]) as TEntity['id'];
        const deletedRows = await this.model.destroy({
            where: this.scopedIdWhere(id, arguments_[0] as TScope),
            transaction: this.transaction,
        });
        if (deletedRows === 0) throw new EntityNotFoundError(this.model.name, id.value);
    }

    private idWhere(id: TEntity['id']): WhereOptions<TRecord> {
        return { [this.idAttribute]: id.value } as WhereOptions<TRecord>;
    }

    private scopedIdWhere(id: TEntity['id'], scope: TScope): WhereOptions<TRecord> {
        const idFilter = this.idWhere(id);
        return this.scopeConfig
            ? { [Op.and]: [this.scopeConfig.where(scope), idFilter] }
            : idFilter;
    }
}
