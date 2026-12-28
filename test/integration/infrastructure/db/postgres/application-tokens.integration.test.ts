import { ForeignKeyConstraintError, Model, QueryTypes } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { ApplicationToken } from '../../../../../src/domain/entities/application/application-token.entity.ts';
import {
    ApplicationTokenAlreadyExistsError,
    ApplicationTokenKeyPrefixAlreadyExistsError,
} from '../../../../../src/domain/errors/application-token.errors.ts';
import { EntityNotFoundError } from '../../../../../src/domain/errors/domain.error.ts';
import { failure } from '../../../../../src/domain/shared/result.shared.ts';
import { Id } from '../../../../../src/domain/value-objects/application/id.vo.ts';
import { KeyHash } from '../../../../../src/domain/value-objects/application/key-hash.vo.ts';
import { KeyPrefix } from '../../../../../src/domain/value-objects/application/key-prefix.vo.ts';
import { Name } from '../../../../../src/domain/value-objects/application/name.vo.ts';
import {
    down as undoApplications,
    up as migrateApplications,
} from '../../../../../src/infrastructure/db/migrations/0001-applications.ts';
import {
    down as undoTokens,
    up as migrateTokens,
} from '../../../../../src/infrastructure/db/migrations/0002-application-tokens.ts';
import { DEMO_APPLICATIONS } from '../../../../../src/infrastructure/db/seed-data/applications.seed-data.ts';
import {
    down as undoApplicationSeed,
    up as seedApplications,
} from '../../../../../src/infrastructure/db/seeders/20261107215724-demo-applications.ts';
import {
    down as undoTokenSeed,
    up as seedTokens,
} from '../../../../../src/infrastructure/db/seeders/20261108120000-demo-application-tokens.ts';
import { APPLICATION_TOKENS_TABLE } from '../../../../../src/infrastructure/db/tables.ts';
import { createIntegrationApp } from '../../../../helpers/database/integration-app.helper.ts';
import { createApplicationToken } from '../../../../helpers/factories/application-token.helper.ts';

describe('application tokens in PostgreSQL', () => {
    test('enforces the parent relation, scoped CRUD, binary credentials, rollback, and seed/migration undo', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            throughMigration: '0002-application-tokens.ts',
        });
        const database = app.diContainer.cradle.dbInstance;
        const qi = database.getQueryInterface();
        await seedApplications(qi);
        const {
            applicationTokensRepository: repository,
            applicationTokenModel: model,
            applicationModel,
            applicationsRepository,
            applicationTokenMapper,
            applicationMapper,
            applicationTokenService,
            idGenerator,
            utcDateService,
            dbTransaction,
        } = app.diContainer.cradle;
        const applicationId = Id.from(DEMO_APPLICATIONS[0].id);
        const otherApplicationId = Id.from(DEMO_APPLICATIONS[1].id);
        const application = await applicationsRepository.findById(applicationId);
        expect(application).not.toBeNull();
        const credential = applicationTokenService.generate();
        const token = ApplicationToken.create(
            {
                applicationId,
                name: Name.from('Live token'),
                keyPrefix: KeyPrefix.from(credential.keyPrefix),
                keyHash: KeyHash.from(credential.keyHash),
                expiresAt: new Date(Date.now() + 86_400_000),
            },
            { idGenerator, utcDateService }
        );

        // ACT
        const inserted = await repository.insert(applicationId, token);
        // ASSERT
        const expected = applicationTokenMapper.toPersistence(token);
        expect(applicationTokenMapper.toPersistence(inserted)).toEqual(expected);
        expect(applicationTokenService.validate(credential.token, inserted.keyHash.value)).toBe(
            true
        );
        expect(inserted.application).toEqual(application);
        expect(applicationTokenMapper.toDTO(inserted)).not.toHaveProperty('keyHash');
        expect(await repository.findById(otherApplicationId, token.id)).toBeNull();
        const foundByPrefix = await repository.findByKeyPrefix(token.keyPrefix);
        expect(foundByPrefix?.applicationId.value).toBe(applicationId.value);
        const applicationPage = await repository.getAll(applicationId);
        const otherApplicationPage = await repository.getAll(otherApplicationId);
        expect(applicationPage.pagination.totalRecords).toBe(1);
        expect(otherApplicationPage.pagination.totalRecords).toBe(0);

        const parent = await applicationModel.findByPk(applicationId.value, {
            include: [{ association: 'tokens' }],
        });
        expect(parent?.get('tokens')).toHaveLength(1);
        const child = await model.findByPk(token.id.value, {
            include: [{ association: 'application' }],
        });
        const associated = child?.get('application');
        if (!(associated instanceof Model)) throw new Error('Missing associated application');
        expect(associated.get({ plain: true })).toEqual(
            applicationMapper.toPersistence(application!)
        );
        await expect(
            applicationModel.destroy({ where: { id: applicationId.value } })
        ).rejects.toBeInstanceOf(ForeignKeyConstraintError);

        await expect(repository.insert(applicationId, token)).rejects.toBeInstanceOf(
            ApplicationTokenAlreadyExistsError
        );
        const collision = createApplicationToken({
            id: idGenerator.generate(),
            applicationId: applicationId.value,
            keyPrefix: token.keyPrefix.value,
        });
        await expect(repository.insert(applicationId, collision)).rejects.toBeInstanceOf(
            ApplicationTokenKeyPrefixAlreadyExistsError
        );
        const missingParent = Id.generate(idGenerator);
        const orphan = createApplicationToken({
            id: idGenerator.generate(),
            applicationId: missingParent.value,
        });
        await expect(repository.insert(missingParent, orphan)).rejects.toThrow(
            new EntityNotFoundError('Application', missingParent.value)
        );

        for (const values of [
            { name: '' },
            { keyPrefix: 'G'.repeat(16) },
            { keyHash: Buffer.alloc(31) },
        ]) {
            await expect(
                model.update(values, { where: { id: token.id.value }, silent: true })
            ).rejects.toThrow();
        }
        const forged = createApplicationToken({
            id: token.id.value,
            applicationId: otherApplicationId.value,
        });
        await expect(repository.updateName(otherApplicationId, forged)).rejects.toBeInstanceOf(
            EntityNotFoundError
        );
        await expect(repository.delete(otherApplicationId, token.id)).rejects.toBeInstanceOf(
            EntityNotFoundError
        );

        const changed = createApplicationToken({
            id: token.id.value,
            applicationId: applicationId.value,
            name: 'Renamed token',
            keyPrefix: 'f'.repeat(16),
            keyHash: Buffer.alloc(32),
            createdAt: new Date('2000-01-01T00:00:00Z'),
            expiresAt: null,
            revokedAt: utcDateService.now(),
            lastUsedAt: utcDateService.now(),
        });
        const updated = await repository.updateName(applicationId, changed);
        expect(applicationTokenMapper.toPersistence(updated)).toEqual({
            ...expected,
            name: changed.name.value,
        });
        const revoked = await repository.revoke(applicationId, changed);
        expect(applicationTokenMapper.toPersistence(revoked)).toEqual({
            ...expected,
            name: changed.name.value,
            revokedAt: changed.revokedAt,
        });
        // A second writer read the token before the first revocation committed.
        token.revoke({ utcDateService: { now: () => new Date('2030-01-01T00:00:00Z') } });
        const repeated = await repository.revoke(applicationId, token);
        expect(applicationTokenMapper.toPersistence(repeated)).toEqual(
            applicationTokenMapper.toPersistence(revoked)
        );

        const rolledBack = createApplicationToken({
            id: idGenerator.generate(),
            applicationId: applicationId.value,
            keyPrefix: 'f'.repeat(16),
        });
        await dbTransaction.execute(async (dependencies) => {
            await dependencies.applicationTokensRepository.insert(applicationId, rolledBack);
            expect(
                await dependencies.applicationTokensRepository.findById(
                    applicationId,
                    rolledBack.id
                )
            ).not.toBeNull();
            return failure('abort');
        });
        expect(await repository.findById(applicationId, rolledBack.id)).toBeNull();
        await repository.delete(applicationId, token.id);
        expect(await repository.findById(applicationId, token.id)).toBeNull();

        await seedTokens(qi);
        expect(await model.count()).toBe(3);
        for (const row of await model.findAll()) {
            expect(Buffer.isBuffer(row.keyHash)).toBe(true);
            expect(row.revokedAt).not.toBeNull();
            expect(row.expiresAt?.getTime()).toBeLessThanOrEqual(Date.now());
        }
        await undoTokenSeed(qi);
        expect(await model.count()).toBe(0);
        await undoApplicationSeed(qi);
        expect(await applicationModel.count()).toBe(0);
        await undoTokens(qi);
        const [result] = await database.query<{ present: string | null }>(
            'SELECT to_regclass($table)::text AS "present"',
            { bind: { table: APPLICATION_TOKENS_TABLE }, type: QueryTypes.SELECT }
        );
        expect(result?.present).toBeNull();
        await undoApplications(qi);
        await migrateApplications(qi);
        await migrateTokens(qi);
    }, 30_000);
});
