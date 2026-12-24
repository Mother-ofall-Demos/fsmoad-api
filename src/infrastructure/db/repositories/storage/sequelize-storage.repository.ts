import { literal, type Transaction } from 'sequelize';

import type {
    StorageByteTotals,
    StorageRepositoryPort,
} from '../../../../domain/ports/storage-repository.port.ts';
import type { ApplicationModel } from '../../models/application.sequelize.ts';
import type { DbTransactionContext } from '../../shared/db-transaction-context.ts';

type ByteColumn = 'quotaBytes' | 'usedBytes' | 'reservedBytes';

export class SequelizeStorageRepository implements StorageRepositoryPort {
    private readonly applicationModel: typeof ApplicationModel;
    private readonly transaction?: Transaction;

    constructor({
        applicationModel,
        dbTransactionContext,
    }: {
        applicationModel: typeof ApplicationModel;
        dbTransactionContext?: DbTransactionContext | null;
    }) {
        // Global totals must not inherit application or status filters from a model scope.
        this.applicationModel = applicationModel.unscoped();
        this.transaction = dbTransactionContext?.transaction;
    }

    public async getTotalQuotaBytes(): Promise<bigint> {
        const result = await this.getTotal([{ dbName: 'quotaBytes', name: 'quota' }]);
        return result.quota!;
    }

    public async getTotalUsedQuotaBytes(): Promise<bigint> {
        const result = await this.getTotal([{ dbName: 'usedBytes', name: 'used' }]);
        return result.used!;
    }

    public async getTotalReservedBytes(): Promise<bigint> {
        const result = await this.getTotal([{ dbName: 'reservedBytes', name: 'reserved' }]);
        return result.reserved!;
    }

    public async getTotalBytes(): Promise<StorageByteTotals> {
        const result = await this.getTotal([
            { dbName: 'quotaBytes', name: 'quota' },
            { dbName: 'usedBytes', name: 'used' },
            { dbName: 'reservedBytes', name: 'reserved' },
        ]);

        return {
            quota: result.quota!,
            used: result.used!,
            reserved: result.reserved!,
        };
    }

    private async getTotal(
        columns: { dbName: ByteColumn; name: string }[]
    ): Promise<Record<string, bigint>> {
        const row = await this.applicationModel.findOne({
            attributes: columns.map(({ dbName, name }) => [this.sum(dbName), name]),
            transaction: this.transaction,
            rejectOnEmpty: true,
        });

        const result: Record<string, bigint> = {};
        for (const { name } of columns) {
            result[name] = this.parseTotal(row.get(name));
        }
        return result;
    }

    private sum(column: ByteColumn): ReturnType<typeof literal> {
        const field = this.applicationModel.getAttributes()[column].field;
        // NUMERIC permits totals beyond BIGINT's range; TEXT prevents driver-side Number rounding.
        return literal(`COALESCE(SUM("${field}"::numeric), 0)::text`);
    }

    private parseTotal(value: unknown): bigint {
        if (typeof value !== 'string' || !/^\d+$/.test(value)) {
            throw new Error('Invalid storage byte aggregate');
        }
        return BigInt(value);
    }
}
