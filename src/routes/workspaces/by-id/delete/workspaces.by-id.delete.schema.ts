import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';

export const DeleteWorkspaceByIdPathParametersSchema = z
    .object({ workspaceId: IdSchema })
    .meta({ id: 'DeleteWorkspaceByIdPathParametersSchema' });

export const DeleteWorkspaceByIdBodyRequestSchema = z
    .object({
        force: z.boolean().meta({
            description:
                'In case that the value is provided is true, then the deletion of workspace will HARD delete all the files related to the workspace. In other way, the deletion will fail if no workspace to move files on is provided.',
        }),
        moveFilesTo: IdSchema.optional().meta({
            description:
                'The ID of the workspace to move files to if force deletion is disabled (force === false).',
        }),
        autoConfigureConflictedFilenames: z.boolean().default(false).meta({
            description:
                'When true, retry conflicting file names with a four-digit suffix before moving files. Otherwise return a conflict.',
        }),
    })
    .refine((data) => !(!data.force && !data.moveFilesTo), {
        message: 'moveFilesTo must be provided if force deletion is not enabled',
    });

export const DeleteWorkspaceByIdNoContentResponse = {
    description: 'Workspace deleted',
};
