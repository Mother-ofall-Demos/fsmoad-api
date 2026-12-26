import { Readable } from 'node:stream';

import { describe, expect, test } from 'vitest';

import { FILE_CONTENT_DISPOSITION } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';
import { toFileContentDTO } from './file-content.dto.ts';

describe('toFileContentDTO', () => {
    test('preserves a byte stream without consuming it', () => {
        // ARRANGE
        const fileStream = Readable.from([Buffer.from('part')]);

        // ACT
        const dto = toFileContentDTO({
            fileBuffer: fileStream,
            mimeType: 'application/octet-stream',
            sizeBytes: 4n,
            fileName: 'report',
            fileExtension: undefined,
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
        });

        // ASSERT
        expect(dto.fileBuffer).toBe(fileStream);
        expect(fileStream.readableDidRead).toBe(false);
        expect(dto.headers.content.contentLength).toBe(4n);
        fileStream.destroy();
    });

    test.each([
        [
            FILE_CONTENT_DISPOSITION.ATTACHMENT,
            "attachment; filename*=UTF-8''r%C3%A9sum%C3%A9%20%28final%29.txt",
        ],
        [
            FILE_CONTENT_DISPOSITION.INLINE,
            "inline; filename*=UTF-8''r%C3%A9sum%C3%A9%20%28final%29.txt",
        ],
    ])('formats %s headers using the full file name', (disposition, contentDisposition) => {
        // ARRANGE
        const fileBuffer = Buffer.from('file');

        // ACT
        const actual = toFileContentDTO({
            fileBuffer,
            mimeType: 'text/plain',
            sizeBytes: 4n,
            fileName: 'résumé (final)',
            fileExtension: 'txt',
            disposition,
        });

        // ASSERT
        expect(actual).toEqual({
            fileBuffer,
            headers: {
                content: {
                    contentType: 'text/plain',
                    contentLength: 4n,
                    contentDisposition,
                    xContentTypeOptions: 'nosniff',
                    cacheControl: 'private, no-store',
                },
                fsmoad: {
                    fileMimeType: 'text/plain',
                    fileExtension: 'txt',
                    fileName: 'résumé (final)',
                    fullFileName: 'résumé (final).txt',
                },
            },
        });
    });
});
