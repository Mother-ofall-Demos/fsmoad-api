import { describe, expect, test } from 'vitest';

import { toWorkspaceDTO } from '../../../../src/application/dtos/workspace/workspace.dto.ts';
import { createApiWorkspace } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/workspaces/:workspaceId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { workspace, headers } = await createApiWorkspace(app);
        const payload = {
            title: 'Updated',
            description: 'Updated description',
            name: 'updated',
            slug: 'updated-slug',
        };

        // ACT
        const response = await app.inject({
            method: 'PUT',
            url: `/v1/workspaces/${workspace.id.value}`,
            headers,
            payload,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            ...toWorkspaceDTO(workspace),
            ...payload,
            updatedAt: expect.any(String),
        });
    });
});
