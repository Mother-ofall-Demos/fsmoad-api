import * as z from 'zod';

import { IdSchema } from '../../../../../../../domain/schemas/id.schema.ts';
import { ReservedStorageDTOSchema } from '../../../../../../../domain/schemas/storage/storage.schema.ts';

export const GetApplicationReservedStorageByIdPathParametersSchema = z
    .object({ applicationId: IdSchema })
    .meta({
        id: 'GetApplicationReservedStorageByIdPathParametersSchema',
        description: 'Path parameters for getting application reserved storage by ID',
    });

export const GetApplicationReservedStorageByIdResponseSchema = ReservedStorageDTOSchema.meta({
    id: 'GetApplicationReservedStorageByIdResponseSchema',
    description: 'Persisted reserved bytes for the requested application, excluding used bytes',
});
