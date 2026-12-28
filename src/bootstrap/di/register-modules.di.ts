import type { Cradle } from '@fastify/awilix';
import type { AwilixContainer } from 'awilix';
import type { FastifyInstance } from 'fastify';

import { registerDatabaseModels } from './register-database-models.di.ts';
import { registerEntityMappers } from './register-entity-mappers.di.ts';
import { registerInstances } from './register-instances.di.ts';
import { registerIntegrations } from './register-integrations.di.ts';
import { registerObjectDeletions } from './register-object-deletions.di.ts';
import { registerRepositories } from './register-repositories.di.ts';
import { registerServices } from './register-services.di.ts';
import { registerUseCases } from './register-usecases.di.ts';

/** The only adapter-importing composition root. Registrations are explicit and lazy. */
export function registerApplicationModules(
    container: AwilixContainer<Cradle>,
    app: FastifyInstance
): void {
    registerInstances(container, app);
    registerIntegrations(container);
    registerDatabaseModels(container);
    registerServices(container);
    registerEntityMappers(container);
    registerRepositories(container);
    registerUseCases(container);
    registerObjectDeletions(container, app);
}
