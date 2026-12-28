import { QueryTypes, type Sequelize, type Transaction } from 'sequelize';

import type { FileScope } from '../../../../domain/ports/files-repository.port.ts';
import type {
    PendingObjectDeletion,
    PendingObjectDeletionsPort,
} from '../../../../domain/ports/pending-object-deletions.port.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';
import { FILES_TABLE, PENDING_OBJECT_DELETIONS_TABLE } from '../../tables.ts';

export class SequelizePendingObjectDeletions implements PendingObjectDeletionsPort {
    private readonly dbInstance: Sequelize;
    private readonly transaction: Transaction;

    constructor({
        dbInstance,
        dbTransactionContext,
    }: {
        dbInstance: Sequelize;
        dbTransactionContext: DbTransactionContext | null;
    }) {
        if (!dbTransactionContext?.active) {
            throw new Error('Pending object deletions require a transaction');
        }
        this.dbInstance = dbInstance;
        this.transaction = dbTransactionContext.transaction;
    }

    async enqueueWorkspace({ applicationId, workspaceId }: FileScope): Promise<void> {
        await this.dbInstance.query(
            `INSERT INTO "${PENDING_OBJECT_DELETIONS_TABLE}" ("fileId", "objectId")
             SELECT "id", "objectId" FROM "${FILES_TABLE}"
             WHERE "applicationId" = :applicationId AND "workspaceId" = :workspaceId`,
            {
                replacements: {
                    applicationId: applicationId.value,
                    workspaceId: workspaceId.value,
                },
                transaction: this.transaction,
            }
        );
    }

    async nextForUpdate(): Promise<PendingObjectDeletion | null> {
        const [object] = await this.dbInstance.query<PendingObjectDeletion>(
            `SELECT "fileId", "objectId" FROM "${PENDING_OBJECT_DELETIONS_TABLE}"
             WHERE "availableAt" <= CURRENT_TIMESTAMP
             ORDER BY "availableAt", "fileId", "objectId"
             LIMIT 1 FOR UPDATE SKIP LOCKED`,
            { type: QueryTypes.SELECT, transaction: this.transaction }
        );
        return object ?? null;
    }

    async complete(object: PendingObjectDeletion): Promise<void> {
        await this.dbInstance.query(
            `DELETE FROM "${PENDING_OBJECT_DELETIONS_TABLE}"
             WHERE "fileId" = :fileId AND "objectId" = :objectId`,
            { replacements: { ...object }, transaction: this.transaction }
        );
    }

    async defer(object: PendingObjectDeletion): Promise<void> {
        await this.dbInstance.query(
            `UPDATE "${PENDING_OBJECT_DELETIONS_TABLE}"
             SET "availableAt" = CURRENT_TIMESTAMP + INTERVAL '30 seconds'
             WHERE "fileId" = :fileId AND "objectId" = :objectId`,
            { replacements: { ...object }, transaction: this.transaction }
        );
    }
}
