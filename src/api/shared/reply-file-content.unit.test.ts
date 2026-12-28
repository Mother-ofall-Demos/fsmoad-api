import { describe, expect, test } from 'vitest';

import { createMockReply } from '../../../test/helpers/http/fastify.helper.ts';
import { toFileContentDTO } from '../../application/dtos/file/content/file-content.dto.ts';
import {
    FILE_CONTENT_BYTE_RANGE_INVALID,
    FILE_NOT_FOUND,
} from '../../application/responses/files.responses.ts';
import { failure, success } from '../../domain/shared/result.shared.ts';
import { FILE_CONTENT_DISPOSITION } from '../../domain/types/storage-engine/file-content-disposition.types.ts';
import { replyFileContent, selectFileContentRange } from './reply-file-content.ts';

describe('selectFileContentRange', () => {
    test.each([
        { range: { suffixLength: 2n }, offset: 1n, expected: { suffixLength: 2n } },
        { range: undefined, offset: 0n, expected: { initialByte: 0n } },
        { range: undefined, offset: undefined, expected: undefined },
    ])('selects the range for $range and offset $offset', ({ range, offset, expected }) => {
        // ACT
        const actual = selectFileContentRange(range, offset);

        // ASSERT
        expect(actual).toEqual(expected);
    });
});

describe('replyFileContent', () => {
    test.each([
        { byteRange: undefined, status: 200 },
        {
            byteRange: {
                initialByte: 9_007_199_254_740_993n,
                lastByte: 9_007_199_254_740_994n,
                totalSize: 9_007_199_254_740_995n,
            },
            status: 206,
        },
    ])('sends the file with status $status and exact headers', async ({ byteRange, status }) => {
        // ARRANGE
        const { reply, httpReply } = createMockReply();
        const fileBuffer = Buffer.from('ab');
        const content = toFileContentDTO({
            fileBuffer,
            mimeType: 'application/octet-stream',
            sizeBytes: 2n,
            fileName: 'report',
            disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
        });

        // ACT
        await replyFileContent(httpReply, success({ ...content, byteRange }));

        // ASSERT
        expect(reply.code).toHaveBeenCalledWith(status);
        expect(reply.send).toHaveBeenCalledWith(fileBuffer);
        expect(reply.header).toHaveBeenCalledWith('Accept-Ranges', 'bytes');
        expect(reply.header.mock.calls).toEqual(
            byteRange
                ? [
                      ['Accept-Ranges', 'bytes'],
                      ['Content-Range', 'bytes 9007199254740993-9007199254740994/9007199254740995'],
                  ]
                : [['Accept-Ranges', 'bytes']]
        );
    });

    test('reports the full size on an unsatisfiable request', async () => {
        // ARRANGE
        const { reply, httpReply } = createMockReply();

        // ACT
        await replyFileContent(httpReply, {
            ok: false,
            reason: FILE_CONTENT_BYTE_RANGE_INVALID,
            sizeBytes: 9_007_199_254_740_993n,
        });

        // ASSERT
        expect(reply.code).toHaveBeenCalledWith(416);
        expect(reply.header).toHaveBeenCalledWith('Content-Range', 'bytes */9007199254740993');
    });

    test('omits range headers when the file is unavailable', async () => {
        // ARRANGE
        const { reply, httpReply } = createMockReply();

        // ACT
        await replyFileContent(httpReply, failure(FILE_NOT_FOUND));

        // ASSERT
        expect(reply.code).toHaveBeenCalledWith(404);
        expect(reply.header.mock.calls).toEqual([['Cache-Control', 'no-store']]);
    });
});
