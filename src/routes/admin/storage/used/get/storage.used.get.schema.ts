import { UsedStorageDTOSchema } from '../../../../../domain/schemas/storage/storage.schema.ts';

export const GetUsedStorageResponseSchema = UsedStorageDTOSchema.meta({
    id: 'GetUsedStorageResponse',
    description: 'Total used bytes across all applications, excluding reserved bytes.',
});
