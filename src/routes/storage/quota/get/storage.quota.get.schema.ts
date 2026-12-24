import { QuotaStorageDTOSchema } from '../../../../domain/schemas/storage/storage.schema.ts';

export const GetApplicationQuotaStorageResponseSchema = QuotaStorageDTOSchema.meta({
    id: 'GetApplicationQuotaStorageResponseSchema',
    description: 'Assigned quota bytes for the authenticated application',
});
