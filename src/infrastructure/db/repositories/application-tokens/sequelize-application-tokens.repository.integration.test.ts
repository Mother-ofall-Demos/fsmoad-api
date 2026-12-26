import { randomUUID } from 'node:crypto';

import { describe, expect, test } from 'vitest';

import { createIntegrationApp } from '../../../../../test/helpers/database/integration-app.helper.ts';
import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createApplicationToken } from '../../../../../test/helpers/factories/application-token.helper.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';

describe('application token repository transaction scope in PostgreSQL', () => {
    test('round-trips binary credentials and their parent through the transaction and global repository', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const {
            applicationsRepository,
            applicationTokensRepository,
            applicationTokenService,
            dbTransaction,
        } = app.diContainer.cradle;
        const application = await applicationsRepository.insert(
            createApplication({ id: randomUUID() })
        );
        const credential = applicationTokenService.generate();
        const token = createApplicationToken({
            id: randomUUID(),
            applicationId: application.id.value,
            application,
            keyPrefix: credential.keyPrefix,
            keyHash: credential.keyHash,
        });

        // ACT
        const result = await dbTransaction.execute(async (dependencies) => {
            const stored = await dependencies.applicationTokensRepository.insert(
                application.id,
                token
            );
            expect(
                await dependencies.applicationTokensRepository.findById(application.id, token.id)
            ).toEqual(token);
            expect(await applicationTokensRepository.findById(application.id, token.id)).toBeNull();
            return success(stored);
        });

        // ASSERT
        const stored = await applicationTokensRepository.findById(application.id, token.id);
        const page = await applicationTokensRepository.getAllForAdmin();
        expect({ result, stored, listed: page.data }).toEqual({
            result: success(token),
            stored: token,
            listed: [token],
        });
        expect(applicationTokenService.validate(credential.token, stored!.keyHash.value)).toBe(
            true
        );
    });

    test('rolls back a nested insert while preserving its committed parent', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const {
            applicationsRepository,
            applicationTokensRepository,
            applicationTokenService,
            dbTransaction,
        } = app.diContainer.cradle;
        const application = await applicationsRepository.insert(
            createApplication({ id: randomUUID() })
        );
        const credential = applicationTokenService.generate();
        const token = createApplicationToken({
            id: randomUUID(),
            applicationId: application.id.value,
            application,
            keyPrefix: credential.keyPrefix,
            keyHash: credential.keyHash,
        });

        // ACT
        const result = await dbTransaction.execute(async ({ dbTransaction: nested }) => {
            await nested.execute(async (dependencies) => {
                await dependencies.applicationTokensRepository.insert(application.id, token);
                return success(null);
            });
            return failure('rollback');
        });

        // ASSERT
        expect({
            result,
            token: await applicationTokensRepository.findById(application.id, token.id),
            parent: await applicationsRepository.findById(application.id),
        }).toEqual({ result: failure('rollback'), token: null, parent: application });
    });
});
