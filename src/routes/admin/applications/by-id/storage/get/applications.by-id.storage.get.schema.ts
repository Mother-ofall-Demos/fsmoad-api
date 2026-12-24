import * as z from 'zod';

import { IdSchema } from '../../../../../../domain/schemas/id.schema.ts';
import { StorageDTOSchema } from '../../../../../../domain/schemas/storage/storage.schema.ts';

export const GetApplicationStorageByIdPathParametersSchema = z
    .object({ applicationId: IdSchema })
    .meta({
        id: 'GetApplicationStorageByIdPathParametersSchema',
        description: 'Path parameters for getting application storage by ID',
    });

export const GetApplicationStorageByIdResponseSchema = StorageDTOSchema.meta({
    id: 'GetApplicationStorageByIdResponseSchema',
    description: 'Application quota, used bytes, reserved bytes, and their combined usage',
});
