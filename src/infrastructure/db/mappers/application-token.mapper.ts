import type { Application } from '../../../domain/entities/application/application.entity.ts';
import { ApplicationToken } from '../../../domain/entities/application/application-token.entity.ts';
import {
    type ApplicationRecord,
    ApplicationSchema,
} from '../../../domain/schemas/application/application.schema.ts';
import {
    type ApplicationTokenDTOData,
    type ApplicationTokenRecord,
    ApplicationTokenRecordSchema,
} from '../../../domain/schemas/application/application-token.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';
import { Id } from '../../../domain/value-objects/application/id.vo.ts';
import { KeyHash } from '../../../domain/value-objects/application/key-hash.vo.ts';
import { KeyPrefix } from '../../../domain/value-objects/application/key-prefix.vo.ts';
import { Name } from '../../../domain/value-objects/application/name.vo.ts';

const ApplicationTokenWithApplicationRecordSchema = ApplicationTokenRecordSchema.extend({
    application: ApplicationSchema.nullish(),
}).refine(
    (record) => record.application == null || record.applicationId === record.application.id,
    { message: 'Application token belongs to a different application' }
);

/** Bootstrap injects the DTO projection; DB infrastructure depends only on domain contracts. */
export function createApplicationTokenMapper(
    toDTO: (token: ApplicationToken) => ApplicationTokenDTOData,
    applicationMapper: EntityMapper<Application, ApplicationRecord>
): EntityMapper<ApplicationToken, ApplicationTokenRecord, ApplicationTokenDTOData> {
    return {
        toDomain(record) {
            const parsed = ApplicationTokenWithApplicationRecordSchema.parse(record);
            return ApplicationToken.from({
                id: Id.from(parsed.id),
                applicationId: Id.from(parsed.applicationId),
                application:
                    parsed.application == null
                        ? null
                        : applicationMapper.toDomain(parsed.application),
                name: Name.from(parsed.name),
                keyPrefix: KeyPrefix.from(parsed.keyPrefix),
                keyHash: KeyHash.from(parsed.keyHash),
                expiresAt: parsed.expiresAt === null ? null : new Date(parsed.expiresAt),
                revokedAt: parsed.revokedAt === null ? null : new Date(parsed.revokedAt),
                lastUsedAt: parsed.lastUsedAt === null ? null : new Date(parsed.lastUsedAt),
                createdAt: new Date(parsed.createdAt),
            });
        },
        toPersistence(token) {
            return ApplicationTokenRecordSchema.parse({
                id: token.id.value,
                applicationId: token.applicationId.value,
                name: token.name.value,
                keyPrefix: token.keyPrefix.value,
                keyHash: token.keyHash.value,
                expiresAt: token.expiresAt === null ? null : new Date(token.expiresAt),
                revokedAt: token.revokedAt === null ? null : new Date(token.revokedAt),
                lastUsedAt: token.lastUsedAt === null ? null : new Date(token.lastUsedAt),
                createdAt: new Date(token.createdAt),
            });
        },
        toDTO,
    };
}
