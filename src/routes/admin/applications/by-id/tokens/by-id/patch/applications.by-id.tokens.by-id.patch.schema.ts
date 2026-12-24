import * as z from 'zod';

import { ApplicationNameSchema } from '../../../../../../../domain/schemas/application/application.schema.ts';
import { ApplicationTokenDTOSchema } from '../../../../../../../domain/schemas/application/application-token.schema.ts';
import { IdSchema } from '../../../../../../../domain/schemas/id.schema.ts';

export const UpdateApplicationTokenByIdForApplicationByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
        tokenId: IdSchema,
    })
    .meta({
        id: 'UpdateApplicationTokenByIdForApplicationByIdPathParamsSchema',
        description: 'Path parameters for updating an application token by ID',
    });

export const UpdateApplicationTokenByIdForApplicationByIdRequestBodySchema = z
    .object({
        name: ApplicationNameSchema,
    })
    .meta({
        id: 'UpdateApplicationTokenByIdForApplicationByIdRequestBodySchema',
        description: 'Request body for updating only the name of an application token',
    });

export const UpdateApplicationTokenByIdForApplicationByIdResponseSchema =
    ApplicationTokenDTOSchema.meta({
        id: 'UpdateApplicationTokenByIdForApplicationByIdResponseSchema',
        description: 'Public metadata for the updated application token',
    });
