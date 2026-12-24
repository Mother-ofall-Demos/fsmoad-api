import { DomainError } from './domain.error.ts';

export class WorkspaceAlreadyExistsError extends DomainError {
    constructor() {
        super('Workspace already exists');
    }
}

export class WorkspaceNameAlreadyExistsError extends DomainError {
    constructor() {
        super('A workspace with this name already exists');
    }
}

export class WorkspaceSlugAlreadyExistsError extends DomainError {
    constructor() {
        super('A workspace with this slug already exists');
    }
}
