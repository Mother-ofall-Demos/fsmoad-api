import type { ApplicationToken } from '../../../domain/entities/application/application-token.entity.ts';
import {
    type ApplicationTokenDTOData,
    ApplicationTokenDTOSchema,
} from '../../../domain/schemas/application/application-token.schema.ts';
import { toApplicationDTO } from '../application/application.dto.ts';

export type ApplicationTokenDTO = ApplicationTokenDTOData;

export function toApplicationTokenDTO(token: ApplicationToken): ApplicationTokenDTO {
    return ApplicationTokenDTOSchema.parse({
        id: token.id.value,
        application: token.application === null ? null : toApplicationDTO(token.application),
        name: token.name.value,
        keyPrefix: token.keyPrefix.value,
        expiresAt: token.expiresAt?.toISOString() ?? null,
        revokedAt: token.revokedAt?.toISOString() ?? null,
        lastUsedAt: token.lastUsedAt?.toISOString() ?? null,
        createdAt: token.createdAt.toISOString(),
    });
}
