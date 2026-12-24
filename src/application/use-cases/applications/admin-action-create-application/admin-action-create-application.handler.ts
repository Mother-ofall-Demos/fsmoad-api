import { APPLICATION_DEFAULT_QUOTA_BYTES } from '../../../../domain/constants/application.constants.ts';
import { Application } from '../../../../domain/entities/application/application.entity.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { StorageLockPort } from '../../../../domain/ports/storage-lock.port.ts';
import type { SystemQuotaPort } from '../../../../domain/ports/system-quota.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { ApplicationCreateSchema } from '../../../../domain/schemas/application/application.schema.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Name } from '../../../../domain/value-objects/application/name.vo.ts';
import { QuotaBytes } from '../../../../domain/value-objects/application/quota-bytes.vo.ts';
import { Status } from '../../../../domain/value-objects/application/status.vo.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';
import { REQUESTED_QUOTA_EXCEEDED_AVAILABLE } from '../../../responses/applications.responses.ts';
import type { AdminActionCreateApplicationCommand } from './admin-action-create-application.command.ts';
import { type AdminActionCreateApplicationResult } from './admin-action-create-application.result.ts';
import type { AdminActionCreateApplicationUseCase } from './admin-action-create-application.usecase.ts';

interface CreateApplicationDependencies {
    storageLock: StorageLockPort;
    applicationsRepository: ApplicationsRepositoryPort;
    systemQuotaService: SystemQuotaPort;
    idGenerator: IdGeneratorPort;
    utcDateService: UtcDatePort;
}

type CreateApplicationDbTransaction = DbTransactionPort<CreateApplicationDependencies>;

export class AdminActionCreateApplicationHandler implements AdminActionCreateApplicationUseCase {
    private readonly dbTransaction: CreateApplicationDbTransaction;

    constructor({ dbTransaction }: { dbTransaction: CreateApplicationDbTransaction }) {
        this.dbTransaction = dbTransaction;
    }

    public async execute(
        command: AdminActionCreateApplicationCommand
    ): Promise<AdminActionCreateApplicationResult> {
        // Validate before starting a transaction. Resolve the entity's default quota here so the
        // same value is checked, allocated and persisted even when the command omits quotaBytes.
        const input = ApplicationCreateSchema.parse(command);
        const requestedQuota = QuotaBytes.from(input.quotaBytes ?? APPLICATION_DEFAULT_QUOTA_BYTES);

        return this.dbTransaction.execute(
            async ({
                storageLock,
                applicationsRepository,
                systemQuotaService,
                idGenerator,
                utcDateService,
            }): Promise<AdminActionCreateApplicationResult> => {
                // Always acquire the global lock before reading totals or taking application-row locks.
                // Locking existing application rows alone cannot protect an initially empty table.
                await storageLock.acquire();
                const allocatedBytes = await applicationsRepository.getAllocatedQuotaBytes();
                const { maximumBytes } = await systemQuotaService.getQuota();
                // maximumBytes already combines the configured cap with current usage + disk space.
                // Subtract assigned quotas once; subtracting them from free disk would charge used files twice.
                const availableBytes =
                    maximumBytes > allocatedBytes ? maximumBytes - allocatedBytes : 0n;
                if (requestedQuota.value > availableBytes) {
                    return failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE);
                }

                const application = Application.create(
                    {
                        name: Name.from(input.name),
                        status: Status.from(input.status),
                        quotaBytes: requestedQuota,
                    },
                    { idGenerator, utcDateService }
                );
                const persisted = await applicationsRepository.insert(application);

                // The insert is the durable allocation; no separate in-memory reservation can get stranded.
                // dbTransaction returns only after commit/rollback, and PostgreSQL holds the lock until then.
                return success(toApplicationDTO(persisted));
            }
        );
    }
}
