import type { z } from 'zod';

import type { Application } from '../../../domain/entities/application/application.entity.ts';
import { ApplicationDTOSchema } from '../../../domain/schemas/application/application.schema.ts';

export type ApplicationDTO = z.output<typeof ApplicationDTOSchema>;

export function toApplicationDTO(application: Application): ApplicationDTO {
    return ApplicationDTOSchema.parse({
        id: application.id.value,
        name: application.name.value,
        status: application.status.value,
        quotaBytes: application.quotaBytes.value.toString(),
        usedBytes: application.usedBytes.value.toString(),
        reservedBytes: application.reservedBytes.value.toString(),
        createdAt: application.createdAt.toISOString(),
        updatedAt: application.updatedAt.toISOString(),
    });
}
