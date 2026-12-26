import { describe, expect, test } from 'vitest';

import { createApiWorkspace } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/workspaces/name/exists', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { workspace, headers } = await createApiWorkspace(app);

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: '/v1/workspaces/name/exists',
            headers,
            query: { name: workspace.name.value },
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, { exists: true });
    });
});
