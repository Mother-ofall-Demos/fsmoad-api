import type { ApplicationTokensRepositoryPort } from '../../../src/domain/ports/application-tokens-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockApplicationTokensRepository() {
    return createMockPort<ApplicationTokensRepositoryPort>({
        getAllForAdmin: true,
        getAll: true,
        findById: true,
        findByKeyPrefix: true,
        insert: true,
        updateName: true,
        revoke: true,
        delete: true,
    });
}
