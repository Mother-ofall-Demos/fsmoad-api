import * as z from 'zod';

import { UPLOAD_SESSION_STATUS } from '../../types/upload-session/session-status.types.ts';
import {
    FileChecksumSchema,
    FileExtensionSchema,
    FileMetadataSchema,
    FileMimeTypeSchema,
    FileNameSchema,
    FileNamespaceSchema,
    FileSearchTermSchema,
} from '../file/file.schema.ts';
import { IdSchema } from '../id.schema.ts';
import {
    NonnegativeIntegerStringSchema,
    PersistedNonnegativeBigIntSchema,
} from '../nonnegative-integer.schema.ts';
import { PaginationMetadataSchema } from '../pagination.schema.ts';
import { WorkspaceDTOSchema } from '../workspace/workspace.schema.ts';
import { UploadSessionFileChunkDTOSchema } from './file-chunk.schema.ts';

export const UploadSessionTotalSizeBytesSchema = z.bigint().nonnegative();
export const UploadSessionPartsOnDemandSchema = z.boolean();
export const UploadSessionStatusSchema = z.enum(UPLOAD_SESSION_STATUS);
export const UploadSessionCreatedAtSchema = z.date();
export const UploadSessionLastChunkUploadAtSchema = z.date();
export const UploadSessionCompletedAtSchema = z.date();
export const UploadSessionExpiresAtSchema = z.date();
export const UploadFilePublicationMetadataSchema = z.object({
    fileId: IdSchema,
    objectId: IdSchema,
    checksum: FileChecksumSchema,
});
export type UploadFilePublicationMetadata = z.infer<typeof UploadFilePublicationMetadataSchema>;

export const UploadSessionSchema = z.object({
    id: IdSchema,
    applicationId: IdSchema,
    workspaceId: IdSchema,
    name: FileNameSchema,
    namespace: FileNamespaceSchema,
    mimeType: FileMimeTypeSchema,
    extension: FileExtensionSchema,
    totalSizeBytes: PersistedNonnegativeBigIntSchema,
    partsOnDemand: UploadSessionPartsOnDemandSchema.default(false),
    metadata: FileMetadataSchema,
    status: UploadSessionStatusSchema,
    lastChunkUploadedId: IdSchema.nullable(),
    createdAt: UploadSessionCreatedAtSchema,
    lastChunkUploadedAt: UploadSessionLastChunkUploadAtSchema.nullable(),
    completedAt: UploadSessionCompletedAtSchema.nullable(),
    filePublicationMetadata: UploadFilePublicationMetadataSchema.nullish(),
    expiresAt: UploadSessionExpiresAtSchema,
    searchTerm: FileSearchTermSchema,
});

export const UploadSessionDTOSchema = UploadSessionSchema.omit({
    applicationId: true,
    workspaceId: true,
    lastChunkUploadedId: true,
    filePublicationMetadata: true,
    partsOnDemand: true,
    searchTerm: true,
}).extend({
    workspace: WorkspaceDTOSchema.nullable(),
    totalSizeBytes: NonnegativeIntegerStringSchema,
    createdAt: z.iso.datetime(),
    lastChunkUploadedAt: z.iso.datetime().nullable(),
    completedAt: z.iso.datetime().nullable(),
    expiresAt: z.iso.datetime(),
    lastChunkUploaded: UploadSessionFileChunkDTOSchema.nullable(),
    fileChunks: z.array(UploadSessionFileChunkDTOSchema),
    partsPagination: PaginationMetadataSchema.optional(),
});

export type UploadSessionRecord = z.input<typeof UploadSessionSchema>;
export type UploadSessionDTOData = z.output<typeof UploadSessionDTOSchema>;
