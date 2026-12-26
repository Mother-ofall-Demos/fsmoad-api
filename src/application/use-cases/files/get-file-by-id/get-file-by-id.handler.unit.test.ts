import { describe, expect, test } from 'vitest';

import { createGetFileByIdFixture } from '../../../../../test/helpers/fixtures/files/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';

describe('GetFileByIdHandler', () => {
    test('returns a DTO for the normalized application and file IDs', async () => {
        // ARRANGE
        const { file, filesRepository, handler, command } = createGetFileByIdFixture();
        filesRepository.findByIdForApplication.mockResolvedValue(file);

        // ACT
        const actual = await handler.execute({
            applicationId: command.applicationId.toUpperCase(),
            fileId: command.fileId.toUpperCase(),
        });

        // ASSERT
        expect(actual).toEqual(success(toFileDTO(file)));
    });

    test('returns file not found when the scoped lookup has no result', async () => {
        // ARRANGE
        const { filesRepository, handler, command } = createGetFileByIdFixture();
        filesRepository.findByIdForApplication.mockResolvedValue(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
    });

    test.each(['applicationId', 'fileId'] as const)('rejects an invalid %s', async (field) => {
        // ARRANGE
        const { handler, command } = createGetFileByIdFixture();
        // ACT
        const actual = handler.execute({ ...command, [field]: 'invalid' });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
    });
});
