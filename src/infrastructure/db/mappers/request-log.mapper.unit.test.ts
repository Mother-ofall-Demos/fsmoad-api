import { describe, expect, test } from 'vitest';

import { createApplicationRecord } from '../../../../test/helpers/factories/application.helper.ts';
import {
    createRequestLog,
    createRequestLogRecord,
} from '../../../../test/helpers/factories/request-log.helper.ts';
import { toApplicationDTO } from '../../../application/dtos/application/application.dto.ts';
import { toRequestLogDTO } from '../../../application/dtos/auditing/request-log.dto.ts';
import { Details } from '../../../domain/value-objects/auditing/request/details.vo.ts';
import { createApplicationMapper } from './application.mapper.ts';
import { createRequestLogMapper } from './request-log.mapper.ts';

describe('request log mapper', () => {
    const mapper = createRequestLogMapper(
        toRequestLogDTO,
        createApplicationMapper(toApplicationDTO)
    );

    test('round-trips persisted fields and the loaded application without persisting the relation', () => {
        // ARRANGE
        const record = createRequestLogRecord();
        const loaded = {
            ...record,
            application: createApplicationRecord({ id: record.applicationId! }),
        };
        // ACT
        const log = mapper.toDomain(loaded);

        // ASSERT
        expect(log).toEqual(createRequestLog());
        expect(log.application?.id.value).toBe(record.applicationId);
        expect(log.application?.createdAt).not.toBe(loaded.application.createdAt);
        expect(mapper.toPersistence(log)).toEqual(record);
        expect(mapper.toPersistence(log)).not.toHaveProperty('application');
        expect(mapper.toDTO(log)).toEqual(toRequestLogDTO(log));
    });

    test.each([undefined, null])(
        'preserves ownership when the application is not loaded (%s)',
        (application) => {
            // ARRANGE
            const record = createRequestLogRecord();
            const unloaded = { ...record, application };
            // ACT
            const log = mapper.toDomain(unloaded);

            // ASSERT
            expect(log).toMatchObject({
                applicationId: {
                    value: record.applicationId,
                },
                application: null,
            });

            expect(mapper.toPersistence(log)).toEqual(record);
            expect(mapper.toDTO(log).application).toBeNull();
        }
    );

    test('round-trips retained audit records with no application ID or relation', () => {
        // ARRANGE
        const record = createRequestLogRecord({ applicationId: null });
        // ACT
        const log = mapper.toDomain(record);

        // ASSERT
        expect(log).toMatchObject({
            applicationId: null,
            application: null,
        });

        expect(mapper.toPersistence(log)).toEqual(record);
        expect(mapper.toDTO(log).application).toBeNull();
    });

    test('isolates mutable dates and nested JSON in both persistence directions', () => {
        // ARRANGE
        const pathParameters = { fileId: '42', nested: { values: ['original'] } };
        const record = createRequestLogRecord();
        record.details.pathParams = pathParameters;
        const log = mapper.toDomain(record);
        // ACT
        const persisted = mapper.toPersistence(log);

        // ASSERT
        expect(log.timestamp).not.toBe(record.timestamp);
        expect(persisted.timestamp).not.toBe(log.timestamp);
        expect(log.details.pathParams).not.toBe(pathParameters);
        expect(persisted.details.pathParams).not.toBe(log.details.pathParams);

        record.timestamp.setUTCFullYear(2000);
        persisted.timestamp.setUTCFullYear(2001);
        pathParameters.nested.values.push('changed');
        const persistedPath = persisted.details.pathParams as typeof pathParameters;
        persistedPath.nested.values.push('persisted change');

        expect(log.timestamp.getUTCFullYear()).toBe(2026);
        expect(log.details.pathParams).toEqual({ fileId: '42', nested: { values: ['original'] } });
    });

    test.each([
        { id: 'invalid' },
        { requestId: 'invalid' },
        { method: 'get' },
        { action: '' },
        { endpoint: 'files' },
        { details: {} },
        { applicationId: 'invalid' },
        { timestamp: '2026-12-16' },
        { application: {} },
        { application: createApplicationRecord({ id: '8b376e46-c2fc-4f75-a224-5e11f8cf0102' }) },
        { applicationId: null, application: createApplicationRecord() },
    ])('rejects invalid records or mismatched loaded applications: %j', (invalid) => {
        // ARRANGE
        // ACT
        const act = mapper.toDomain.bind(mapper, {
            ...createRequestLogRecord(),
            ...invalid,
        } as Parameters<typeof mapper.toDomain>[0]);

        // ASSERT
        expect(act).toThrow();
    });

    test('validates details on persistence even though Details.from trusts its input', () => {
        // ARRANGE
        const original = createRequestLogRecord();
        // ACT
        const log = createRequestLog({ details: { ...original.details, actualEndpoint: 'files' } });

        // ASSERT
        expect(log.details).toBeInstanceOf(Details);
        expect(() => mapper.toPersistence(log)).toThrow();
    });
});
