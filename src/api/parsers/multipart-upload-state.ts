import type { Readable } from 'node:stream';

import { MULTIPART_FILE_FIELD_NAME } from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import {
    StorageEngineSimpleFileUploadExceedsMaxSizeError,
    StorageEngineSimpleFileUploadFieldsLimitExceededError,
    StorageEngineSimpleFileUploadFilesLimitExceededError,
    StorageEngineSimpleFileUploadInvalidFileFieldError,
    StorageEngineSimpleFileUploadInvalidFileStreamError,
    StorageEngineSimpleFileUploadInvalidMultipartError,
    StorageEngineSimpleFileUploadMissingUploadError,
    StorageEngineSimpleFileUploadPartsLimitExceededError,
} from '../../domain/errors/storage-engine.errors.ts';
import {
    MultipartUploadFieldsSchema,
    type ParsedMultipartUpload,
    type ParsedUpload,
} from '../../domain/schemas/storage-engine/simple-file-upload.schema.ts';
import { validateSimpleFileUploadSize } from '../../domain/shared/storage-engine/simple-file-upload.ts';

export function createMultipartUploadState() {
    let resolve!: (upload: ParsedMultipartUpload) => void;
    let reject!: (error: unknown) => void;
    const result = new Promise<ParsedMultipartUpload>((resolveUpload, rejectUpload) => {
        resolve = resolveUpload;
        reject = rejectUpload;
    });
    let upload: ParsedUpload | undefined;
    let failure: Error | undefined;
    const fields = new Map<string, string>();

    return {
        result,
        file(
            fieldName: string,
            stream: Readable & { truncated: boolean },
            fileName: string,
            _encoding: string,
            mimeType: string
        ) {
            const chunks: Buffer[] = [];

            // set events for file stream
            stream.on('error', () =>
                reject(new StorageEngineSimpleFileUploadInvalidFileStreamError())
            );

            // check for correct field name
            if (fieldName !== MULTIPART_FILE_FIELD_NAME) {
                failure ??= new StorageEngineSimpleFileUploadInvalidFileFieldError();

                // manually resume the file stream
                stream.resume();

                return;
            }

            // push chunks from the stream into the buffer
            stream.on('data', (chunk) => {
                chunks.push(chunk);
            });

            // limit the file size by listening to the 'limit' event
            stream.on('limit', () => {
                failure = new StorageEngineSimpleFileUploadExceedsMaxSizeError();
            });

            stream.on('end', () => {
                if (stream.truncated) {
                    failure = new StorageEngineSimpleFileUploadExceedsMaxSizeError();
                    return;
                }

                const bufferFromChunks = Buffer.concat(chunks);

                upload = {
                    buffer: bufferFromChunks,
                    fileName,
                    mimeType,
                    sizeBytes: bufferFromChunks.length,
                };
            });
        },

        field(name: string, value: string, nameTruncated: boolean, valueTruncated: boolean) {
            if (nameTruncated || valueTruncated) {
                failure ??= new StorageEngineSimpleFileUploadInvalidMultipartError();
                return;
            }
            if (!Object.hasOwn(MultipartUploadFieldsSchema.shape, name) || fields.has(name)) {
                failure ??= new StorageEngineSimpleFileUploadFieldsLimitExceededError();
                return;
            }
            fields.set(name, value);
        },

        // handle busboy events for limits and errors
        filesLimit() {
            failure ??= new StorageEngineSimpleFileUploadFilesLimitExceededError();
        },

        fieldsLimit() {
            failure ??= new StorageEngineSimpleFileUploadFieldsLimitExceededError();
        },

        partsLimit() {
            failure ??= new StorageEngineSimpleFileUploadPartsLimitExceededError();
        },

        error() {
            failure ??= new StorageEngineSimpleFileUploadInvalidMultipartError();
        },

        // add finish busboy event
        finish() {
            if (failure) {
                reject(failure);
                return;
            }

            if (!upload) {
                reject(new StorageEngineSimpleFileUploadMissingUploadError());
                return;
            }

            // validate the file size
            try {
                validateSimpleFileUploadSize(upload.buffer);
                const metadata = MultipartUploadFieldsSchema.safeParse(Object.fromEntries(fields));
                if (!metadata.success) {
                    reject(new StorageEngineSimpleFileUploadInvalidMultipartError());
                    return;
                }
                resolve({ ...upload, fields: metadata.data });
            } catch (error) {
                reject(error);
            }
        },
    };
}
