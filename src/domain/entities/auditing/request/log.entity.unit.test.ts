import { describe, expect, test, vi } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createRequestLogProperties } from '../../../../../test/helpers/factories/request-log.helper.ts';
import { DomainError } from '../../../errors/domain.error.ts';
import { Id as ApplicationId } from '../../../value-objects/application/id.vo.ts';
import { Endpoint } from '../../../value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../value-objects/auditing/method.vo.ts';
import { Action } from '../../../value-objects/auditing/request/action.vo.ts';
import { Details } from '../../../value-objects/auditing/request/details.vo.ts';
import { Id } from '../../../value-objects/auditing/request/id.vo.ts';
import { RequestId } from '../../../value-objects/request-id.vo.ts';
import { RequestLog } from './log.entity.ts';

describe('RequestLog', () => {
    const identity = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
    const timestamp = new Date('2026-12-16T10:00:00.000Z');
    const properties = {
        requestId: RequestId.from('request-8b376e46-c2fc-4f75-a224-5e11f8cf0101'),
        method: Method.from('PATCH'),
        action: Action.from('update-file-by-id'),
        endpoint: Endpoint.from('/files/:fileId'),
        details: Details.from({
            actualEndpoint: '/files/42',
            pathParams: { fileId: '42' },
            queryParams: { notify: true },
            body: { name: 'Updated file' },
        }),
        applicationId: ApplicationId.from('a6ad246a-b689-423f-a2f4-fb0f70c67ab9'),
    };

    test('creates a log using the supplied ID generator and clock', () => {
        // ARRANGE
        const generate = vi.fn(() => identity.toUpperCase());
        const now = vi.fn(() => timestamp);

        // ACT
        const log = RequestLog.create(properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(log).toBeInstanceOf(RequestLog);

        expect(log.id).toBeInstanceOf(Id);
        expect(log).toMatchObject({
            ...properties,
            id: {
                value: identity,
            },
            timestamp,
            application: null,
        });
    });

    test.each([
        {
            state: 'with a loaded application',
            applicationId: properties.applicationId,
            application: createApplication({ id: properties.applicationId.value }),
        },
        {
            state: 'without a loaded application',
            applicationId: properties.applicationId,
            application: null,
        },
        { state: 'without an application ID', applicationId: null, application: null },
    ])('rehydrates all persisted properties $state', ({ applicationId, application }) => {
        // ARRANGE
        const persisted = createRequestLogProperties({
            timestamp: new Date('2025-01-01T00:00:00.000Z'),
            applicationId: applicationId?.value ?? null,
            application,
        });

        // ACT
        const log = RequestLog.from(persisted);

        // ASSERT
        expect(log).toBeInstanceOf(RequestLog);
        expect(log).toMatchObject(persisted);
    });

    test('creates an ownerless log for a system request', () => {
        // ARRANGE
        // ACT
        const log = RequestLog.create(
            { ...properties, applicationId: null },
            {
                idGenerator: { generate: () => identity },
                utcDateService: { now: () => timestamp },
            }
        );
        // ASSERT
        expect(log).toMatchObject({
            applicationId: null,
            requestId: properties.requestId,
        });
    });

    test('rejects an invalid generated ID before reading the clock', () => {
        // ARRANGE
        const generate = vi.fn(() => 'invalid-id');
        const now = vi.fn(() => timestamp);

        // ACT
        const act = RequestLog.create.bind(RequestLog, properties, {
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
        const act = RequestLog.create.bind(RequestLog, properties, {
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
        const act = RequestLog.create.bind(RequestLog, properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(act).toThrow(error);
    });
});
