import { describe, expect, test } from 'vitest';

import { toWorkspaceDTO } from '../../../../src/application/dtos/workspace/workspace.dto.ts';
import { createWorkspace } from '../../../helpers/factories/workspace.helper.ts';
import { createApiFile } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, toFileResponse } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/files/:fileId/workspace', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { application, workspace, file, headers } = await createApiFile(app);
        const destination = await app.diContainer.cradle.workspacesRepository.insert(
            application.id,
            createWorkspace({
                id: '22222222-2222-4222-8222-222222222222',
                applicationId: application.id.value,
                name: 'destination',
                slug: 'destination',
            })
        );

        // ACT
        const response = await app.inject({
            method: 'PATCH',
            url: `/v1/files/${file.id.value}/workspace`,
            headers,
            payload: { currentWorkspace: workspace.id.value, newWorkspace: destination.id.value },
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            ...toFileResponse(file),
            workspace: toWorkspaceDTO(destination),
            updatedAt: expect.any(String),
            contentPaths: {
                v1: {
                    full: '/v1/files/destination/documents/example-file.pdf',
                    workspace: '/v1/files/destination/example-file.pdf',
                },
            },
        });
    });
});
