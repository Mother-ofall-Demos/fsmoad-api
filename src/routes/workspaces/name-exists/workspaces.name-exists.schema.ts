import * as z from 'zod';

import { NameSchema } from '../../../domain/schemas/name.schema.ts';

export const GetWorkspaceNameExistsRequestQuerySchema = z
    .object({ name: NameSchema })
    .meta({ id: 'GetWorkspaceNameExistsRequestQuerySchema' });

export const GetWorkspaceNameExistsResponseSchema = z
    .object({ exists: z.boolean() })
    .meta({ id: 'GetWorkspaceNameExistsResponseSchema' });
