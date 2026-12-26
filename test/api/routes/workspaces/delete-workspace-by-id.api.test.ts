import { describe, expect, test } from 'vitest';

import { createApiWorkspace } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/workspaces/:workspaceId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { workspace, headers } = await createApiWorkspace(app);

        // ACT
        const response = await app.inject({
            method: 'DELETE',
            url: `/v1/workspaces/${workspace.id.value}`,
            headers,
            payload: { force: true },
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(204);
        expectApiBody(response, '');
    });
});
