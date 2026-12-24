import * as z from 'zod';

import { STORAGE_GENERATOR_OBJECT_ID_SEPARATOR } from '../../constants/storage-engine/generator.contants.ts';

export const StorageObjectNameSchema = z.string().refine(
    (value) => {
        const parts = value.split(STORAGE_GENERATOR_OBJECT_ID_SEPARATOR);
        return parts.length === 2 && parts.every((part) => z.uuid().safeParse(part).success);
    },
    { message: `Expected format {uuid}${STORAGE_GENERATOR_OBJECT_ID_SEPARATOR}{uuid}` }
);
