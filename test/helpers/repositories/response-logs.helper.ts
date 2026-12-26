import type { ResponseLogsRepositoryPort } from '../../../src/domain/ports/response-logs-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockResponseLogsRepository() {
    return createMockPort<ResponseLogsRepositoryPort>({
        getAll: true,
        getAllForAdmin: true,
        getAllByRequestIdForAdmin: true,
        findById: true,
        findByIdForAdmin: true,
        getStatisticsForAdmin: true,
        insert: true,
        insertForAdmin: true,
    });
}
