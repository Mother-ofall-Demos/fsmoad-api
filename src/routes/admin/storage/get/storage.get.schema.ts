import * as z from 'zod';

import {
    DiskSpaceDTOSchema,
    StorageDTOSchema,
} from '../../../../domain/schemas/storage/storage.schema.ts';

export const GetFullSystemStorageResponseSchema = z
    .object({
        physicalDiskSpace: DiskSpaceDTOSchema,
        measuredAnalytics: StorageDTOSchema,
    })
    .meta({
        id: 'GetFullSystemStorageResponse',
        description: 'Response schema for getting full system storage information',
    });
