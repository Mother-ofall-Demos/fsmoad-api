import { z } from 'zod';

import { HEALTH_STATUS } from '../../domain/types/health/status.type.ts';

const HealthStatusSchema = z.enum(HEALTH_STATUS);
const ComponentHealthSchema = z.object({ status: HealthStatusSchema });

export const HealthResponseSchema = z
    .object({
        status: HealthStatusSchema,
        components: z.object({
            api: ComponentHealthSchema,
            storage: z.object({
                objects: ComponentHealthSchema,
                staging: ComponentHealthSchema,
            }),
            database: ComponentHealthSchema,
        }),
        timestamp: z.iso.datetime(),
    })
    .meta({
        id: 'HealthResponseSchema',
        description: 'API, storage and database status for liveness and readiness checks',
    });
