import * as z from 'zod';

import { IdSchema } from '../../../../../../../domain/schemas/id.schema.ts';
import { UsedStorageDTOSchema } from '../../../../../../../domain/schemas/storage/storage.schema.ts';

export const GetApplicationUsedStorageByIdPathParametersSchema = z
    .object({ applicationId: IdSchema })
    .meta({
        id: 'GetApplicationUsedStorageByIdPathParametersSchema',
        description: 'Path parameters for getting application used storage by ID',
    });

export const GetApplicationUsedStorageByIdResponseSchema = UsedStorageDTOSchema.meta({
    id: 'GetApplicationUsedStorageByIdResponseSchema',
    description: 'Persisted used bytes for the requested application, excluding reserved bytes',
});
