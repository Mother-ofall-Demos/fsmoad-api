import { describe, expect, test } from 'vitest';

import { toUploadSessionFileChunkDTO } from '../../../../src/application/dtos/upload-session/file-chunk.dto.ts';
import { createApiUploadPart } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/uploads/:uploadId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const content = Buffer.from([0x00, 0x80, 0xff]);
        const { session, part, headers } = await createApiUploadPart(app);

        // ACT
        const response = await app.inject({
            method: 'PATCH',
            url: `/v1/uploads/${session.id.value}`,
            headers: {
                ...headers,
                'content-type': 'application/octet-stream',
                'upload-offset': '0',
            },
            payload: content,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            ...toUploadSessionFileChunkDTO(part),
            status: 'completed',
            totalCommittedOffset: String(content.length),
            completedAt: expect.any(String),
        });
    });
});
