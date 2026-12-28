import * as z from 'zod';

import { FileNameForWriteSchema, FileNamespaceForWriteSchema } from '../file/file.schema.ts';

export const ParsedUploadSchema = z.object({
    buffer: z.instanceof(Buffer),
    sizeBytes: z.number(),
    fileName: z.string().optional(),
    mimeType: z.string().optional(),
});

export type ParsedUpload = z.infer<typeof ParsedUploadSchema>;

export const MultipartUploadFieldsSchema = z.strictObject({
    workspaceId: z.string(),
    name: FileNameForWriteSchema,
    namespace: FileNamespaceForWriteSchema,
});

export interface ParsedMultipartUpload extends ParsedUpload {
    fields: z.infer<typeof MultipartUploadFieldsSchema>;
}
