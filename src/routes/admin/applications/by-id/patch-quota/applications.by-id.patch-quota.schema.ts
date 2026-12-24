import * as z from 'zod';

import {
    ApplicationDTOSchema,
    ApplicationQuotaBytesSchema,
} from '../../../../../domain/schemas/application/application.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const ChangeApplicationQuotaByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
    })
    .meta({
        id: 'ChangeApplicationQuotaByIdPathParamsSchema',
        description: 'Path parameters for changing an application quota by ID',
    });

export const ChangeApplicationQuotaByIdRequestBodySchema = z
    .object({
        newQuota: ApplicationQuotaBytesSchema,
    })
    .meta({
        id: 'ChangeApplicationQuotaByIdRequestBodySchema',
        description: 'The new quota in bytes. Use a decimal string for exact large values.',
    });

export const ChangeApplicationQuotaByIdResponseSchema = ApplicationDTOSchema.meta({
    id: 'ChangeApplicationQuotaByIdResponseSchema',
    description: 'The application after its quota has been changed',
});
