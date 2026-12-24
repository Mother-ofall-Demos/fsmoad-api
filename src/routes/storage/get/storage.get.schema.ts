import { StorageDTOSchema } from '../../../domain/schemas/storage/storage.schema.ts';

export const GetApplicationStorageResponseSchema = StorageDTOSchema.meta({
    id: 'GetApplicationStorageResponseSchema',
    description: 'Application quota, used bytes, reserved bytes, and their combined usage',
});
