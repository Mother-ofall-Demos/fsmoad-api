import * as z from 'zod';

import { SlugSchema } from '../../../domain/schemas/slug.schema.ts';

export const GetWorkspaceSlugExistsRequestQuerySchema = z
    .object({ slug: SlugSchema })
    .meta({ id: 'GetWorkspaceSlugExistsRequestQuerySchema' });

export const GetWorkspaceSlugExistsResponseSchema = z
    .object({ exists: z.boolean() })
    .meta({ id: 'GetWorkspaceSlugExistsResponseSchema' });
