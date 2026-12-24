export class DomainError extends Error {
    constructor(message: string, options?: ErrorOptions) {
        super(message, options);
        this.name = new.target.name;
    }
}

export class EntityNotFoundError extends DomainError {
    public readonly entity: string;

    constructor(entity: string, id: string) {
        super(`${entity} with id ${id} was not found`);
        this.entity = entity;
    }
}

export class InvalidPaginationCursorError extends DomainError {
    constructor() {
        super('Cursor does not match a record in this collection');
    }
}
