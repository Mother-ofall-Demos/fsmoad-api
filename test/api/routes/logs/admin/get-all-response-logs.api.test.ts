import { describe, expect, test } from 'vitest';

import { toResponseLogDTO } from '../../../../../src/application/dtos/auditing/response-log.dto.ts';
import { createResponseLog } from '../../../../helpers/factories/response-log.helper.ts';
import { expectApiBody } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/logs/responses', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const log = await app.diContainer.cradle.responseLogsRepository.insertForAdmin(
            createResponseLog({ applicationId: null, workspaceId: null, fileId: null })
        );

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: '/v1/admin/logs/responses',
            headers: TEST_ADMIN_HEADERS,
            query: { endpoint: log.endpoint.value },
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            data: [toResponseLogDTO(log)],
            pagination: {
                limit: 20,
                hasNext: false,
                hasPrevious: false,
                next: null,
                previous: null,
            },
        });
    });
});
