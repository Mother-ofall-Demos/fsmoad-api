import { describe, expect, test } from 'vitest';

import { toRequestLogDTO } from '../../../../../src/application/dtos/auditing/request-log.dto.ts';
import { createRequestLog } from '../../../../helpers/factories/request-log.helper.ts';
import { expectApiBody } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/logs/requests/:requestLogId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const log = await app.diContainer.cradle.requestLogsRepository.insertForSystem(
            createRequestLog({ applicationId: null })
        );

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: `/v1/admin/logs/requests/${log.id.value}`,
            headers: TEST_ADMIN_HEADERS,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, toRequestLogDTO(log));
    });
});
