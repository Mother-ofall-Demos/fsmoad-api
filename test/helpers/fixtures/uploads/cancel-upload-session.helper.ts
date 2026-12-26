import { CancelUploadSessionHandler } from '../../../../src/application/use-cases/uploads/cancel-upload-session/cancel-upload-session.handler.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import {
    createUploadSession,
    createUploadSessionRecord,
} from '../../factories/upload-session.helper.ts';
import { createMockLocalStorageEngineService } from '../../services/local-storage-engine.helper.ts';
import { createUploadTransactionDependencies } from './dependencies.helper.ts';

const { id: uploadSessionId, applicationId } = createUploadSessionRecord();

export function createCancelUploadSessionFixture(
    upload = createUploadSession({ totalSizeBytes: '3' })
) {
    const { repositories } = createUploadTransactionDependencies(upload, applicationId);
    const events: string[] = [];
    const dbTransaction = createMockDbTransaction(repositories, events);
    const storage = createMockLocalStorageEngineService();
    const handler = new CancelUploadSessionHandler({
        dbTransaction,
        storageHandlerService: storage,
    });
    return { handler, ...repositories, repositories, dbTransaction, storage, upload, events };
}

export { applicationId, uploadSessionId };
