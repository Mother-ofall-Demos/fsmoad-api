import type { RequestLogsRepositoryPort } from '../../../src/domain/ports/request-logs-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockRequestLogsRepository() {
    return createMockPort<RequestLogsRepositoryPort>({
        getAll: true,
        getAllForAdmin: true,
        getAllByRequestIdForAdmin: true,
        findById: true,
        findByIdForAdmin: true,
        getStatisticsForAdmin: true,
        insert: true,
        insertForSystem: true,
    });
}
