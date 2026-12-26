import { describe, expect, test } from 'vitest';

import { toFileContentResponseHeaders } from './file-content-headers.ts';

describe('toFileContentResponseHeaders', () => {
    test('omits the extension header for a binary range response', () => {
        // ARRANGE
        // ACT
        const headers = toFileContentResponseHeaders({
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

        // ASSERT
        expect(headers).not.toHaveProperty('X-FSMOAD-File-Extension');
        expect(headers).toMatchObject({
            'Content-Type': 'application/octet-stream',
            'Content-Length': '1',
            'X-FSMOAD-File-Mime-Type': 'application/octet-stream',
            'X-FSMOAD-Full-File-Name': 'report',
        });
    });

    test('maps every file header and preserves the exact bigint content length', () => {
        // ARRANGE
        // ACT
        const actual = toFileContentResponseHeaders({
            content: {
                contentType: 'application/pdf',
                contentLength: 9_007_199_254_740_993n,
                contentDisposition: "inline; filename*=UTF-8''report%20%28final%29.pdf",
                xContentTypeOptions: 'nosniff',
                cacheControl: 'private, no-store',
            },
            fsmoad: {
                fileMimeType: 'application/pdf',
                fileExtension: 'pdf',
                fileName: 'report (final)',
                fullFileName: 'report (final).pdf',
            },
        });

        // ASSERT
        expect(actual).toEqual({
            'Content-Type': 'application/pdf',
            'Content-Length': '9007199254740993',
            'Content-Disposition': "inline; filename*=UTF-8''report%20%28final%29.pdf",
            'X-Content-Type-Options': 'nosniff',
            'Cache-Control': 'private, no-store',
            'X-FSMOAD-File-Mime-Type': 'application/pdf',
            'X-FSMOAD-File-Extension': 'pdf',
            'X-FSMOAD-File-Name': 'report (final)',
            'X-FSMOAD-Full-File-Name': 'report (final).pdf',
        });
    });
});
