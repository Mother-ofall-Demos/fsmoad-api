import { Application } from '../../../domain/entities/application/application.entity.ts';
import {
    type ApplicationDTOData,
    type ApplicationRecord,
    ApplicationSchema,
} from '../../../domain/schemas/application/application.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';
import { Id } from '../../../domain/value-objects/application/id.vo.ts';
import { Name } from '../../../domain/value-objects/application/name.vo.ts';
import { QuotaBytes } from '../../../domain/value-objects/application/quota-bytes.vo.ts';
import { ReservedBytes } from '../../../domain/value-objects/application/reserved-bytes.vo.ts';
import { Status } from '../../../domain/value-objects/application/status.vo.ts';
import { UsedBytes } from '../../../domain/value-objects/application/used-bytes.vo.ts';

/** Bootstrap supplies the application projection, preserving the DB → domain dependency boundary. */
export function createApplicationMapper(
    toDTO: (application: Application) => ApplicationDTOData
): EntityMapper<Application, ApplicationRecord, ApplicationDTOData> {
    return {
        toDomain(record) {
            const parsed = ApplicationSchema.parse(record);
            return Application.from({
                id: Id.from(parsed.id),
                name: Name.from(parsed.name),
                status: Status.from(parsed.status),
                quotaBytes: QuotaBytes.from(parsed.quotaBytes),
                usedBytes: UsedBytes.from(parsed.usedBytes),
                reservedBytes: ReservedBytes.from(parsed.reservedBytes),
                createdAt: new Date(parsed.createdAt),
                updatedAt: new Date(parsed.updatedAt),
            });
        },
        toPersistence(application) {
            const parsed = ApplicationSchema.parse({
                id: application.id.value,
                name: application.name.value,
                status: application.status.value,
                quotaBytes: application.quotaBytes.value,
                usedBytes: application.usedBytes.value,
                reservedBytes: application.reservedBytes.value,
                createdAt: application.createdAt,
                updatedAt: application.updatedAt,
            });
            return {
                ...parsed,
                quotaBytes: parsed.quotaBytes.toString(),
                usedBytes: parsed.usedBytes.toString(),
                reservedBytes: parsed.reservedBytes.toString(),
                createdAt: new Date(parsed.createdAt),
                updatedAt: new Date(parsed.updatedAt),
            };
        },
        toDTO,
    };
}
