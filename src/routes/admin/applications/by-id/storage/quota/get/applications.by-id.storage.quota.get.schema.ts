import * as z from 'zod';

import { IdSchema } from '../../../../../../../domain/schemas/id.schema.ts';
import { QuotaStorageDTOSchema } from '../../../../../../../domain/schemas/storage/storage.schema.ts';

export const GetApplicationQuotaStorageByIdPathParametersSchema = z
    .object({ applicationId: IdSchema })
    .meta({
        id: 'GetApplicationQuotaStorageByIdPathParametersSchema',
        description: 'Path parameters for getting application quota by ID',
    });

export const GetApplicationQuotaStorageByIdResponseSchema = QuotaStorageDTOSchema.meta({
    id: 'GetApplicationQuotaStorageByIdResponseSchema',
    description: 'Assigned quota bytes for the requested application',
});
