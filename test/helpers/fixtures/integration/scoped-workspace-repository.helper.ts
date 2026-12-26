import type { Cradle } from '@fastify/awilix';
import type { WhereOptions } from 'sequelize';

import type { Workspace } from '../../../../src/domain/entities/workspace/workspace.entity.ts';
import type { WorkspaceRecord } from '../../../../src/domain/schemas/workspace/workspace.schema.ts';
import { SequelizeGenericRepository } from '../../../../src/infrastructure/db/shared/sequelize-generic.repository.ts';

export function createScopedWorkspaceRepository({
    workspaceModel,
    workspaceMapper,
}: Pick<Cradle, 'workspaceModel' | 'workspaceMapper'>) {
    class ScopedRepository extends SequelizeGenericRepository<
        Workspace,
        WorkspaceRecord,
        [],
        WhereOptions<WorkspaceRecord>
    > {
        constructor() {
            super(workspaceModel, workspaceMapper, 'id', undefined, {
                where: (scope) => scope,
                assertEntity: (_scope, entity) => {
                    if (!entity.id) throw new Error('Entity ID is required');
                },
            });
        }
    }

    return new ScopedRepository();
}
