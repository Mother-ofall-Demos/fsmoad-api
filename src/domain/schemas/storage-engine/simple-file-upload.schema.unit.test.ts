import { describe, expect, expectTypeOf, test } from 'vitest';

import { type ParsedUpload, ParsedUploadSchema } from './simple-file-upload.schema.ts';

describe('ParsedUploadSchema', () => {
    const buffer = Buffer.from([0x00, 0xff, 0x01]);
    const binaryUpload = { buffer, sizeBytes: buffer.length };

    test('accepts a buffer and numeric byte count without file metadata', () => {
        // ARRANGE
        // ACT
        const upload = ParsedUploadSchema.parse(binaryUpload);

        // ASSERT
        expect(upload).toStrictEqual(binaryUpload);
        expect(upload.buffer).toBe(buffer);
    });

    test('preserves optional filename and MIME type metadata', () => {
        // ARRANGE
        const upload = {
            ...binaryUpload,
            fileName: 'sample.bin',
            mimeType: 'application/octet-stream',
        };

        // ACT
        const actual = ParsedUploadSchema.parse(upload);

        // ASSERT
        expect(actual).toStrictEqual(upload);
    });

    test.each([
        ['a missing buffer', { sizeBytes: buffer.length }],
        ['a missing byte count', { buffer }],
        ['a non-Buffer byte array', { ...binaryUpload, buffer: new Uint8Array(buffer) }],
        ['a string byte count', { ...binaryUpload, sizeBytes: '3' }],
        ['a non-string filename', { ...binaryUpload, fileName: 23 }],
        ['a non-string MIME type', { ...binaryUpload, mimeType: null }],
    ])('rejects %s', (_label, input) => {
        // ARRANGE
        // ACT
        const actual = ParsedUploadSchema.safeParse(input).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test('infers required bytes and optional metadata in the ParsedUpload type', () => {
        expectTypeOf<ParsedUpload>().toEqualTypeOf<{
            buffer: Buffer;
            sizeBytes: number;
            fileName?: string;
            mimeType?: string;
        }>();
    });
});
