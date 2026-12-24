import * as z from 'zod';

import { ApplicationTokenDTOSchema } from '../../../../../../../domain/schemas/application/application-token.schema.ts';
import { IdSchema } from '../../../../../../../domain/schemas/id.schema.ts';

export const GetApplicationTokenByIdForApplicationByIdSchema = z
    .object({
        applicationId: IdSchema,
        tokenId: IdSchema,
    })
    .meta({
        id: 'GetApplicationTokenByIdForApplicationById',
        description: 'Schema for getting an application token by ID for a specific application',
    });

export const GetApplicationTokenByIdForApplicationByIdResponseSchema =
    ApplicationTokenDTOSchema.meta({
        id: 'GetApplicationTokenByIdForApplicationByIdResponse',
        description:
            'Response schema for getting an application token by ID for a specific application',
    });
