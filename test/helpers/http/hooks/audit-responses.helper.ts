import type { FastifyReply, FastifyRequest } from 'fastify';

import { auditResponses } from '../../../../src/api/hooks/auditing/responses.hook.ts';
import type { CreateResponseLogCommand } from '../../../../src/application/use-cases/auditing/create-response-log/create-response-log.command.ts';
import { CreateResponseLogHandler } from '../../../../src/application/use-cases/auditing/create-response-log/create-response-log.handler.ts';
import type { ResponseLog } from '../../../../src/domain/entities/auditing/response/log.entity.ts';
import { createMockResponseLogsRepository } from '../../repositories/response-logs.helper.ts';
import {
    configureAuditRepository,
    createAuditCapture,
    createAuditCommandProperties,
    createAuditInvocation,
    createAuditScope,
} from './auditing.helper.ts';

const applicationId = 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9';

const workspaceId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

const fileId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc80';

export function createAuditResponsesFixture({
    statusCode = 200,
    contentLength,
    contentType,
    method = 'HEAD',
    writableEnded = true,
    responseError = null,
    url = `/files/${workspaceId}/${fileId}?access_token=secret`,
    routePattern = '/files/:workspaceId/:fileId',
}: {
    statusCode?: number;
    contentLength?: number | string;
    contentType?: string;
    method?: string;
    writableEnded?: boolean;
    responseError?: Error | null;
    url?: string;
    routePattern?: string;
} = {}) {
    const repository = createMockResponseLogsRepository();
    const { persist, insert } = createAuditCapture<ResponseLog, CreateResponseLogCommand>(
        (log) => ({
            ...createAuditCommandProperties(log),
            workspaceId: log.workspaceId?.value ?? null,
            fileId: log.fileId?.value ?? null,
            level: log.level.value,
            statusCode: log.statusCode.value,
            responseTime: log.responseTime.value,
            contentLength: log.contentLength.value,
            contentType: log.contentType.value,
            message: log.message.value,
        })
    );
    configureAuditRepository(repository.insert, repository.insertForAdmin, insert);
    const context = createAuditScope(
        'createResponseLogHandler',
        (dependencies) =>
            new CreateResponseLogHandler({
                responseLogsRepository: repository,
                ...dependencies,
            })
    );
    const request = {
        id: 'request-8b376e46-c2fc-4f75-a224-5e11f8cf0401',
        applicationId,
        method,
        url,
        is404: false,
        routeOptions: { url: routePattern },
        params: { workspaceId, fileId },
        server: context.server,
        log: context.log,
    } as unknown as FastifyRequest;
    const reply = {
        raw: { writableEnded, errored: responseError },
        statusCode,
        elapsedTime: 12.75,
        getHeader: (name: string) => (name === 'content-length' ? contentLength : contentType),
    } as unknown as FastifyReply;
    return createAuditInvocation(context, persist, () => auditResponses(request, reply));
}

export { applicationId, fileId, workspaceId };
