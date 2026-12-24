import { DomainError } from './domain.error.ts';

export class RequestLogAlreadyExistsError extends DomainError {
    constructor() {
        super('A request log with this ID already exists');
    }
}
