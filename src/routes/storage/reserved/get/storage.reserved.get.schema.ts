import { ReservedStorageDTOSchema } from '../../../../domain/schemas/storage/storage.schema.ts';

export const GetApplicationReservedStorageResponseSchema = ReservedStorageDTOSchema.meta({
    id: 'GetApplicationReservedStorageResponseSchema',
    description: 'Reserved bytes for the authenticated application, excluding used bytes',
});
