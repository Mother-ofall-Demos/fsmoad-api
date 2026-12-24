import { DomainError } from './domain.error.ts';

export class ApplicationTokenAlreadyExistsError extends DomainError {
    constructor() {
        super('An application token with this ID already exists');
    }
}

export class ApplicationTokenKeyPrefixAlreadyExistsError extends DomainError {
    constructor() {
        super('An application token with this key prefix already exists');
    }
}
