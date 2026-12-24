import * as z from 'zod';

export const ParsedUploadSchema = z.object({
    buffer: z.instanceof(Buffer),
    sizeBytes: z.number(),
    fileName: z.string().optional(),
    mimeType: z.string().optional(),
});

export type ParsedUpload = z.infer<typeof ParsedUploadSchema>;

export const MultipartUploadFieldsSchema = z.strictObject({
    workspaceId: z.string(),
    name: z.string(),
    namespace: z.string(),
});

export interface ParsedMultipartUpload extends ParsedUpload {
    fields: z.infer<typeof MultipartUploadFieldsSchema>;
}
