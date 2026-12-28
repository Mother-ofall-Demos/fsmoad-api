import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createGetFileByIdContentHeadersFixture } from '../../../../../test/helpers/fixtures/files/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { FILE_CONTENT_DISPOSITION } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';

describe('GetFileByIdContentHeadersHandler', () => {
    test.each([
        [FILE_CONTENT_DISPOSITION.ATTACHMENT, "attachment; filename*=UTF-8''report-final.pdf"],
        [FILE_CONTENT_DISPOSITION.INLINE, "attachment; filename*=UTF-8''report-final.pdf"],
    ])(
        'handles %s requests for the scoped file without a file buffer',
        async (disposition, contentDisposition) => {
            // ARRANGE
            const { handler, command } = createGetFileByIdContentHeadersFixture();

            // ACT
            const actual = await handler.execute({
                ...command,
                applicationId: command.applicationId.toUpperCase(),
                fileId: command.fileId.toUpperCase(),
                disposition,
            });

            // ASSERT
            expect(actual).toEqual(
                success({
                    content: {
                        contentType: 'application/pdf',
                        contentLength: 9_007_199_254_740_993n,
                        contentDisposition,
                        xContentTypeOptions: 'nosniff',
                        cacheControl: 'private, no-store',
                    },
                    fsmoad: {
                        fileMimeType: 'application/pdf',
                        fileExtension: 'pdf',
                        fileName: 'report-final',
                        fullFileName: 'report-final.pdf',
                    },
                })
            );
        }
    );

    test.each([
        ['missing', null],
        ['pending', createFile({ status: FILE_STATUS.PENDING })],
        ['processing', createFile({ status: FILE_STATUS.PROCESSING })],
        ['failed', createFile({ status: FILE_STATUS.FAILED })],
        ['deleted', createFile({ status: FILE_STATUS.DELETED })],
    ])('returns file not found for a %s file', async (_label, file) => {
        // ARRANGE
        const { filesRepository, handler, command } = createGetFileByIdContentHeadersFixture();
        filesRepository.findByIdForApplication.mockResolvedValueOnce(file);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
    });

    test.each(['applicationId', 'fileId'] as const)(
        'rejects an invalid %s before querying metadata',
        async (field) => {
            // ARRANGE
            const { handler, command } = createGetFileByIdContentHeadersFixture();

            // ACT
            const actual = handler.execute({ ...command, [field]: 'invalid' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );
});
