import type { Cradle } from '@fastify/awilix';
import { asFunction, type AwilixContainer, Lifetime } from 'awilix';

export function registerDatabaseModels(container: AwilixContainer<Cradle>): void {
    container.register({
        responseLogModel: asFunction(
            ({ integrations }: Cradle) => integrations.databases.data.models.responseLog,
            { lifetime: Lifetime.SINGLETON }
        ),
        applicationModel: asFunction(
            ({ integrations }: Cradle) => integrations.databases.data.models.application,
            { lifetime: Lifetime.SINGLETON }
        ),
        applicationTokenModel: asFunction(
            ({ integrations }: Cradle) => integrations.databases.data.models.applicationToken,
            { lifetime: Lifetime.SINGLETON }
        ),
        requestLogModel: asFunction(
            ({ integrations }: Cradle) => integrations.databases.data.models.requestLog,
            { lifetime: Lifetime.SINGLETON }
        ),
        workspaceModel: asFunction(
            ({ integrations }: Cradle) => integrations.databases.data.models.workspace,
            { lifetime: Lifetime.SINGLETON }
        ),
        fileModel: asFunction(
            ({ integrations }: Cradle) => integrations.databases.data.models.file,
            {
                lifetime: Lifetime.SINGLETON,
            }
        ),
        uploadSessionModel: asFunction(
            ({ integrations }: Cradle) => integrations.databases.data.models.uploadSession,
            { lifetime: Lifetime.SINGLETON }
        ),
        uploadSessionFileChunkModel: asFunction(
            ({ integrations }: Cradle) => integrations.databases.data.models.uploadSessionFileChunk,
            { lifetime: Lifetime.SINGLETON }
        ),
    });
}
