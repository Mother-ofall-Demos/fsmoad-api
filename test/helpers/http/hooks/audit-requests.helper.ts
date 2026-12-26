import type { FastifyRequest } from 'fastify';

import { auditRequests } from '../../../../src/api/hooks/auditing/requests.hook.ts';
import type { CreateRequestLogCommand } from '../../../../src/application/use-cases/auditing/create-request-log/create-request-log.command.ts';
import { CreateRequestLogHandler } from '../../../../src/application/use-cases/auditing/create-request-log/create-request-log.handler.ts';
import type { RequestLog } from '../../../../src/domain/entities/auditing/request/log.entity.ts';
import { createMockRequestLogsRepository } from '../../repositories/request-logs.helper.ts';
import {
    configureAuditRepository,
    createAuditCapture,
    createAuditCommandProperties,
    createAuditInvocation,
    createAuditScope,
} from './auditing.helper.ts';

export function createAuditRequestsFixture(overrides: Record<string, unknown> = {}) {
    const credential = 'sensitive-test-value';
    const repository = createMockRequestLogsRepository();
    const { persist, insert } = createAuditCapture<RequestLog, CreateRequestLogCommand>((log) => ({
        ...createAuditCommandProperties(log),
        action: log.action.value,
        details: {
            actualEndpoint: log.details.actualEndpoint,
            pathParams: log.details.pathParams,
            queryParams: log.details.queryParams,
            body: log.details.body,
        },
    }));
    configureAuditRepository(repository.insert, repository.insertForSystem, insert);
    const context = createAuditScope(
        'createRequestLogHandler',
        (dependencies) =>
            new CreateRequestLogHandler({
                requestLogsRepository: repository,
                ...dependencies,
            })
    );
    const request = {
        id: 'request-9b376e46-c2fc-4f75-a224-5e11f8cf0401',
        applicationId: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
        method: 'POST',
        url: '/v1/workspaces?access_token=credential',
        is404: false,
        routeOptions: { url: '/v1/workspaces', schema: { action: 'Create a workspace' } },
        body: { title: 'Documents', password: credential },
        server: context.server,
        log: context.log,
        ...overrides,
    } as unknown as FastifyRequest;
    return createAuditInvocation(context, persist, () => auditRequests(request));
}
