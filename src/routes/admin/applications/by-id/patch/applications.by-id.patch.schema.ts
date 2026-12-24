import * as z from 'zod';

import {
    ApplicationDTOSchema,
    ApplicationNameSchema,
} from '../../../../../domain/schemas/application/application.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const UpdateApplicationByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
    })
    .meta({
        id: 'UpdateApplicationByIdPathParamsSchema',
        description: 'Path parameters for updating an application by ID',
    });

export const UpdateApplicationByIdRequestBodySchema = z
    .object({
        name: ApplicationNameSchema,
    })
    .meta({
        id: 'UpdateApplicationByIdRequestBodySchema',
        description: 'Request body for updating an application by ID',
    });

export const UpdateApplicationByIdResponseSchema = ApplicationDTOSchema.meta({
    id: 'UpdateApplicationByIdResponseSchema',
    description: 'Response schema for updating an application by ID',
});
