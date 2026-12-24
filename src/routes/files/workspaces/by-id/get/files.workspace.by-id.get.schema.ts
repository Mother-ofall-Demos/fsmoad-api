import * as z from 'zod';

import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const GetFileContentByWorkspaceIdParametersSchema = z
    .object({
        workspaceId: IdSchema.clone(),
        fileId: IdSchema.clone(),
    })
    .meta({ id: 'GetFileContentByWorkspaceIdParametersSchema' });
