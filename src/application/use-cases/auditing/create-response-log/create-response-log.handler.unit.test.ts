import { describe, expect, test } from 'vitest';

import { createResponseLog } from '../../../../../test/helpers/factories/response-log.helper.ts';
import { createResponseLogHandlerFixture } from '../../../../../test/helpers/fixtures/auditing/handlers.helper.ts';
import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';

describe('CreateResponseLogHandler', () => {
    test('inserts a validated response log scoped to its application', async () => {
        // ARRANGE
        const { handler, command, insert } = createResponseLogHandlerFixture();
        await handler.execute(command);
        // ACT
        const expected = createResponseLog();
        // ASSERT
        expect(insert).toHaveBeenCalledExactlyOnceWith(expected.applicationId, expected);
    });

    test('inserts a system response without an application', async () => {
        // ARRANGE
        const { handler, command, insert, insertForAdmin } = createResponseLogHandlerFixture();
        const ownership = { applicationId: null, workspaceId: null, fileId: null };
        // ACT
        await handler.execute({ ...command, ...ownership });
        // ASSERT
        expect(insert).not.toHaveBeenCalled();
        expect(insertForAdmin).toHaveBeenCalledExactlyOnceWith(createResponseLog(ownership));
    });

    test('retains the response log when a referenced resource disappears before insertion', async () => {
        // ARRANGE
        const { handler, command, insert } = createResponseLogHandlerFixture();
        insert.mockRejectedValueOnce(new EntityNotFoundError('File', command.fileId!));
        await handler.execute(command);

        // ACT
        const expected = createResponseLog({ workspaceId: null, fileId: null });
        // ASSERT
        expect(insert).toHaveBeenCalledTimes(2);
        expect(insert).toHaveBeenLastCalledWith(expected.applicationId, expected);
    });

    test('retains the response log when the owning application is removed before insertion', async () => {
        // ARRANGE
        const { handler, command, insert, insertForAdmin } = createResponseLogHandlerFixture();
        insert.mockRejectedValueOnce(
            new EntityNotFoundError('Application', command.applicationId!)
        );
        // ACT
        await handler.execute(command);
        // ASSERT
        expect(insertForAdmin).toHaveBeenCalledExactlyOnceWith(
            createResponseLog({ applicationId: null, workspaceId: null, fileId: null })
        );
    });

    test('propagates other persistence failures to the audit hook', async () => {
        // ARRANGE
        const { handler, command, insert } = createResponseLogHandlerFixture();
        const error = new Error('Database unavailable');
        insert.mockRejectedValueOnce(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(insert).toHaveBeenCalledOnce();
    });
});
