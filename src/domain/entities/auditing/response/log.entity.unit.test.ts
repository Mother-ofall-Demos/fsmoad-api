import { describe, expect, test, vi } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createResponseLogProperties } from '../../../../../test/helpers/factories/response-log.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { DomainError } from '../../../errors/domain.error.ts';
import { Id as ApplicationId } from '../../../value-objects/application/id.vo.ts';
import { Endpoint } from '../../../value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../value-objects/auditing/method.vo.ts';
import { ContentLength } from '../../../value-objects/auditing/response/content-length.vo.ts';
import { ContentType } from '../../../value-objects/auditing/response/content-type.vo.ts';
import { Id } from '../../../value-objects/auditing/response/id.vo.ts';
import { Level } from '../../../value-objects/auditing/response/level.vo.ts';
import { Message } from '../../../value-objects/auditing/response/message.vo.ts';
import { ResponseTime } from '../../../value-objects/auditing/response/response-time.vo.ts';
import { StatusCode } from '../../../value-objects/auditing/response/status-code.vo.ts';
import { Id as FileId } from '../../../value-objects/file/id.vo.ts';
import { RequestId } from '../../../value-objects/request-id.vo.ts';
import { Id as WorkspaceId } from '../../../value-objects/workspace/id.vo.ts';
import { ResponseLog } from './log.entity.ts';

describe('ResponseLog', () => {
    const identity = '9b376e46-c2fc-4f75-a224-5e11f8cf0501';
    const timestamp = new Date('2026-12-16T10:00:00.000Z');
    const properties = {
        requestId: RequestId.from('request-8b376e46-c2fc-4f75-a224-5e11f8cf0101'),
        applicationId: ApplicationId.from('a6ad246a-b689-423f-a2f4-fb0f70c67ab9'),
        workspaceId: WorkspaceId.from('c4a5d97b-7b50-46df-9889-c8f5fc17cc88'),
        fileId: FileId.from('c4a5d97b-7b50-46df-9889-c8f5fc17cc80'),
        method: Method.from('GET'),
        endpoint: Endpoint.from('/workspaces/:workspaceId/files/:fileId'),
        level: Level.from('info'),
        statusCode: StatusCode.from(200),
        responseTime: ResponseTime.from(12.75),
        contentLength: ContentLength.from(9_007_199_254_740_993n),
        contentType: ContentType.from('application/pdf'),
        message: Message.from('File served'),
    };
    const application = createApplication({ id: properties.applicationId.value });
    const workspace = createWorkspace({
        id: properties.workspaceId.value,
        applicationId: properties.applicationId.value,
    });
    const file = createFile({
        id: properties.fileId.value,
        applicationId: properties.applicationId.value,
        workspaceId: properties.workspaceId.value,
        workspace,
    });
    const ownershipCases = [false, true].flatMap((hasApplication) =>
        [false, true].flatMap((hasWorkspace) =>
            [false, true].map((hasFile) => ({ hasApplication, hasWorkspace, hasFile }))
        )
    );

    test('creates a log using the supplied ID generator and clock, with no loaded relations', () => {
        // ARRANGE
        const generate = vi.fn(() => identity.toUpperCase());
        const now = vi.fn(() => timestamp);

        // ACT
        const log = ResponseLog.create(properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(log).toBeInstanceOf(ResponseLog);

        expect(log.id).toBeInstanceOf(Id);
        expect(log).toMatchObject({
            ...properties,
            id: {
                value: identity,
            },
            timestamp,
            application: null,
            workspace: null,
            file: null,
        });
    });

    test.each(ownershipCases)(
        'creates a log with independently nullable IDs (application=$hasApplication, workspace=$hasWorkspace, file=$hasFile)',
        ({ hasApplication, hasWorkspace, hasFile }) => {
            // ARRANGE
            const input = {
                ...properties,
                applicationId: hasApplication ? properties.applicationId : null,
                workspaceId: hasWorkspace ? properties.workspaceId : null,
                fileId: hasFile ? properties.fileId : null,
            };
            // ACT
            const log = ResponseLog.create(input, {
                idGenerator: { generate: () => identity },
                utcDateService: { now: () => timestamp },
            });

            // ASSERT
            expect(log).toMatchObject({
                applicationId: input.applicationId,
                workspaceId: input.workspaceId,
                fileId: input.fileId,
                application: null,
                workspace: null,
                file: null,
            });
        }
    );

    test('preserves zero response time and content length for an empty response', () => {
        // ARRANGE
        const input = {
            ...properties,
            statusCode: StatusCode.from(204),
            responseTime: ResponseTime.from(0),
            contentLength: ContentLength.from(0n),
            message: Message.from('No Content'),
        };
        // ACT
        const log = ResponseLog.create(input, {
            idGenerator: { generate: () => identity },
            utcDateService: { now: () => timestamp },
        });

        // ASSERT
        expect(log).toMatchObject(input);
    });

    test.each(ownershipCases)(
        'rehydrates all persisted fields and nullable relations (application=$hasApplication, workspace=$hasWorkspace, file=$hasFile)',
        ({ hasApplication, hasWorkspace, hasFile }) => {
            // ARRANGE
            const persisted = createResponseLogProperties({
                applicationId: hasApplication ? properties.applicationId.value : null,
                workspaceId: hasWorkspace ? properties.workspaceId.value : null,
                fileId: hasFile ? properties.fileId.value : null,
                application: hasApplication ? application : null,
                workspace: hasWorkspace ? workspace : null,
                file: hasFile ? file : null,
                timestamp: new Date('2025-01-01T00:00:00.000Z'),
            });

            // ACT
            const log = ResponseLog.from(persisted);

            // ASSERT
            expect(log).toBeInstanceOf(ResponseLog);
            expect(log).toMatchObject(persisted);
        }
    );

    test('preserves foreign keys when none of the related entities are loaded', () => {
        // ARRANGE
        // ACT
        const log = ResponseLog.from(createResponseLogProperties());

        // ASSERT
        expect(log).toMatchObject({
            applicationId: properties.applicationId,
            workspaceId: properties.workspaceId,
            fileId: properties.fileId,
            application: null,
            workspace: null,
            file: null,
        });
    });

    test('rejects an invalid generated ID before reading the clock', () => {
        // ARRANGE
        const generate = vi.fn(() => 'invalid-id');
        const now = vi.fn(() => timestamp);

        // ACT
        const act = ResponseLog.create.bind(ResponseLog, properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(act).toThrow(DomainError);
    });

    test('propagates ID generation failures without reading the clock', () => {
        // ARRANGE
        const error = new Error('ID generation failed');
        const generate = vi.fn(() => {
            throw error;
        });
        const now = vi.fn(() => timestamp);

        // ACT
        const act = ResponseLog.create.bind(ResponseLog, properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(act).toThrow(error);
    });

    test('propagates clock failures without retrying ID generation', () => {
        // ARRANGE
        const error = new Error('Clock unavailable');
        const generate = vi.fn(() => identity);
        const now = vi.fn(() => {
            throw error;
        });

        // ACT
        const act = ResponseLog.create.bind(ResponseLog, properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(act).toThrow(error);
    });
});
