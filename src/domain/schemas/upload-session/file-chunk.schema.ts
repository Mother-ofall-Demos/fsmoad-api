import * as z from 'zod';

import { UPLOAD_SESSION_CHUNK_STATUS } from '../../types/upload-session/file-chunk-status.types.ts';
import { IdSchema } from '../id.schema.ts';
import {
    NonnegativeIntegerStringSchema,
    PersistedNonnegativeBigIntSchema,
} from '../nonnegative-integer.schema.ts';

export const UploadSessionFileChunkPartSignSchema = z.int().min(1);
export const UploadSessionFileChunkInitialByteSchema = z.bigint().nonnegative();
export const UploadSessionFileChunkLastByteSchema = z.bigint().nonnegative();
export const UploadSessionFileChunkTotalCommittedOffsetSchema = z.bigint().nonnegative();
export const UploadSessionFileChunkStatusSchema = z.enum(UPLOAD_SESSION_CHUNK_STATUS);
export const UploadSessionFileChunkObjectIdSchema = z
    .string()
    .regex(
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/upload-(?:\d{10}|[1-9]\d{10,15})\.part$/i
    );
export const UploadSessionFileChunkCreatedAtSchema = z.date();
export const UploadSessionFileChunkLastCompletedAtSchema = z.date();

const FileChunkPropertiesSchema = z.object({
    id: IdSchema,
    uploadId: IdSchema,
    partSign: z
        .union([z.number(), NonnegativeIntegerStringSchema.transform(Number)])
        .pipe(UploadSessionFileChunkPartSignSchema),
    initialByte: PersistedNonnegativeBigIntSchema,
    lastByte: PersistedNonnegativeBigIntSchema,
    status: UploadSessionFileChunkStatusSchema,
    totalCommittedOffset: PersistedNonnegativeBigIntSchema,
    objectId: UploadSessionFileChunkObjectIdSchema,
    createdAt: UploadSessionFileChunkCreatedAtSchema,
    completedAt: UploadSessionFileChunkLastCompletedAtSchema.nullable(),
});

export const UploadSessionFileChunkSchema = FileChunkPropertiesSchema.refine(
    ({ initialByte, lastByte }) => initialByte <= lastByte,
    { path: ['lastByte'], message: 'Last byte must be at or after the initial byte' }
);

export const UploadSessionFileChunkDTOSchema = FileChunkPropertiesSchema.omit({
    uploadId: true,
    objectId: true,
}).extend({
    partSign: UploadSessionFileChunkPartSignSchema,
    initialByte: NonnegativeIntegerStringSchema,
    lastByte: NonnegativeIntegerStringSchema,
    totalCommittedOffset: NonnegativeIntegerStringSchema,
    createdAt: z.iso.datetime(),
    completedAt: z.iso.datetime().nullable(),
});

export type UploadSessionFileChunkRecord = z.input<typeof UploadSessionFileChunkSchema>;
export type UploadSessionFileChunkDTOData = z.output<typeof UploadSessionFileChunkDTOSchema>;
