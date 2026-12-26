import { once } from 'node:events';
import { PassThrough } from 'node:stream';

import { describe, expect, test } from 'vitest';

import {
    addMultipartUploadFile,
    createMultipartUploadStateFixture,
    fields,
} from '../../../test/helpers/http/parsers/multipart-upload-state.helper.ts';
import {
    StorageEngineSimpleFileUploadEmptyFileError,
    StorageEngineSimpleFileUploadExceedsMaxSizeError,
    StorageEngineSimpleFileUploadFieldsLimitExceededError,
    StorageEngineSimpleFileUploadFilesLimitExceededError,
    StorageEngineSimpleFileUploadInvalidFileFieldError,
    StorageEngineSimpleFileUploadInvalidFileStreamError,
    StorageEngineSimpleFileUploadInvalidMultipartError,
    StorageEngineSimpleFileUploadMissingUploadError,
    StorageEngineSimpleFileUploadPartsLimitExceededError,
} from '../../domain/errors/storage-engine.errors.ts';
import { createMultipartUploadState } from './multipart-upload-state.ts';

describe('multipart upload state', () => {
    test('collects actual stream bytes and validated metadata', async () => {
        // ARRANGE
        const state = createMultipartUploadStateFixture();
        const buffer = Buffer.from([0, 255, 128]);
        await addMultipartUploadFile(state, buffer);

        // ACT
        state.finish();

        // ASSERT
        await expect(state.result).resolves.toEqual({
            buffer,
            sizeBytes: 3,
            fileName: 'sample.bin',
            mimeType: 'application/octet-stream',
            fields,
        });
    });

    test.each([true, false])(
        'rejects a file that exceeds its limit (truncated=%s)',
        async (truncated) => {
            // ARRANGE
            const state = createMultipartUploadStateFixture();
            const stream = Object.assign(new PassThrough(), { truncated });
            state.file('file', stream, 'sample.bin', 'binary', 'application/octet-stream');
            if (!truncated) stream.emit('limit');
            stream.end(Buffer.from('partial'));
            await once(stream, 'end');

            // ACT
            state.finish();

            // ASSERT
            await expect(state.result).rejects.toBeInstanceOf(
                StorageEngineSimpleFileUploadExceedsMaxSizeError
            );
        }
    );

    test('rejects an empty completed file', async () => {
        // ARRANGE
        const state = createMultipartUploadStateFixture();
        await addMultipartUploadFile(state, Buffer.alloc(0));

        // ACT
        state.finish();

        // ASSERT
        await expect(state.result).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadEmptyFileError
        );
    });

    test('rejects an actual stream failure', async () => {
        // ARRANGE
        const state = createMultipartUploadStateFixture();
        const stream = Object.assign(new PassThrough(), { truncated: false });
        // ACT
        state.file('file', stream, 'sample.bin', 'binary', 'application/octet-stream');
        // ASSERT
        const rejection = expect(state.result).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidFileStreamError
        );

        stream.destroy(new Error('Interrupted upload'));

        await rejection;
    });

    test.each([
        ['filesLimit', StorageEngineSimpleFileUploadFilesLimitExceededError],
        ['fieldsLimit', StorageEngineSimpleFileUploadFieldsLimitExceededError],
        ['partsLimit', StorageEngineSimpleFileUploadPartsLimitExceededError],
        ['error', StorageEngineSimpleFileUploadInvalidMultipartError],
    ] as const)('maps %s and preserves the first failure', async (event, ErrorType) => {
        // ARRANGE
        const state = createMultipartUploadStateFixture();

        state[event]();
        state.filesLimit();
        state.fieldsLimit();
        state.partsLimit();
        state.error();
        // ACT
        state.finish();

        // ASSERT
        await expect(state.result).rejects.toBeInstanceOf(ErrorType);
    });

    test.each([
        [true, false],
        [false, true],
        [true, true],
    ])('rejects truncated metadata (name=%s, value=%s)', async (nameTruncated, valueTruncated) => {
        // ARRANGE
        const state = createMultipartUploadState();

        state.field('name', 'sample', nameTruncated, valueTruncated);
        state.field('name', 'sample', nameTruncated, valueTruncated);
        // ACT
        state.finish();

        // ASSERT
        await expect(state.result).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidMultipartError
        );
    });

    test.each(['unexpected', 'name'])('rejects unknown or repeated fields (%s)', async (field) => {
        // ARRANGE
        const state = createMultipartUploadStateFixture();

        state.field(field, 'value', false, false);
        state.field(field, 'value', false, false);
        // ACT
        state.finish();

        // ASSERT
        await expect(state.result).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadFieldsLimitExceededError
        );
    });

    test('drains unexpected files and keeps the first error', async () => {
        // ARRANGE
        const state = createMultipartUploadStateFixture();
        const streams = [new PassThrough(), new PassThrough()];

        for (const stream of streams) {
            state.file(
                'attachment',
                Object.assign(stream, { truncated: false }),
                'sample',
                'binary',
                'text/plain'
            );
            stream.end('data');
        }
        state.filesLimit();
        state.finish();

        // ACT
        const actual = streams.every((stream) => stream.readableFlowing);

        // ASSERT
        expect(actual).toBe(true);
        await expect(state.result).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidFileFieldError
        );
    });

    test('rejects a completed form with no upload', async () => {
        // ARRANGE
        const state = createMultipartUploadStateFixture();

        // ACT
        state.finish();

        // ASSERT
        await expect(state.result).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadMissingUploadError
        );
    });

    test('rejects a completed file without the required metadata', async () => {
        // ARRANGE
        const state = createMultipartUploadState();
        await addMultipartUploadFile(state, Buffer.from('data'));

        // ACT
        state.finish();

        // ASSERT
        await expect(state.result).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidMultipartError
        );
    });
});
