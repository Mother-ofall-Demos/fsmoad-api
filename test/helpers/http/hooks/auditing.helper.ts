import { asFunction, createContainer } from 'awilix';
import { vi } from 'vitest';

import type { RequestLog } from '../../../../src/domain/entities/auditing/request/log.entity.ts';
import { createMockIdGenerator } from '../../services/id-generator.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';

export function createAuditHandlerDependencies() {
    return {
        idGenerator: createMockIdGenerator('8b376e46-c2fc-4f75-a224-5e11f8cf0901'),
        utcDateService: createMockUtcDateService(() => new Date('2026-12-18T00:00:00Z')),
    };
}

export function createAuditScope<THandler>(
    name: string,
    build: (dependencies: ReturnType<typeof createAuditHandlerDependencies>) => THandler
) {
    const handler = build(createAuditHandlerDependencies());
    const dispose = vi.fn<() => Promise<void>>().mockResolvedValue();
    const diContainer = createContainer();
    diContainer.register({
        [name]: asFunction(() => handler)
            .scoped()
            .disposer(dispose),
    });
    const warn = vi.fn();
    return {
        dispose,
        warn,
        server: {
            diContainer,
            environment: { SWAGGER_ROUTE_PREFIX: '/documentation' },
            auditStats: { dropped: 0, failed: 0 },
            trackAuditWrite: (write: () => Promise<void>) => write(),
        },
        log: { warn },
    };
}

export function configureAuditRepository<TApplicationId, TLog>(
    applicationInsert: {
        mockImplementation(
            operation: (applicationId: TApplicationId, log: TLog) => Promise<TLog>
        ): unknown;
    },
    ownerlessInsert: {
        mockImplementation(operation: (log: TLog) => Promise<TLog>): unknown;
    },
    insert: (log: TLog) => Promise<TLog>
) {
    applicationInsert.mockImplementation(async (_applicationId, log) => insert(log));
    ownerlessInsert.mockImplementation(insert);
}

export function createAuditInvocation<TPersist>(
    context: Pick<ReturnType<typeof createAuditScope>, 'dispose' | 'warn'>,
    persist: TPersist,
    invoke: () => Promise<void>
) {
    return { persist, dispose: context.dispose, warn: context.warn, invoke };
}

export function createAuditCapture<TLog, TCommand>(toCommand: (log: TLog) => TCommand) {
    const persist = vi.fn<(command: TCommand) => Promise<void>>().mockResolvedValue();
    const insert = async (log: TLog) => {
        await persist(toCommand(log));
        return log;
    };
    return { persist, insert };
}

export function createAuditCommandProperties(
    log: Pick<RequestLog, 'requestId' | 'applicationId' | 'method' | 'endpoint'>
) {
    return {
        requestId: log.requestId.value,
        applicationId: log.applicationId?.value ?? null,
        method: log.method.value,
        endpoint: log.endpoint.value,
    };
}
