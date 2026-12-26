import { describe, expect, test } from 'vitest';

import { toUploadSessionDTO } from '../../../../src/application/dtos/upload-session/upload-session.dto.ts';
import { createApiUploadPart } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/uploads/:uploadId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { session, headers } = await createApiUploadPart(app);

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: `/v1/uploads/${session.id.value}`,
            headers,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, toUploadSessionDTO(session));
    });
});
