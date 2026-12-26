import { describe, expect, test } from 'vitest';

import { FILE_CONTENT_DISPOSITION } from '../../domain/types/storage-engine/file-content-disposition.types.ts';
import { formatAttachmentContentDispositionHeader } from './content-disposition.ts';

describe('formatAttachmentContentDispositionHeader', () => {
    test.each([
        ['report.pdf', 'report.pdf'],
        ['résumé 📄.pdf', 'r%C3%A9sum%C3%A9%20%F0%9F%93%84.pdf'],
        ["a!'()*.txt", 'a%21%27%28%29%2A.txt'],
    ])('defaults to an attachment header value for %s', (fileName, encodedFileName) => {
        // ARRANGE
        // ACT
        const actual = formatAttachmentContentDispositionHeader(fileName);

        // ASSERT
        expect(actual).toBe(`attachment; filename*=UTF-8''${encodedFileName}`);
    });

    test.each([
        [FILE_CONTENT_DISPOSITION.ATTACHMENT, "attachment; filename*=UTF-8''"],
        [FILE_CONTENT_DISPOSITION.INLINE, "inline; filename*=UTF-8''"],
    ])('formats the header with an explicit %s disposition', (disposition, expectedPrefix) => {
        // ARRANGE
        // ACT
        const actual = formatAttachmentContentDispositionHeader("résumé 📄!'()*.pdf", disposition);

        // ASSERT
        expect(actual).toBe(`${expectedPrefix}r%C3%A9sum%C3%A9%20%F0%9F%93%84%21%27%28%29%2A.pdf`);
    });
});
