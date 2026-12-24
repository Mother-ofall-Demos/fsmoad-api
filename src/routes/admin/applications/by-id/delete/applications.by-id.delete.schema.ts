import * as z from 'zod';

import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const DeleteApplicationByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
    })
    .meta({
        id: 'DeleteApplicationByIdPathParamsSchema',
        description: 'Path parameters for marking an application as deleted by ID',
    });

export const DeleteApplicationByIdNoContentResponse = {
    description: 'Application marked as deleted. Its record and accounting are retained.',
};
