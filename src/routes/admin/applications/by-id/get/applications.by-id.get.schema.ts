import * as z from 'zod';

import { ApplicationDTOSchema } from '../../../../../domain/schemas/application/application.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const GetApplicationByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
    })
    .meta({
        id: 'GetApplicationByIdPathParametersSchema',
        description: 'Path parameters for getting an application by ID',
    });

export const GetApplicationByIdResponseSchema = ApplicationDTOSchema.meta({
    id: 'GetApplicationByIdResponseSchema',
    description: 'Response schema for getting an application by ID',
});
