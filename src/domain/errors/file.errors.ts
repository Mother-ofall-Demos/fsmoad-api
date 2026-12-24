import { DomainError } from './domain.error.ts';

export class FileNameAlreadyExistsError extends DomainError {
    constructor() {
        super('A file with this name already exists in this namespace and workspace');
    }
}
