import * as z from 'zod';

import {
    ApplicationTokenCreateSchema,
    ApplicationTokenDTOSchema,
    ApplicationTokenSchema,
} from '../../../../../../domain/schemas/application/application-token.schema.ts';
import { IdSchema } from '../../../../../../domain/schemas/id.schema.ts';

export const CreateNewApplicationTokenPathParametersSchema = z
    .object({
        applicationId: IdSchema,
    })
    .meta({
        id: 'CreateNewApplicationTokenPathParametersSchema',
        description: 'Path parameters for creating a new application token',
    });

export const CreateNewApplicationTokenBodySchema = ApplicationTokenCreateSchema.extend({
    expiresAt: z.iso
        .datetime({ offset: true })
        .nullable()
        .optional()
        .meta({ description: 'Expiry instant; omitted or null means no expiration.' }),
}).meta({
    id: 'CreateNewApplicationTokenBodySchema',
    description: 'Body for creating a new application token',
});

export const CreateNewApplicationTokenResponseSchema = z
    .object({
        details: ApplicationTokenDTOSchema,
        token: ApplicationTokenSchema,
    })
    .meta({
        id: 'CreateNewApplicationTokenResponseSchema',
        description: 'Response for creating a new application token',
    });
