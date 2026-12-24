import { DomainError } from './domain.error.ts';

export class ResponseLogAlreadyExistsError extends DomainError {
    constructor() {
        super('A response log with this ID already exists');
    }
}
