import { UsedStorageDTOSchema } from '../../../../domain/schemas/storage/storage.schema.ts';

export const GetApplicationUsedStorageResponseSchema = UsedStorageDTOSchema.meta({
    id: 'GetApplicationUsedStorageResponseSchema',
    description: 'Used bytes for the authenticated application, excluding reserved bytes',
});
