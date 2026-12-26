import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createResponseLog } from '../../../../../test/helpers/factories/response-log.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { createGetResponseLogByIdFixture } from '../../../../../test/helpers/fixtures/auditing/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toResponseLogDTO } from '../../../dtos/auditing/response-log.dto.ts';
import { LOG_RECORD_NOT_FOUND } from '../../../responses/auditing.responses.ts';

describe('GetResponseLogByIdHandler', () => {
    test('normalizes the log ID and returns its DTO with loaded relations and exact content length', async () => {
        // ARRANGE
        const { findByIdForAdmin, handler } = createGetResponseLogByIdFixture();
        const workspace = createWorkspace();
        const application = createApplication({ id: workspace.applicationId.value });
        const file = createFile({ workspace });
        const log = createResponseLog({ application, workspace, file });
        findByIdForAdmin.mockResolvedValue(log);

        // ACT
        const actual = await handler.execute({ logId: log.id.value.toUpperCase() });

        // ASSERT
        expect(actual).toEqual(success(toResponseLogDTO(log)));
    });

    test('returns logs without an application, workspace or file', async () => {
        // ARRANGE
        const { findByIdForAdmin, handler } = createGetResponseLogByIdFixture();
        const log = createResponseLog({ applicationId: null, workspaceId: null, fileId: null });
        findByIdForAdmin.mockResolvedValue(log);

        // ACT
        const actual = await handler.execute({ logId: log.id.value });

        // ASSERT
        expect(actual).toEqual(success(toResponseLogDTO(log)));
    });

    test('returns the log-record-not-found failure when the ID has no result', async () => {
        // ARRANGE
        const { findByIdForAdmin, handler } = createGetResponseLogByIdFixture();
        const log = createResponseLog();
        findByIdForAdmin.mockResolvedValue(null);

        // ACT
        const actual = await handler.execute({ logId: log.id.value });

        // ASSERT
        expect(actual).toEqual(failure(LOG_RECORD_NOT_FOUND));
    });

    test('rejects an invalid log ID before querying the repository', async () => {
        // ARRANGE
        const { handler } = createGetResponseLogByIdFixture();

        // ACT
        const actual = handler.execute({ logId: 'invalid' });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
    });

    test('propagates persistence errors', async () => {
        // ARRANGE
        const { findByIdForAdmin, handler } = createGetResponseLogByIdFixture();
        const log = createResponseLog();
        const error = new Error('database unavailable');
        findByIdForAdmin.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ logId: log.id.value });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
