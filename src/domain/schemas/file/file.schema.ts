import * as z from 'zod';

import { FILE_CONTENT_ROUTES } from '../../constants/file.constants.ts';
import { IdSchema } from '../../schemas/id.schema.ts';
import { NameSchema } from '../../schemas/name.schema.ts';
import {
    NonnegativeIntegerStringSchema,
    PersistedNonnegativeBigIntSchema,
} from '../../schemas/nonnegative-integer.schema.ts';
import { SlugSchema } from '../../schemas/slug.schema.ts';
import { FILE_STATUS } from '../../types/file/status.type.ts';
import { WorkspaceDTOSchema } from '../workspace/workspace.schema.ts';

export const FileObjectIdSchema = z.uuid();
export const FileNameSchema = NameSchema;
export const FileNamespaceSchema = z.string().min(1).max(64);
export const FileMimeTypeSchema = z
    .string()
    .regex(
        /^[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+-]*\/[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+-]*$/,
        'Invalid MIME type'
    );
export const FileExtensionSchema = z
    .string()
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,19}$/, 'Invalid file extension');
export const FileChecksumSchema = z.string().regex(/^[a-fA-F0-9]{64}$/, 'Invalid file checksum');
export const FileMetadataSchema = z.record(z.string(), z.json());
export const FileSizeBytesSchema = z.bigint().nonnegative();
export const FileStatusSchema = z.enum(FILE_STATUS);
export const FileRowVersionSchema = z.bigint().nonnegative();
export const FileCreatedAtSchema = z.date();
export const FileUpdatedAtSchema = z.date();
export const FileDeletedAtSchema = z.date().nullable();
export const FileRetentionUntilSchema = z.date().nullable();
export const FilePurgedAtSchema = z.date().nullable();
export const FileSearchTermSchema = z.string().min(1);

const contentPathParameters: Record<string, z.ZodString> = {
    ':workspaceSlug': SlugSchema,
    ':namespace': z.string().regex(/^(?:[a-zA-Z0-9_.!~*'()-]|%[a-fA-F0-9]{2})+$/),
    ':fileName': FileNameSchema,
    ':extension': FileExtensionSchema,
};

function createContentPathSchema(template: string) {
    return z.templateLiteral(
        template.split(/(:\w+)/).map((part) => contentPathParameters[part] ?? part)
    );
}

function createVersionContentPathsSchema({
    prefix,
    full,
    workspace,
}: {
    prefix: string;
    full: string;
    workspace: string;
}) {
    return z.strictObject({
        full: createContentPathSchema(`${prefix}${full}`).nullable(),
        workspace: createContentPathSchema(`${prefix}${workspace}`).nullable(),
    });
}

const FileContentPathsSchema = z.strictObject(
    Object.fromEntries(
        Object.entries(FILE_CONTENT_ROUTES).map(([version, routes]) => [
            version,
            createVersionContentPathsSchema(routes),
        ])
    ) as Record<
        keyof typeof FILE_CONTENT_ROUTES,
        ReturnType<typeof createVersionContentPathsSchema>
    >
);

export const FileSchema = z.object({
    id: IdSchema,
    applicationId: IdSchema,
    workspaceId: IdSchema,
    objectId: FileObjectIdSchema,
    name: FileNameSchema,
    namespace: FileNamespaceSchema,
    mimeType: FileMimeTypeSchema,
    extension: FileExtensionSchema,
    checksum: FileChecksumSchema,
    metadata: FileMetadataSchema,
    sizeBytes: PersistedNonnegativeBigIntSchema,
    status: FileStatusSchema,
    rowVersion: PersistedNonnegativeBigIntSchema,
    createdAt: FileCreatedAtSchema,
    updatedAt: FileUpdatedAtSchema,
    deletedAt: FileDeletedAtSchema,
    retentionUntil: FileRetentionUntilSchema,
    purgedAt: FilePurgedAtSchema,
    searchTerm: FileSearchTermSchema,
});

export const FileDTOSchema = FileSchema.omit({
    applicationId: true,
    workspaceId: true,
    objectId: true,
    checksum: true,
    searchTerm: true,
}).extend({
    sizeBytes: NonnegativeIntegerStringSchema,
    rowVersion: NonnegativeIntegerStringSchema,
    workspace: WorkspaceDTOSchema.nullable(),
    contentPaths: FileContentPathsSchema,
});

export type FileRecord = z.input<typeof FileSchema>;
export type FileDTOData = z.output<typeof FileDTOSchema>;
