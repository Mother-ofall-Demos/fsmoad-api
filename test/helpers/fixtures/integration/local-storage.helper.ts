import type { TestContext } from 'vitest';

import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import { LocalStorageEngineService } from '../../../../src/infrastructure/storage/local/local-storage-engine.service.ts';
import { createTemporaryDirectory } from '../../filesystem/temporary-directory.helper.ts';

export async function createLocalStorageIntegrationFixture(
    context: Pick<TestContext, 'onTestFinished'>,
    prefix = 'fsmoad-api-storage-'
) {
    const storagePath = await createTemporaryDirectory(context, prefix);
    const storageGeneratorService = new StorageGeneratorService();
    const service = new LocalStorageEngineService({ storagePath, storageGeneratorService });
    return { storagePath, storageGeneratorService, service };
}
