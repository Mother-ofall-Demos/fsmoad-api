import { describe, expect, test } from 'vitest';

import { toUploadSessionDTO } from '../../../../src/application/dtos/upload-session/upload-session.dto.ts';
import { createApiUpload } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, paginatedResponse } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/uploads', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { session, headers } = await createApiUpload(app);

        // ACT
        const response = await app.inject({ method: 'GET', url: '/v1/uploads', headers });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, paginatedResponse([toUploadSessionDTO(session)]));
    });
});
