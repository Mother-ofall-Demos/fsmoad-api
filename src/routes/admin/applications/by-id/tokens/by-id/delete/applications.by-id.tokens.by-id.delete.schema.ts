import * as z from 'zod';

import { IdSchema } from '../../../../../../../domain/schemas/id.schema.ts';

export const DeleteApplicationTokenByIdForApplicationByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
        tokenId: IdSchema,
    })
    .meta({
        id: 'DeleteApplicationTokenByIdForApplicationByIdPathParamsSchema',
        description: 'Path parameters for permanently deleting an application token by ID',
    });

export const DeleteApplicationTokenByIdForApplicationByIdNoContentResponse = {
    description: 'Application token permanently deleted. Its database row is removed.',
};
