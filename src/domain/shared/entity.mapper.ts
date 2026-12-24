/** DTO projection is supplied by an application mapper, keeping DB adapters independent of use cases. */
export interface EntityMapper<TEntity, TPersistence, TDTO = unknown> {
    toDomain(record: TPersistence): TEntity;
    toPersistence(entity: TEntity): TPersistence;
    toDTO(entity: TEntity): TDTO;
}
