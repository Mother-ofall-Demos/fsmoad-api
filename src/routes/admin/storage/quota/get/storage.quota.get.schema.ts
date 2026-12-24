import { QuotaStorageDTOSchema } from '../../../../../domain/schemas/storage/storage.schema.ts';

export const GetQuotaStorageResponseSchema = QuotaStorageDTOSchema.meta({
    id: 'GetQuotaStorageResponse',
    description: 'Total assigned quota bytes across all applications.',
});
