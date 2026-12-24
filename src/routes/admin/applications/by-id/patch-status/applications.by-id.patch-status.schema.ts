import * as z from 'zod';

import {
    ApplicationDTOSchema,
    ApplicationStatusSchema,
} from '../../../../../domain/schemas/application/application.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const UpdateApplicationStatusByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
    })
    .meta({
        id: 'UpdateApplicationStatusByIdPathParamsSchema',
        description: 'Path parameters for updating an application status by ID',
    });

export const UpdateApplicationStatusByIdRequestBodySchema = z
    .object({
        newStatus: ApplicationStatusSchema,
    })
    .meta({
        id: 'UpdateApplicationStatusByIdRequestBodySchema',
        description: 'The new application status: active, suspended, or deleted',
    });

export const UpdateApplicationStatusByIdResponseSchema = ApplicationDTOSchema.meta({
    id: 'UpdateApplicationStatusByIdResponseSchema',
    description: 'The application after its status has been updated',
});
