import {
    APPLICATION_DEFAULT_QUOTA_BYTES,
    APPLICATION_DEFAULT_RESERVED_BYTES,
    APPLICATION_DEFAULT_USED_BYTES,
} from '../../constants/application.constants.ts';
import { DomainError } from '../../errors/domain.error.ts';
import type { IdGeneratorPort } from '../../ports/id-generator.port.ts';
import type { UtcDatePort } from '../../ports/utc-date.port.ts';
import { ApplicationCountersSchema } from '../../schemas/application/application.schema.ts';
import type Entity from '../../shared/entity.base.ts';
import { APPLICATION_STATUS } from '../../types/application/status.type.ts';
import { Id } from '../../value-objects/application/id.vo.ts';
import type { Name } from '../../value-objects/application/name.vo.ts';
import { QuotaBytes } from '../../value-objects/application/quota-bytes.vo.ts';
import { ReservedBytes } from '../../value-objects/application/reserved-bytes.vo.ts';
import type { Status } from '../../value-objects/application/status.vo.ts';
import { UsedBytes } from '../../value-objects/application/used-bytes.vo.ts';

export class Application implements Entity {
    private readonly _id: Id;
    private _name: Name;
    private _status: Status;
    private _quotaBytes: QuotaBytes;
    private readonly _usedBytes: UsedBytes;
    private readonly _reservedBytes: ReservedBytes;
    private readonly _createdAt: Date;
    private _updatedAt: Date;

    private constructor(properties: {
        id: Id;
        name: Name;
        status: Status;
        quotaBytes: QuotaBytes;
        usedBytes: UsedBytes;
        reservedBytes: ReservedBytes;
        createdAt: Date;
        updatedAt: Date;
    }) {
        if (
            !ApplicationCountersSchema.safeParse({
                usedBytes: properties.usedBytes.value,
                reservedBytes: properties.reservedBytes.value,
            }).success
        ) {
            throw new DomainError('Invalid application byte counters');
        }
        this._id = properties.id;
        this._name = properties.name;
        this._status = properties.status;
        this._quotaBytes = properties.quotaBytes;
        this._usedBytes = properties.usedBytes;
        this._reservedBytes = properties.reservedBytes;
        this._createdAt = properties.createdAt;
        this._updatedAt = properties.updatedAt;
    }

    static create(
        properties: {
            name: Name;
            status: Status;
            quotaBytes?: QuotaBytes;
        },
        dependencies: { idGenerator: IdGeneratorPort; utcDateService: UtcDatePort }
    ) {
        const now = dependencies.utcDateService.now();
        return new Application({
            id: Id.generate(dependencies.idGenerator),
            ...properties,
            quotaBytes:
                properties.quotaBytes ?? QuotaBytes.from(BigInt(APPLICATION_DEFAULT_QUOTA_BYTES)),
            usedBytes: UsedBytes.from(APPLICATION_DEFAULT_USED_BYTES),
            reservedBytes: ReservedBytes.from(APPLICATION_DEFAULT_RESERVED_BYTES),
            createdAt: now,
            updatedAt: now,
        });
    }

    static from(properties: {
        id: Id;
        name: Name;
        status: Status;
        quotaBytes: QuotaBytes;
        usedBytes: UsedBytes;
        reservedBytes: ReservedBytes;
        createdAt: Date;
        updatedAt: Date;
    }) {
        return new Application(properties);
    }

    get id() {
        return this._id;
    }
    get name() {
        return this._name;
    }
    get status() {
        return this._status;
    }
    get quotaBytes() {
        return this._quotaBytes;
    }
    get usedBytes() {
        return this._usedBytes;
    }
    get reservedBytes() {
        return this._reservedBytes;
    }
    get createdAt() {
        return this._createdAt;
    }
    get updatedAt() {
        return this._updatedAt;
    }

    updateDetails(
        properties: {
            name: Name;
        },
        dependencies: { utcDateService: UtcDatePort }
    ): void {
        this._name = properties.name;
        this._updatedAt = dependencies.utcDateService.now();
    }

    updateStatus(
        properties: {
            status: Status;
        },
        dependencies: { utcDateService: UtcDatePort }
    ): void {
        this._status = properties.status;
        this._updatedAt = dependencies.utcDateService.now();
    }

    changeQuota(
        properties: {
            quotaBytes: QuotaBytes;
        },
        dependencies: { utcDateService: UtcDatePort }
    ): void {
        this._quotaBytes = properties.quotaBytes;
        this._updatedAt = dependencies.utcDateService.now();
    }

    isSuspended() {
        return this._status.value === APPLICATION_STATUS.SUSPENDED;
    }

    isDeleted() {
        return this._status.value === APPLICATION_STATUS.DELETED;
    }
}
