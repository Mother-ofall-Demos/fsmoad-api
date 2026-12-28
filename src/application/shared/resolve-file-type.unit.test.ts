import { describe, expect, test } from 'vitest';

import { BUFFER_UPLOAD_CONTENT_TYPES } from '../../domain/types/storage-engine/simple-file-upload/content-types.types.ts';
import { resolveFileType } from './resolve-file-type.ts';

describe('resolveFileType', () => {
    test.each([
        ['TEXT/PLAIN', 'text/plain', 'txt'],
        ['application/pdf', 'application/pdf', 'pdf'],
    ])('resolves the declared binary MIME type %s', async (input, mimeType, extension) => {
        // ARRANGE
        // ACT
        const actual = resolveFileType({
            contentType: BUFFER_UPLOAD_CONTENT_TYPES.BINARY,
            mimeType: input,
        });

        // ASSERT
        await expect(actual).resolves.toEqual({ mimeType, extension });
    });

    test('rejects a MIME type whose extension exceeds 20 characters for both upload modes', async () => {
        // ARRANGE
        const mimeType = 'message/disposition-notification';

        // ACT
        const binary = await resolveFileType({
            contentType: BUFFER_UPLOAD_CONTENT_TYPES.BINARY,
            mimeType,
        });
        const session = await resolveFileType(undefined, mimeType);

        // ASSERT
        expect(binary).toBeUndefined();
        expect(session).toBeUndefined();
    });

    test('returns undefined for an unknown binary MIME type', async () => {
        // ARRANGE
        // ACT
        const actual = resolveFileType({
            contentType: BUFFER_UPLOAD_CONTENT_TYPES.BINARY,
            mimeType: 'application/x-unknown-fixture',
        });

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
    });

    test('detects the MIME type and extension from multipart bytes', async () => {
        // ARRANGE
        const buffer = Buffer.from(
            'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
            'base64'
        );

        // ACT
        const actual = resolveFileType({
            contentType: BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART,
            buffer,
        });

        // ASSERT
        await expect(actual).resolves.toEqual({ mimeType: 'image/gif', extension: 'gif' });
    });

    test.each([
        ['empty', Buffer.alloc(0)],
        ['unrecognized', Buffer.from('payload')],
    ] as const)('returns undefined for %s multipart bytes', async (_description, buffer) => {
        // ARRANGE
        // ACT
        const actual = resolveFileType({
            contentType: BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART,
            buffer,
        });

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
    });

    test('returns undefined for a truncated PNG', async () => {
        // ARRANGE
        const buffer = Buffer.from('89504e470d0a1a0a', 'hex');

        // ACT
        const actual = resolveFileType({
            contentType: BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART,
            buffer,
        });

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
    });

    test.each([undefined, null, {}, 42])(
        'contains detector failures for an invalid runtime buffer (%j)',
        async (buffer) => {
            // ARRANGE
            // ACT
            const actual = resolveFileType({
                contentType: BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART,
                buffer: buffer as Buffer,
            });

            // ASSERT
            await expect(actual).resolves.toBeUndefined();
        }
    );

    test.each([
        ['TEXT/PLAIN', 'text/plain', 'txt'],
        ['application/pdf', 'application/pdf', 'pdf'],
    ])('resolves the given MIME type %s without a file', async (input, mimeType, extension) => {
        // ARRANGE
        // ACT
        const actual = resolveFileType(undefined, input);

        // ASSERT
        await expect(actual).resolves.toEqual({ mimeType, extension });
    });

    test('returns undefined for an unknown given MIME type without a file', async () => {
        // ARRANGE
        // ACT
        const actual = resolveFileType(undefined, 'application/x-unknown-fixture');

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
    });

    test.each([undefined, ''])(
        'returns undefined without a file or a nonempty given MIME type (%s)',
        async (givenMimeType) => {
            // ARRANGE
            // ACT
            const actual = resolveFileType(undefined, givenMimeType);

            // ASSERT
            await expect(actual).resolves.toBeUndefined();
        }
    );

    test('prefers the file MIME type over the given MIME type', async () => {
        // ARRANGE
        // ACT
        const actual = resolveFileType(
            { contentType: BUFFER_UPLOAD_CONTENT_TYPES.BINARY, mimeType: 'TEXT/PLAIN' },
            'image/gif'
        );

        // ASSERT
        await expect(actual).resolves.toEqual({ mimeType: 'text/plain', extension: 'txt' });
    });

    test('returns undefined for an unknown file MIME type even when a given MIME type is valid', async () => {
        // ARRANGE
        // ACT
        const actual = resolveFileType(
            {
                contentType: BUFFER_UPLOAD_CONTENT_TYPES.BINARY,
                mimeType: 'application/x-unknown-fixture',
            },
            'image/gif'
        );

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
    });
});
