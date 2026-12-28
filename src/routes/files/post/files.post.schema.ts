import * as z from 'zod';

import { SIMPLE_UPLOAD_HEADERS } from '../../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import {
    FileDTOSchema,
    FileMimeTypeSchema,
    FileNameForWriteSchema,
    FileNamespaceForWriteSchema,
} from '../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import {
    MultipartUploadFieldsSchema,
    ParsedUploadSchema,
} from '../../../domain/schemas/storage-engine/simple-file-upload.schema.ts';

export const UploadSimpleFileBinaryHeadersSchema = z.object({
    [SIMPLE_UPLOAD_HEADERS.WORKSPACE_ID]: IdSchema,
    [SIMPLE_UPLOAD_HEADERS.NAME]: FileNameForWriteSchema,
    [SIMPLE_UPLOAD_HEADERS.NAMESPACE]: FileNamespaceForWriteSchema,
    [SIMPLE_UPLOAD_HEADERS.MIME_TYPE]: FileMimeTypeSchema,
});

export const UploadSimpleFileMultipartFieldsSchema = MultipartUploadFieldsSchema.extend({
    workspaceId: IdSchema,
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
                name: { type: 'string', maxLength: FileNameForWriteSchema.maxLength! },
                namespace: {
                    type: 'string',
                    maxLength: FileNamespaceForWriteSchema.maxLength!,
                    description: 'At most 300 URL-encoded characters. Dot segments are reserved.',
                },
            };
            jsonSchema.required = ['file', 'workspaceId', 'name', 'namespace'];
        },
    });

export const UploadSimpleFileResponseSchema = FileDTOSchema.meta({
    id: 'UploadSimpleFileResponseSchema',
    description: 'The stored file',
});
