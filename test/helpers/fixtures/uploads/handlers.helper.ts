import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import { GetAllApplicationUploadsHandler } from '../../../../src/application/use-cases/uploads/get-all-application-uploads/get-all-application-uploads.handler.ts';
import { GetUploadCommittedOffsetHandler } from '../../../../src/application/use-cases/uploads/get-upload-committed-offset/get-upload-committed-offset.handler.ts';
import { GetUploadSessionMetadataHandler } from '../../../../src/application/use-cases/uploads/get-upload-session-metadata/get-upload-session-metadata.handler.ts';
import { createMockUploadSessionsRepository } from '../../repositories/upload-sessions.helper.ts';
import { createHandlerFixture } from '../../shared/handler-fixture.helper.ts';
import { createUploadSessionRepositories } from './dependencies.helper.ts';

export function createUploadLookupFixture<THandler>(
    Handler: new (dependencies: {
        uploadSessionsRepository: ReturnType<typeof createMockUploadSessionsRepository>;
    }) => THandler
) {
    return createHandlerFixture(Handler, {
        uploadSessionsRepository: createMockUploadSessionsRepository(),
    });
}

export function createGetAllApplicationUploadsFixture() {
    return createUploadLookupFixture(GetAllApplicationUploadsHandler);
}

export function createGetUploadCommittedOffsetFixture() {
    return createHandlerFixture(GetUploadCommittedOffsetHandler, createUploadSessionRepositories());
}

export function createGetUploadSessionMetadataFixture() {
    return createHandlerFixture(GetUploadSessionMetadataHandler, {
        ...createUploadSessionRepositories(),
        storageGeneratorService: new StorageGeneratorService(),
    });
}
