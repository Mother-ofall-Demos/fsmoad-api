import { Readable } from 'node:stream';

import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import {
    createFileContentData,
    createGetFileContentByWorkspaceSlugFixture,
} from '../../../../../test/helpers/fixtures/files/content.helper.ts';
import { StorageEngineInvalidByteRangeError } from '../../../../domain/errors/storage-engine.errors.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { FILE_CONTENT_DISPOSITION } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';
import {
    FILE_CONTENT_BYTE_RANGE_INVALID,
    FILE_CONTENT_BYTE_RANGE_REQUIRED,
    FILE_NOT_FOUND,
    INSUFFICIENT_FILE_BYTES,
} from '../../../responses/files.responses.ts';
import { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import type { GetFileContentByWorkspaceSlugCommand } from './get-file-content-by-workspace-slug.command.ts';
import { FILE_NAME_AMBIGUOUS } from './get-file-content-by-workspace-slug.result.ts';

describe('GetFileContentByWorkspaceSlugHandler', () => {
    const { file, workspace } = createFileContentData('documents');
    const command: GetFileContentByWorkspaceSlugCommand = {
        applicationId: workspace.applicationId.value,
        workspaceSlug: workspace.slug.value,
        fileName: 'project-plan.pdf',
        disposition: FILE_CONTENT_DISPOSITION.INLINE,
    };

    test.each([5_242_881n, 9_007_199_254_740_993n])(
        'requires a range for a persisted size of %s bytes before accessing storage',
        async (sizeBytes) => {
            // ARRANGE
            const { handler, read, readRange } = createGetFileContentByWorkspaceSlugFixture(
                createFile({ sizeBytes })
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual({
                ok: false,
                reason: FILE_CONTENT_BYTE_RANGE_REQUIRED,
                sizeBytes,
            });
            expect(read).not.toHaveBeenCalled();
            expect(readRange).not.toHaveBeenCalled();
        }
    );

    test('allows a full download of exactly 5 MiB', async () => {
        // ARRANGE
        const { handler, read, readRange } = createGetFileContentByWorkspaceSlugFixture(
            createFile({ sizeBytes: 5_242_880n })
        );
        const content = Buffer.alloc(5_242_880);
        read.mockResolvedValueOnce(content);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { fileBuffer: content, headers: { content: { contentLength: 5_242_880n } } },
        });
        expect(readRange).not.toHaveBeenCalled();
    });

    test.each([
        { range: { initialByte: 0n, lastByte: 0n }, content: 'f' },
        { range: { initialByte: 1n, lastByte: 2n }, content: 'il' },
        { range: { initialByte: 0n, lastByte: 3n }, content: 'file' },
    ])('streams the inclusive range $range with binary headers', async ({ range, content }) => {
        // ARRANGE
        const { handler, read, readRange } = createGetFileContentByWorkspaceSlugFixture();
        const fileStream = Readable.from([Buffer.from(content)]);
        readRange.mockResolvedValueOnce(fileStream);

        // ACT
        const actual = await handler.execute({ ...command, range });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: {
                fileBuffer: fileStream,
                headers: {
                    content: {
                        contentType: 'application/octet-stream',
                        contentLength: BigInt(content.length),
                        contentDisposition: `attachment; filename*=UTF-8''${file.name.value}`,
                    },
                    fsmoad: {
                        fileMimeType: 'application/octet-stream',
                        fileExtension: undefined,
                        fullFileName: file.name.value,
                    },
                },
            },
        });
        expect(readRange).toHaveBeenCalledExactlyOnceWith(
            `${file.objectId.value}_${file.id.value}`,
            'objects',
            range
        );
        expect(read).not.toHaveBeenCalled();
        expect(fileStream.readableDidRead).toBe(false);
        fileStream.destroy();
    });

    test('streams a range of a large file without losing bigint precision', async () => {
        // ARRANGE
        const storedFile = createFile({ sizeBytes: 9_007_199_254_740_997n });
        const { handler, read, readRange } = createGetFileContentByWorkspaceSlugFixture(storedFile);
        const range = {
            initialByte: 9_007_199_254_740_994n,
            lastByte: 9_007_199_254_740_996n,
        };
        const fileStream = Readable.from([Buffer.from('abc')]);
        readRange.mockResolvedValueOnce(fileStream);

        // ACT
        const actual = await handler.execute({ ...command, range });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: {
                fileBuffer: fileStream,
                headers: {
                    content: { contentLength: 3n, contentType: 'application/octet-stream' },
                },
            },
        });
        expect(readRange).toHaveBeenCalledExactlyOnceWith(
            `${storedFile.objectId.value}_${storedFile.id.value}`,
            'objects',
            range
        );
        expect(read).not.toHaveBeenCalled();
        fileStream.destroy();
    });

    test.each([
        { initialByte: -1n, lastByte: 0n },
        { initialByte: 0n, lastByte: -1n },
        { initialByte: 2n, lastByte: 1n },
        { initialByte: 4n, lastByte: 4n },
    ])('returns an invalid range failure for bounds %o using persisted metadata', async (range) => {
        // ARRANGE
        const { handler, read, readRange } = createGetFileContentByWorkspaceSlugFixture();

        // ACT
        const actual = await handler.execute({ ...command, range });

        // ASSERT
        expect(actual).toEqual({
            ok: false,
            reason: FILE_CONTENT_BYTE_RANGE_INVALID,
            sizeBytes: 4n,
        });
        expect(read).not.toHaveBeenCalled();
        expect(readRange).not.toHaveBeenCalled();
    });

    test('returns an invalid range failure when the storage range read rejects', async () => {
        // ARRANGE
        const { handler, read, readRange } = createGetFileContentByWorkspaceSlugFixture();
        const range = { initialByte: 1n, lastByte: 2n };
        readRange.mockRejectedValueOnce(new StorageEngineInvalidByteRangeError());

        // ACT
        const actual = await handler.execute({ ...command, range });

        // ASSERT
        expect(actual).toEqual({
            ok: false,
            reason: FILE_CONTENT_BYTE_RANGE_INVALID,
            sizeBytes: 4n,
        });
        expect(readRange).toHaveBeenCalledExactlyOnceWith(
            `${file.objectId.value}_${file.id.value}`,
            'objects',
            range
        );
        expect(read).not.toHaveBeenCalled();
    });

    test('propagates unexpected range read errors unchanged', async () => {
        // ARRANGE
        const { handler, readRange } = createGetFileContentByWorkspaceSlugFixture();
        const error = new Error('Storage unavailable');
        readRange.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute({ ...command, range: { initialByte: 1n, lastByte: 2n } });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });

    test('rejects a range larger than 5 MiB before accessing storage', async () => {
        // ARRANGE
        const { handler, readRange } = createGetFileContentByWorkspaceSlugFixture(
            createFile({ sizeBytes: 5_242_881n })
        );

        // ACT
        const actual = await handler.execute({
            ...command,
            range: { initialByte: 0n, lastByte: 5_242_880n },
        });

        // ASSERT
        expect(actual).toEqual({
            ok: false,
            reason: FILE_CONTENT_BYTE_RANGE_INVALID,
            sizeBytes: 5_242_881n,
        });
        expect(readRange).not.toHaveBeenCalled();
    });

    test('downloads the single matching file as an attachment for PDF', async () => {
        // ARRANGE
        const { handler, workspacesRepository, read } =
            createGetFileContentByWorkspaceSlugFixture();
        const fileBuffer = Buffer.from('file');
        read.mockResolvedValueOnce(fileBuffer);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: {
                fileBuffer,
                headers: {
                    content: {
                        contentLength: 4n,
                        contentDisposition: "attachment; filename*=UTF-8''project-plan.pdf",
                    },
                },
            },
        });
        expect(workspacesRepository.getBySlug).toHaveBeenCalledExactlyOnceWith(
            workspace.applicationId,
            workspace.slug
        );

        expect(read).toHaveBeenCalledExactlyOnceWith(
            `${file.objectId.value}_${file.id.value}`,
            'objects'
        );
    });

    test('returns workspace not found before looking up any files', async () => {
        // ARRANGE
        const { handler, workspacesRepository, read } =
            createGetFileContentByWorkspaceSlugFixture();
        workspacesRepository.getBySlug.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));

        expect(read).not.toHaveBeenCalled();
    });

    test.each([
        { label: 'no matches', matches: [], reason: FILE_NOT_FOUND },
        {
            label: 'a pending match',
            matches: [createFile({ name: 'project-plan', status: FILE_STATUS.PENDING })],
            reason: FILE_NOT_FOUND,
        },
        {
            label: 'multiple matches',
            matches: [file, createFile({ name: 'project-plan', namespace: 'archive' })],
            reason: FILE_NAME_AMBIGUOUS,
        },
    ])('returns $reason for $label without reading storage', async ({ matches, reason }) => {
        // ARRANGE
        const { handler, filesRepository, read } = createGetFileContentByWorkspaceSlugFixture();
        filesRepository.findByWorkspaceSlugAndFileName.mockResolvedValueOnce(matches);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(reason));
        expect(read).not.toHaveBeenCalled();
    });

    test('returns file not found when storage provides no buffer', async () => {
        // ARRANGE
        const { handler } = createGetFileContentByWorkspaceSlugFixture();

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
    });

    test('returns insufficient file bytes when storage and metadata sizes differ', async () => {
        // ARRANGE
        const { handler, read } = createGetFileContentByWorkspaceSlugFixture();
        read.mockResolvedValueOnce(Buffer.from('abc'));

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(INSUFFICIENT_FILE_BYTES));
    });
});
