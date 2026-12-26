import { Workspace } from '../../../src/domain/entities/workspace/workspace.entity.ts';
import type { WorkspaceRecord } from '../../../src/domain/schemas/workspace/workspace.schema.ts';
import { Id as ApplicationId } from '../../../src/domain/value-objects/application/id.vo.ts';
import { Description } from '../../../src/domain/value-objects/workspace/description.vo.ts';
import { Id } from '../../../src/domain/value-objects/workspace/id.vo.ts';
import { Name } from '../../../src/domain/value-objects/workspace/name.vo.ts';
import { Slug } from '../../../src/domain/value-objects/workspace/slug.vo.ts';
import { Title } from '../../../src/domain/value-objects/workspace/title.vo.ts';

export function createWorkspaceRecord(overrides: Partial<WorkspaceRecord> = {}): WorkspaceRecord {
    return {
        id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88',
        applicationId: 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9',
        title: 'My workspace',
        description: 'A workspace description',
        name: 'my-workspace',
        slug: 'my-workspace',
        createdAt: new Date('2026-11-07T10:00:00Z'),
        updatedAt: new Date('2026-11-08T10:00:00Z'),
        ...overrides,
    };
}

export function createWorkspaceProperties(
    overrides: Partial<WorkspaceRecord> = {}
): Parameters<typeof Workspace.from>[0] {
    const record = createWorkspaceRecord(overrides);
    return {
        id: Id.from(record.id),
        applicationId: ApplicationId.from(record.applicationId),
        title: Title.from(record.title),
        description: Description.from(record.description),
        name: Name.from(record.name),
        slug: Slug.from(record.slug),
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
    };
}

export function createWorkspace(overrides: Partial<WorkspaceRecord> = {}): Workspace {
    return Workspace.from(createWorkspaceProperties(overrides));
}
