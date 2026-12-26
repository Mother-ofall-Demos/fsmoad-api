import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createGetAllApplicationFilesFixture } from '../../../../../test/helpers/fixtures/files/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';
import { createPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';

describe('GetAllApplicationFilesHandler', () => {
    test('converts filters to value objects and returns file DTOs with pagination', async () => {
        // ARRANGE
        const { filesRepository, handler } = createGetAllApplicationFilesFixture();
        const file = createFile({ status: FILE_STATUS.DELETED });
        const pagination: PaginationInput = {
            page: 2,
            limit: 1,
            order: [{ field: 'createdAt', direction: 'DESC' }],
        };
        const page = createPaginatedResult([file], 3, { page: 2, limit: 1 });
        filesRepository.getAll.mockResolvedValue(page);

        // ACT
        const result = await handler.execute({
            pagination,
            filters: {
                applicationId: file.applicationId.value.toUpperCase(),
                q: 'FILE',
                workspaceId: file.workspaceId.value,
                namespace: file.namespace.value,
                mimeType: file.mimeType.value,
                extension: file.extension.value,
                status: file.status.value,
            },
        });

        // ASSERT

        expect(result).toEqual({ data: [toFileDTO(file)], pagination: page.pagination });
    });

    test('lists ready files by application when status is omitted', async () => {
        // ARRANGE
        const { filesRepository, handler } = createGetAllApplicationFilesFixture();
        const { applicationId } = createFile();
        const page = createPaginatedResult([], 0, { page: 1, limit: 20 });
        filesRepository.getAll.mockResolvedValue(page);

        // ACT
        const actual = await handler.execute({
            pagination: {},
            filters: { applicationId: applicationId.value },
        });

        // ASSERT
        expect(actual).toEqual(page);
    });

    test('rejects an invalid workspace filter before querying', async () => {
        // ARRANGE
        const { handler } = createGetAllApplicationFilesFixture();
        const { applicationId } = createFile();

        // ACT
        const actual = handler.execute({
            pagination: {},
            filters: { applicationId: applicationId.value, workspaceId: '' },
        });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
    });
});
