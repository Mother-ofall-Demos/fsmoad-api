import { describe, expect, test } from 'vitest';

import { createRequestLog } from '../../../../../test/helpers/factories/request-log.helper.ts';
import { createGetRequestLogByIdFixture } from '../../../../../test/helpers/fixtures/auditing/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toRequestLogDTO } from '../../../dtos/auditing/request-log.dto.ts';
import { LOG_RECORD_NOT_FOUND } from '../../../responses/auditing.responses.ts';

describe('GetRequestLogByIdHandler', () => {
    test('normalizes the log ID and returns its DTO with the loaded application', async () => {
        // ARRANGE
        const { findByIdForAdmin, handler } = createGetRequestLogByIdFixture();
        const log = createRequestLog();
        findByIdForAdmin.mockResolvedValue(log);

        // ACT
        const actual = await handler.execute({ logId: log.id.value.toUpperCase() });

        // ASSERT
        expect(actual).toEqual(success(toRequestLogDTO(log)));
    });

    test('returns logs without an owning application', async () => {
        // ARRANGE
        const { findByIdForAdmin, handler } = createGetRequestLogByIdFixture();
        const log = createRequestLog({ applicationId: null });
        findByIdForAdmin.mockResolvedValue(log);

        // ACT
        const actual = await handler.execute({ logId: log.id.value });

        // ASSERT
        expect(actual).toEqual(success({ ...toRequestLogDTO(log), application: null }));
    });

    test('returns the log-record-not-found failure when the ID has no result', async () => {
        // ARRANGE
        const { findByIdForAdmin, handler } = createGetRequestLogByIdFixture();
        const log = createRequestLog();
        findByIdForAdmin.mockResolvedValue(null);

        // ACT
        const actual = await handler.execute({ logId: log.id.value });

        // ASSERT
        expect(actual).toEqual(failure(LOG_RECORD_NOT_FOUND));
    });

    test('rejects an invalid log ID before querying the repository', async () => {
        // ARRANGE
        const { handler } = createGetRequestLogByIdFixture();

        // ACT
        const actual = handler.execute({ logId: 'invalid' });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
    });

    test('propagates persistence errors', async () => {
        // ARRANGE
        const { findByIdForAdmin, handler } = createGetRequestLogByIdFixture();
        const log = createRequestLog();
        const error = new Error('database unavailable');
        findByIdForAdmin.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ logId: log.id.value });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
