import * as z from 'zod';

import { MAX_PATH_PARAMETER_LENGTH } from '../../constants/api.constants.ts';
import { IdSchema } from '../id.schema.ts';
import { NameSchema } from '../name.schema.ts';
import { SlugSchema } from '../slug.schema.ts';

export const WorkspaceTitleSchema = z.string().min(1).max(255);
export const WorkspaceSlugForWriteSchema = SlugSchema.max(MAX_PATH_PARAMETER_LENGTH);
export const WorkspaceDescriptionSchema = z.string().min(1).max(1024);
export const WorkspaceCreatedAtSchema = z.date();
export const WorkspaceUpdatedAtSchema = z.date();

export const WorkspaceCreateSchema = z.object({
    applicationId: IdSchema,
    title: WorkspaceTitleSchema,
    description: WorkspaceDescriptionSchema,
    name: NameSchema,
    slug: SlugSchema,
});

export const WorkspaceSchema = WorkspaceCreateSchema.extend({
    id: IdSchema,
    createdAt: WorkspaceCreatedAtSchema,
    updatedAt: WorkspaceUpdatedAtSchema,
});

export const WorkspaceDTOSchema = WorkspaceSchema.omit({ applicationId: true }).extend({
    createdAt: z.iso.datetime(),
    updatedAt: z.iso.datetime(),
});

export type WorkspaceRecord = z.input<typeof WorkspaceSchema>;
export type WorkspaceDTOData = z.output<typeof WorkspaceDTOSchema>;
export type WorkspaceCreate = z.output<typeof WorkspaceCreateSchema>;
