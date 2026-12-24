import * as z from 'zod';

import { SIMPLE_UPLOAD_HEADERS } from '../../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import {
    FileDTOSchema,
    FileMimeTypeSchema,
    FileNameSchema,
    FileNamespaceSchema,
} from '../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import { ParsedUploadSchema } from '../../../domain/schemas/storage-engine/simple-file-upload.schema.ts';

export const UploadSimpleFileBinaryHeadersSchema = z.object({
    [SIMPLE_UPLOAD_HEADERS.WORKSPACE_ID]: IdSchema,
    [SIMPLE_UPLOAD_HEADERS.NAME]: FileNameSchema,
    [SIMPLE_UPLOAD_HEADERS.NAMESPACE]: FileNamespaceSchema,
    [SIMPLE_UPLOAD_HEADERS.MIME_TYPE]: FileMimeTypeSchema,
});

export const UploadSimpleFileMultipartFieldsSchema = z.object({
    workspaceId: IdSchema,
    name: FileNameSchema,
    namespace: FileNamespaceSchema,
});

const uploadBodySchema = ParsedUploadSchema.extend({
    buffer: ParsedUploadSchema.shape.buffer.meta({
        override: { type: 'string', format: 'binary' },
    }),
});

export const UploadSimpleFileBinaryBodySchema = uploadBodySchema.meta({
    override: ({ jsonSchema }) => {
        delete jsonSchema.properties;
        delete jsonSchema.required;
        delete jsonSchema.additionalProperties;
        jsonSchema.type = 'string';
        jsonSchema.format = 'binary';
    },
});

export const UploadSimpleFileMultipartBodySchema = uploadBodySchema
    .extend({
        fields: UploadSimpleFileMultipartFieldsSchema,
    })
    .meta({
        override: ({ jsonSchema }) => {
            jsonSchema.properties = {
                file: { type: 'string', format: 'binary' },
                workspaceId: { type: 'string', format: 'uuid' },
                name: { type: 'string' },
                namespace: { type: 'string' },
            };
            jsonSchema.required = ['file', 'workspaceId', 'name', 'namespace'];
        },
    });

export const UploadSimpleFileResponseSchema = FileDTOSchema.meta({
    id: 'UploadSimpleFileResponseSchema',
    description: 'The stored file',
});
