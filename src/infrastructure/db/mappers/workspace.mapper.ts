import { Workspace } from '../../../domain/entities/workspace/workspace.entity.ts';
import {
    type WorkspaceDTOData,
    type WorkspaceRecord,
    WorkspaceSchema,
} from '../../../domain/schemas/workspace/workspace.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';
import { Id as ApplicationId } from '../../../domain/value-objects/application/id.vo.ts';
import { Description } from '../../../domain/value-objects/workspace/description.vo.ts';
import { Id } from '../../../domain/value-objects/workspace/id.vo.ts';
import { Name } from '../../../domain/value-objects/workspace/name.vo.ts';
import { Slug } from '../../../domain/value-objects/workspace/slug.vo.ts';
import { Title } from '../../../domain/value-objects/workspace/title.vo.ts';

export function createWorkspaceMapper(
    toDTO: (workspace: Workspace) => WorkspaceDTOData
): EntityMapper<Workspace, WorkspaceRecord, WorkspaceDTOData> {
    return {
        toDomain(record) {
            const parsed = WorkspaceSchema.parse(record);
            return Workspace.from({
                id: Id.from(parsed.id),
                applicationId: ApplicationId.from(parsed.applicationId),
                title: Title.from(parsed.title),
                description: Description.from(parsed.description),
                name: Name.from(parsed.name),
                slug: Slug.from(parsed.slug),
                createdAt: new Date(parsed.createdAt),
                updatedAt: new Date(parsed.updatedAt),
            });
        },
        toPersistence(workspace) {
            const parsed = WorkspaceSchema.parse({
                id: workspace.id.value,
                applicationId: workspace.applicationId.value,
                title: workspace.title.value,
                description: workspace.description.value,
                name: workspace.name.value,
                slug: workspace.slug.value,
                createdAt: workspace.createdAt,
                updatedAt: workspace.updatedAt,
            });
            return {
                ...parsed,
                createdAt: new Date(parsed.createdAt),
                updatedAt: new Date(parsed.updatedAt),
            };
        },
        toDTO,
    };
}
