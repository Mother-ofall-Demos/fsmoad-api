import { describe, expect, test } from 'vitest';

import { FILE_CONTENT_DISPOSITION } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';
import { toFileContentHeadersDTO } from './file-content-headers.dto.ts';

describe('toFileContentHeadersDTO', () => {
    test('formats binary range headers without a filename extension', () => {
        // ARRANGE
        // ACT
        const actual = toFileContentHeadersDTO({
            mimeType: 'application/octet-stream',
            sizeBytes: 1n,
            fileName: 'report',
            fileExtension: undefined,
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
        });

        // ASSERT
        expect(actual).toEqual({
            content: {
                contentType: 'application/octet-stream',
                contentLength: 1n,
                contentDisposition: "attachment; filename*=UTF-8''report",
                xContentTypeOptions: 'nosniff',
                cacheControl: 'private, no-store',
            },
            fsmoad: {
                fileMimeType: 'application/octet-stream',
                fileExtension: undefined,
                fileName: 'report',
                fullFileName: 'report',
            },
        });
    });

    test.each([
        [
            FILE_CONTENT_DISPOSITION.ATTACHMENT,
            "attachment; filename*=UTF-8''r%C3%A9sum%C3%A9%20%28final%29.pdf",
        ],
        [
            FILE_CONTENT_DISPOSITION.INLINE,
            "inline; filename*=UTF-8''r%C3%A9sum%C3%A9%20%28final%29.pdf",
        ],
    ])(
        'formats %s headers with an encoded filename and an exact bigint length',
        (disposition, contentDisposition) => {
            // ARRANGE
            // ACT
            const actual = toFileContentHeadersDTO({
                mimeType: 'application/pdf',
                sizeBytes: 9_007_199_254_740_993n,
                fileName: 'résumé (final)',
                fileExtension: 'pdf',
                disposition,
            });

            // ASSERT
            expect(actual).toEqual({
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
                    fileName: 'résumé (final)',
                    fullFileName: 'résumé (final).pdf',
                },
            });
        }
    );
});
