import { CreateRequestLogHandler } from '../../../../src/application/use-cases/auditing/create-request-log/create-request-log.handler.ts';
import { CreateResponseLogHandler } from '../../../../src/application/use-cases/auditing/create-response-log/create-response-log.handler.ts';
import { GetAllRequestLogsHandler } from '../../../../src/application/use-cases/auditing/get-all-request-logs/get-all-request-logs.handler.ts';
import { GetAllResponseLogsHandler } from '../../../../src/application/use-cases/auditing/get-all-response-logs/get-all-response-logs.handler.ts';
import { GetLogStatisticsHandler } from '../../../../src/application/use-cases/auditing/get-log-statistics/get-log-statistics.handler.ts';
import { GetRequestLogByIdHandler } from '../../../../src/application/use-cases/auditing/get-request-log-by-id/get-request-log-by-id.handler.ts';
import { GetRequestLogStatisticsHandler } from '../../../../src/application/use-cases/auditing/get-request-log-statistics/get-request-log-statistics.handler.ts';
import { GetResponseLogByIdHandler } from '../../../../src/application/use-cases/auditing/get-response-log-by-id/get-response-log-by-id.handler.ts';
import { GetResponseLogStatisticsHandler } from '../../../../src/application/use-cases/auditing/get-response-log-statistics/get-response-log-statistics.handler.ts';
import {
    createRequestLog,
    createRequestLogStatistics,
} from '../../factories/request-log.helper.ts';
import {
    createResponseLog,
    createResponseLogRecord,
    createResponseLogStatistics,
} from '../../factories/response-log.helper.ts';
import { createMockRequestLogsRepository } from '../../repositories/request-logs.helper.ts';
import { createMockResponseLogsRepository } from '../../repositories/response-logs.helper.ts';
import { createMockIdGenerator } from '../../services/id-generator.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';

export function createRequestLogHandlerFixture() {
    const requestLogsRepository = createMockRequestLogsRepository();
    const { insert, insertForSystem } = requestLogsRepository;
    insert.mockResolvedValue(createRequestLog());
    insertForSystem.mockResolvedValue(createRequestLog({ applicationId: null }));
    const timestamp = new Date('2026-12-16T12:00:00.000Z');
    const handler = new CreateRequestLogHandler({
        requestLogsRepository,
        idGenerator: createMockIdGenerator(() => '9b376e46-c2fc-4f75-a224-5e11f8cf0301'),
        utcDateService: createMockUtcDateService(() => timestamp),
    });
    return { handler, insert, insertForSystem, timestamp };
}

export function createResponseLogHandlerFixture() {
    const { id, timestamp, contentLength, ...properties } = createResponseLogRecord();
    const command = { ...properties, contentLength: BigInt(contentLength) };
    const responseLogsRepository = createMockResponseLogsRepository();
    const { insert, insertForAdmin } = responseLogsRepository;
    insert.mockResolvedValue(createResponseLog());
    insertForAdmin.mockResolvedValue(createResponseLog({ applicationId: null }));
    const handler = new CreateResponseLogHandler({
        responseLogsRepository,
        idGenerator: createMockIdGenerator(() => id),
        utcDateService: createMockUtcDateService(() => timestamp),
    });
    return { handler, command, insert, insertForAdmin };
}

export function createGetAllRequestLogsFixture() {
    const requestLogsRepository = createMockRequestLogsRepository();
    return {
        getAllForAdmin: requestLogsRepository.getAllForAdmin,
        handler: new GetAllRequestLogsHandler({ requestLogsRepository }),
    };
}

export function createGetAllResponseLogsFixture() {
    const responseLogsRepository = createMockResponseLogsRepository();
    return {
        getAllForAdmin: responseLogsRepository.getAllForAdmin,
        handler: new GetAllResponseLogsHandler({ responseLogsRepository }),
    };
}

export function createGetLogStatisticsFixture() {
    const period = { from: '2026-12-17T00:00:00.000Z', to: '2026-12-18T00:00:00.000Z' };
    const requests = {
        period,
        ...createRequestLogStatistics(),
        generatedAt: '2026-12-18T00:00:00.000Z',
    };
    const responses = {
        period,
        ...createResponseLogStatistics({
            storage: { totalBytesReceived: '0', totalBytesSent: '9007199254740993' },
        }),
        generatedAt: '2026-12-18T00:00:00.001Z',
    };
    const requestFixture = createGetRequestLogStatisticsFixture();
    const responseFixture = createGetResponseLogStatisticsFixture();
    requestFixture.now.mockReturnValue(new Date(requests.generatedAt));
    responseFixture.now.mockReturnValue(new Date(responses.generatedAt));
    responseFixture.getStatisticsForAdmin.mockResolvedValue(
        createResponseLogStatistics({ storage: responses.storage })
    );
    const handler = new GetLogStatisticsHandler({
        getRequestLogStatisticsHandler: requestFixture.handler,
        getResponseLogStatisticsHandler: responseFixture.handler,
    });
    return {
        handler,
        getRequests: requestFixture.getStatisticsForAdmin,
        getResponses: responseFixture.getStatisticsForAdmin,
        requests,
        responses,
    };
}

export function createGetRequestLogByIdFixture() {
    const requestLogsRepository = createMockRequestLogsRepository();
    return {
        findByIdForAdmin: requestLogsRepository.findByIdForAdmin,
        handler: new GetRequestLogByIdHandler({ requestLogsRepository }),
    };
}

export function createGetRequestLogStatisticsFixture() {
    const requestLogsRepository = createMockRequestLogsRepository();
    return createLogStatisticsFixture(
        createRequestLogStatistics(),
        requestLogsRepository,
        new Date('2026-12-17T15:40:00.000Z'),
        (utcDateService) =>
            new GetRequestLogStatisticsHandler({ requestLogsRepository, utcDateService })
    );
}

export function createGetResponseLogByIdFixture() {
    const responseLogsRepository = createMockResponseLogsRepository();
    return {
        findByIdForAdmin: responseLogsRepository.findByIdForAdmin,
        handler: new GetResponseLogByIdHandler({ responseLogsRepository }),
    };
}

export function createGetResponseLogStatisticsFixture() {
    const responseLogsRepository = createMockResponseLogsRepository();
    return createLogStatisticsFixture(
        createResponseLogStatistics(),
        responseLogsRepository,
        new Date('2026-12-18T15:40:00.000Z'),
        (utcDateService) =>
            new GetResponseLogStatisticsHandler({ responseLogsRepository, utcDateService })
    );
}

export function createLogStatisticsFixture<
    TStatistics,
    TRepository extends {
        getStatisticsForAdmin: { mockResolvedValue(value: TStatistics): unknown };
    },
    THandler,
>(
    statistics: TStatistics,
    repository: TRepository,
    instant: Date,
    build: (clock: ReturnType<typeof createMockUtcDateService>) => THandler
) {
    const getStatisticsForAdmin: TRepository['getStatisticsForAdmin'] =
        repository.getStatisticsForAdmin;
    getStatisticsForAdmin.mockResolvedValue(statistics);
    const clock = createMockUtcDateService(instant);
    return { statistics, getStatisticsForAdmin, now: clock.now, handler: build(clock) };
}
