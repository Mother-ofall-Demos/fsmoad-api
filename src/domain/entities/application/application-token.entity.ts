import type { IdGeneratorPort } from '../../ports/id-generator.port.ts';
import type { UtcDatePort } from '../../ports/utc-date.port.ts';
import type Entity from '../../shared/entity.base.ts';
import { Id } from '../../value-objects/application/id.vo.ts';
import type { KeyHash } from '../../value-objects/application/key-hash.vo.ts';
import type { KeyPrefix } from '../../value-objects/application/key-prefix.vo.ts';
import type { Name } from '../../value-objects/application/name.vo.ts';
import type { Application } from './application.entity.ts';

export class ApplicationToken implements Entity {
    private readonly _id: Id;
    private readonly _applicationId: Id;
    private readonly _application: Application | null;
    private _name: Name;
    private readonly _keyPrefix: KeyPrefix;
    private readonly _keyHash: KeyHash;
    private readonly _expiresAt: Date | null;
    private _revokedAt: Date | null;
    private readonly _lastUsedAt: Date | null;
    private readonly _createdAt: Date;

    private constructor(properties: {
        id: Id;
        applicationId: Id;
        application?: Application | null;
        name: Name;
        keyPrefix: KeyPrefix;
        keyHash: KeyHash;
        expiresAt: Date | null;
        revokedAt: Date | null;
        lastUsedAt: Date | null;
        createdAt: Date;
    }) {
        this._id = properties.id;
        this._applicationId = properties.applicationId;
        this._application = properties.application ?? null;
        this._name = properties.name;
        this._keyPrefix = properties.keyPrefix;
        this._keyHash = properties.keyHash;
        this._expiresAt = properties.expiresAt;
        this._revokedAt = properties.revokedAt;
        this._lastUsedAt = properties.lastUsedAt;
        this._createdAt = properties.createdAt;
    }

    static create(
        properties: {
            applicationId: Id;
            name: Name;
            keyPrefix: KeyPrefix;
            keyHash: KeyHash;
            expiresAt: Date | null;
        },
        dependencies: { idGenerator: IdGeneratorPort; utcDateService: UtcDatePort }
    ) {
        return new ApplicationToken({
            id: Id.from(dependencies.idGenerator.generate()),
            ...properties,
            revokedAt: null,
            lastUsedAt: null,
            createdAt: dependencies.utcDateService.now(),
        });
    }

    static from(properties: {
        id: Id;
        applicationId: Id;
        application?: Application | null;
        name: Name;
        keyPrefix: KeyPrefix;
        keyHash: KeyHash;
        expiresAt: Date | null;
        revokedAt: Date | null;
        lastUsedAt: Date | null;
        createdAt: Date;
    }) {
        return new ApplicationToken(properties);
    }

    get id() {
        return this._id;
    }

    get applicationId() {
        return this._applicationId;
    }

    get application() {
        return this._application;
    }

    get name() {
        return this._name;
    }

    get keyPrefix() {
        return this._keyPrefix;
    }

    get keyHash() {
        return this._keyHash;
    }

    /** Null means the token does not expire; revocation and application status still apply. */
    get expiresAt() {
        return this._expiresAt;
    }

    get revokedAt() {
        return this._revokedAt;
    }

    get lastUsedAt() {
        return this._lastUsedAt;
    }

    get createdAt() {
        return this._createdAt;
    }

    updateDetails(properties: { name: Name }): void {
        this._name = properties.name;
    }

    revoke(dependencies: { utcDateService: UtcDatePort }): void {
        this._revokedAt ??= dependencies.utcDateService.now();
    }
}
