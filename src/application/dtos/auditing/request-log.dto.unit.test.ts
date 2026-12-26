import { describe, expect, test } from 'vitest';

import { createRequestLog } from '../../../../test/helpers/factories/request-log.helper.ts';
import { toApplicationDTO } from '../application/application.dto.ts';
import { toRequestLogDTO } from './request-log.dto.ts';

describe('toRequestLogDTO', () => {
    test('projects audit fields, nested request details, and the loaded application into JSON', () => {
        // ARRANGE
        const log = createRequestLog();
        const dto = toRequestLogDTO(log);
        const serialized = JSON.stringify(dto);

        // ACT
        const actual = JSON.parse(serialized);

        // ASSERT
        expect(actual).toEqual({
            id: log.id.value,
            requestId: log.requestId.value,
            method: 'PATCH',
            action: 'update-file-by-id',
            endpoint: '/files/:fileId',
            details: {
                actualEndpoint: '/files/42',
                pathParams: { fileId: '42' },
                queryParams: { notify: true, tags: ['example', null] },
                body: { name: 'Updated file' },
            },
            timestamp: '2026-12-16T10:00:00.000Z',
            application: log.application === null ? null : toApplicationDTO(log.application),
        });
        expect(dto).not.toHaveProperty('applicationId');
        expect(dto.details).not.toBe(log.details);
        expect(dto.details.pathParams).not.toBe(log.details.pathParams);
        expect(dto.details.queryParams).not.toBe(log.details.queryParams);
        expect(dto.details.body).not.toBe(log.details.body);
    });

    test.each([false, true])(
        'serializes an unloaded or removed application as null (%s)',
        (removed) => {
            // ARRANGE
            const log = createRequestLog({
                application: null,
                ...(removed ? { applicationId: null } : {}),
            });
            // ACT
            const dto = toRequestLogDTO(log);

            // ASSERT
            expect(dto.application).toBeNull();
            expect(dto).not.toHaveProperty('applicationId');
            expect(dto).toMatchObject({
                requestId: log.requestId.value,
                details: {
                    actualEndpoint: '/files/42',
                },
            });
        }
    );
});
