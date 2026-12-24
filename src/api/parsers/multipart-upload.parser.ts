import { Busboy, type BusboyInstance } from '@fastify/busboy';

import {
    BUSBOY_FIELDS,
    BUSBOY_HEADER_PAIRS,
    BUSBOY_HEADER_SIZE,
    BUSBOY_PARTS,
    MAX_BUFFER_UPLOAD_SIZE,
    MAX_SIMPLE_UPLOAD_UPLOADED_FILES,
} from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import { StorageEngineSimpleFileUploadInvalidMultipartContentTypeError } from '../../domain/errors/storage-engine.errors.ts';
import type { ParsedMultipartUpload } from '../../domain/schemas/storage-engine/simple-file-upload.schema.ts';
import { createMultipartUploadState } from './multipart-upload-state.ts';

export async function parseMultipartUpload(
    body: Buffer,
    contentType: string
): Promise<ParsedMultipartUpload> {
    // try to initialize Busboy with the provided content type
    let busboyInstance: BusboyInstance;
    try {
        busboyInstance = new Busboy({
            headers: {
                'content-type': contentType,
            },
            preservePath: false,
            limits: {
                fileSize: MAX_BUFFER_UPLOAD_SIZE,
                files: MAX_SIMPLE_UPLOAD_UPLOADED_FILES,
                fields: BUSBOY_FIELDS,
                parts: BUSBOY_PARTS,
                headerPairs: BUSBOY_HEADER_PAIRS,
                headerSize: BUSBOY_HEADER_SIZE,
            },
        });
    } catch {
        throw new StorageEngineSimpleFileUploadInvalidMultipartContentTypeError();
    }

    const upload = createMultipartUploadState();
    busboyInstance.on('file', upload.file);
    busboyInstance.on('field', upload.field);
    busboyInstance.on('filesLimit', upload.filesLimit);
    busboyInstance.on('fieldsLimit', upload.fieldsLimit);
    busboyInstance.on('partsLimit', upload.partsLimit);
    busboyInstance.on('error', upload.error);
    busboyInstance.on('finish', upload.finish);
    busboyInstance.end(body);
    return upload.result;
}
