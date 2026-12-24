import { ReservedStorageDTOSchema } from '../../../../../domain/schemas/storage/storage.schema.ts';

export const GetReservedStorageResponseSchema = ReservedStorageDTOSchema.meta({
    id: 'GetReservedStorageResponse',
    description: 'Total reserved bytes across all applications.',
});
