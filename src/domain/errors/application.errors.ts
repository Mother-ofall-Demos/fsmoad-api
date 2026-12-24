import { DomainError } from './domain.error.ts';

export class ApplicationAlreadyExistsError extends DomainError {
    constructor() {
        super('An application with this ID already exists');
    }
}
