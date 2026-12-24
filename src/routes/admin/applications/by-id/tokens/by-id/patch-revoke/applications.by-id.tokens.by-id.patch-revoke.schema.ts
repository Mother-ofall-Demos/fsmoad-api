import * as z from 'zod';

import { ApplicationTokenDTOSchema } from '../../../../../../../domain/schemas/application/application-token.schema.ts';
import { IdSchema } from '../../../../../../../domain/schemas/id.schema.ts';

export const RevokeApplicationTokenByIdForApplicationByIdPathParametersSchema = z
    .object({
        applicationId: IdSchema,
        tokenId: IdSchema,
    })
    .meta({
        id: 'RevokeApplicationTokenByIdForApplicationByIdPathParamsSchema',
        description: 'Path parameters for revoking an application token by ID',
    });

export const RevokeApplicationTokenByIdForApplicationByIdResponseSchema =
    ApplicationTokenDTOSchema.meta({
        id: 'RevokeApplicationTokenByIdForApplicationByIdResponseSchema',
        description: 'Public metadata for the revoked application token',
    });
