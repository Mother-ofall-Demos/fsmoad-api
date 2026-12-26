import { describe, expect, test } from 'vitest';

import { createUploadSession } from '../../../../../test/helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { createGetAllApplicationUploadsFixture } from '../../../../../test/helpers/fixtures/uploads/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';
import { createPaginatedResult } from '../../../../domain/shared/pagination.ts';
import {
    UPLOAD_SESSION_STATUS,
    type UploadSessionStatus as UploadSessionStatusType,
} from '../../../../domain/types/upload-session/session-status.types.ts';
import { toUploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import type { GetAllApplicationUploadsCommand } from './get-all-application-uploads.command.ts';

describe('GetAllApplicationUploadsHandler', () => {
    const { applicationId } = createUploadSession();
    const command: GetAllApplicationUploadsCommand = {
        pagination: {},
        filters: { applicationId: applicationId.value },
    };

    test('converts every filter to value objects and returns upload session DTOs with pagination', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createGetAllApplicationUploadsFixture();
        const session = createUploadSession({ status: UPLOAD_SESSION_STATUS.UPLOADING });
        const workspace = createWorkspace({
            id: session.workspaceId.value,
            applicationId: session.applicationId.value,
        });
        const sessionWithWorkspace = createUploadSession({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc90',
            status: UPLOAD_SESSION_STATUS.UPLOADING,
            workspace,
        });
        const pagination: PaginationInput = {
            page: 2,
            limit: 2,
            order: [{ field: 'createdAt', direction: 'DESC' }],
        };
        const page = createPaginatedResult([session, sessionWithWorkspace], 5, {
            page: 2,
            limit: 2,
        });
        uploadSessionsRepository.getAll.mockResolvedValue(page);

        // ACT
        const result = await handler.execute({
            pagination,
            filters: {
                applicationId: session.applicationId.value.toUpperCase(),
                q: 'EXAMPLE',
                workspaceId: session.workspaceId.value.toUpperCase(),
                namespace: session.namespace.value,
                mimeType: session.mimeType.value,
                extension: session.extension.value,
                status: session.status.value,
            },
        });

        // ASSERT

        expect(result).toEqual({
            data: [toUploadSessionDTO(session), toUploadSessionDTO(sessionWithWorkspace)],
            pagination: page.pagination,
        });
    });

    test('lists sessions with the default status when only the application is given', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createGetAllApplicationUploadsFixture();
        const page = createPaginatedResult([], 0, { page: 1, limit: 20 });
        uploadSessionsRepository.getAll.mockResolvedValue(page);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(page);
    });

    test.each(Object.values(UPLOAD_SESSION_STATUS))(
        'forwards an explicit %s status filter',
        async (status) => {
            // ARRANGE
            const { handler, uploadSessionsRepository } = createGetAllApplicationUploadsFixture();
            const session = createUploadSession({ status });
            uploadSessionsRepository.getAll.mockImplementation(
                async (_scope, _pagination, filters) =>
                    createPaginatedResult(filters?.status?.value === status ? [session] : [], 1, {
                        page: 1,
                        limit: 20,
                    })
            );

            // ACT
            const result = await handler.execute({
                ...command,
                filters: { ...command.filters, status },
            });

            // ASSERT
            expect(result.data).toEqual([toUploadSessionDTO(session)]);
        }
    );

    test.each([
        ['applicationId', 'invalid'],
        ['workspaceId', 'invalid'],
        ['namespace', ''],
        ['mimeType', ''],
        ['extension', ''],
        ['status', 'invalid' as UploadSessionStatusType],
    ] as const)('rejects an invalid %s filter before querying', async (field, value) => {
        // ARRANGE
        const { handler } = createGetAllApplicationUploadsFixture();

        // ACT
        const actual = handler.execute({
            ...command,
            filters: { ...command.filters, [field]: value },
        });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
    });

    test('propagates repository errors', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository } = createGetAllApplicationUploadsFixture();
        const error = new Error('Database unavailable');
        uploadSessionsRepository.getAll.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
