import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../test/helpers/factories/application.helper.ts';
import { createFile } from '../../../../test/helpers/factories/file.helper.ts';
import { createResponseLog } from '../../../../test/helpers/factories/response-log.helper.ts';
import { createWorkspace } from '../../../../test/helpers/factories/workspace.helper.ts';
import { toResponseLogDTO } from './response-log.dto.ts';

describe('toResponseLogDTO', () => {
    test('serializes response measurements, exact bigint lengths, and loaded relations', () => {
        // ARRANGE
        const application = createApplication({ id: 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9' });
        const workspace = createWorkspace({ applicationId: application.id.value });
        const file = createFile({
            applicationId: application.id.value,
            workspaceId: workspace.id.value,
            workspace,
        });
        const log = createResponseLog({
            application,
            workspace,
            file,
            contentLength: (2n ** 128n).toString(),
        });
        const dto = toResponseLogDTO(log);
        const serialized = JSON.stringify(dto);
        // ACT
        const actual = JSON.parse(serialized);

        // ASSERT
        expect(actual).toMatchObject({
            id: log.id.value,
            requestId: log.requestId.value,
            method: 'GET',
            endpoint: '/files/:fileId',
            level: 'info',
            statusCode: 200,
            responseTime: 12.75,
            contentLength: (2n ** 128n).toString(),
            contentType: 'application/pdf',
            message: 'File served',
            timestamp: '2026-12-16T10:00:00.000Z',
            application: { id: application.id.value, quotaBytes: '17179869184' },
            workspace: { id: workspace.id.value },
            file: { id: file.id.value, workspace: { id: workspace.id.value } },
        });
        for (const field of ['applicationId', 'workspaceId', 'fileId'])
            expect(dto).not.toHaveProperty(field);
    });

    test.each([false, true])('represents unloaded or absent relations as null (%s)', (removed) => {
        // ARRANGE
        const log = createResponseLog({
            ...(removed ? { applicationId: null, workspaceId: null, fileId: null } : {}),
            responseTime: 0,
            contentLength: '0',
            statusCode: 204,
        });
        // ACT
        const actual = toResponseLogDTO(log);

        // ASSERT
        expect(actual).toMatchObject({
            application: null,
            workspace: null,
            file: null,
            responseTime: 0,
            contentLength: '0',
            statusCode: 204,
        });
    });
});
