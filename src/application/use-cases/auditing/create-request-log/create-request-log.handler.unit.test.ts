import { describe, expect, test } from 'vitest';

import { createRequestLogHandlerFixture } from '../../../../../test/helpers/fixtures/auditing/handlers.helper.ts';
import { RequestLogRecordSchema } from '../../../../domain/schemas/auditing/request.schema.ts';
import type { CreateRequestLogCommand } from './create-request-log.command.ts';

const command: CreateRequestLogCommand = {
    requestId: 'request-9b376e46-c2fc-4f75-a224-5e11f8cf0401',
    applicationId: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
    method: 'POST',
    action: 'Create a workspace',
    endpoint: '/v1/workspaces',
    details: {
        actualEndpoint: '/v1/workspaces',
        pathParams: null,
        queryParams: null,
        body: { title: 'Documents' },
    },
};

describe('CreateRequestLogHandler', () => {
    test('persists a validated audit entity with generated identity, UTC time and verified owner', async () => {
        // ARRANGE
        const { handler, insert, timestamp } = createRequestLogHandlerFixture();
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).resolves.toBeUndefined();

        expect(insert).toHaveBeenCalledOnce();
        const [owner, log] = insert.mock.calls[0]!;
        expect(owner.value).toBe(command.applicationId);
        expect(
            RequestLogRecordSchema.parse({
                id: log.id.value,
                requestId: log.requestId.value,
                method: log.method.value,
                action: log.action.value,
                endpoint: log.endpoint.value,
                details: {
                    actualEndpoint: log.details.actualEndpoint,
                    pathParams: log.details.pathParams,
                    queryParams: log.details.queryParams,
                    body: log.details.body,
                },
                applicationId: log.applicationId?.value,
                timestamp: log.timestamp,
            })
        ).toEqual({ ...command, id: '9b376e46-c2fc-4f75-a224-5e11f8cf0301', timestamp });
    });

    test('propagates persistence failures to the hook', async () => {
        // ARRANGE
        const { handler, insert } = createRequestLogHandlerFixture();
        const error = new Error('Database unavailable');
        insert.mockRejectedValueOnce(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });

    test('uses the system insert for public and administrator requests', async () => {
        // ARRANGE
        const { handler, insert, insertForSystem } = createRequestLogHandlerFixture();
        // ACT
        await handler.execute({ ...command, applicationId: null });
        // ASSERT
        expect(insert).not.toHaveBeenCalled();
        expect(insertForSystem).toHaveBeenCalledOnce();
        expect(insertForSystem.mock.calls[0]![0].applicationId).toBeNull();
    });
});
