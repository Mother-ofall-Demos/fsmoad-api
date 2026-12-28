import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { StorageLockPort } from '../../../../domain/ports/storage-lock.port.ts';
import type { SystemQuotaPort } from '../../../../domain/ports/system-quota.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { QuotaBytes } from '../../../../domain/value-objects/application/quota-bytes.vo.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    REQUESTED_QUOTA_EXCEEDED_AVAILABLE,
} from '../../../responses/applications.responses.ts';
import type { AdminActionChangeApplicationQuotaByIdCommand } from './admin-action-change-application-quota-by-id.command.ts';
import {
    type AdminActionChangeApplicationQuotaByIdResult,
    REQUESTED_QUOTA_LESS_THAN_USED_AND_RESERVED,
} from './admin-action-change-application-quota-by-id.result.ts';
import type { AdminActionChangeApplicationQuotaByIdUseCase } from './admin-action-change-application-quota-by-id.usecase.ts';

interface UpdateApplicationQuotaDependencies {
    storageLock: StorageLockPort;
    applicationsRepository: ApplicationsRepositoryPort;
    systemQuotaService: SystemQuotaPort;
    utcDateService: UtcDatePort;
}

type UpdateApplicationQuotaDbTransaction = DbTransactionPort<UpdateApplicationQuotaDependencies>;

export class AdminActionChangeApplicationQuotaByIdHandler implements AdminActionChangeApplicationQuotaByIdUseCase {
    private readonly dbTransaction: UpdateApplicationQuotaDbTransaction;

    constructor({ dbTransaction }: { dbTransaction: UpdateApplicationQuotaDbTransaction }) {
        this.dbTransaction = dbTransaction;
    }

    async execute(
        command: AdminActionChangeApplicationQuotaByIdCommand
    ): Promise<AdminActionChangeApplicationQuotaByIdResult> {
        const applicationId = Id.from(command.applicationId);
        const requestedQuota = QuotaBytes.from(command.newQuota);

        return this.dbTransaction.execute(
            async ({
                storageLock,
                applicationsRepository,
                systemQuotaService,
                utcDateService,
            }): Promise<AdminActionChangeApplicationQuotaByIdResult> => {
                // Always acquire the global lock before reading totals or taking application-row locks.
                // Locking existing application rows alone cannot protect an initially empty table.
                await storageLock.acquire();
                const allocatedBytes = await applicationsRepository.getAllocatedQuotaBytes();
                const { maximumBytes } = await systemQuotaService.getQuota();

                const application = await applicationsRepository.findByIdForUpdate(applicationId);
                if (!application) {
                    return failure(APPLICATION_NOT_FOUND);
                }

                const applicationUsedBytes =
                    application.usedBytes.value + application.reservedBytes.value;
                if (requestedQuota.value < applicationUsedBytes) {
                    return failure(REQUESTED_QUOTA_LESS_THAN_USED_AND_RESERVED);
                }

                // Replace this application's allocation while retaining every other tenant's charge.
                let otherAllocatedBytes = allocatedBytes - applicationUsedBytes;
                if (application.quotaBytes.value > applicationUsedBytes) {
                    otherAllocatedBytes -= application.quotaBytes.value - applicationUsedBytes;
                }
                const availableBytes =
                    maximumBytes > otherAllocatedBytes ? maximumBytes - otherAllocatedBytes : 0n;
                if (requestedQuota.value > availableBytes) {
                    return failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE);
                }

                // update the application's quota
                application.changeQuota({ quotaBytes: requestedQuota }, { utcDateService });

                try {
                    const updatedApplication =
                        await applicationsRepository.updateQuota(application);
                    return success(toApplicationDTO(updatedApplication));
                } catch (error) {
                    if (error instanceof EntityNotFoundError) {
                        return failure(APPLICATION_NOT_FOUND);
                    }

                    throw error;
                }
            }
        );
    }
}
