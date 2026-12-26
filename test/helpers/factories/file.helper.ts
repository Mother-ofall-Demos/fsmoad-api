import { File } from '../../../src/domain/entities/file/file.entity.ts';
import type { Workspace } from '../../../src/domain/entities/workspace/workspace.entity.ts';
import { FILE_STATUS, type FileStatus } from '../../../src/domain/types/file/status.type.ts';
import { Id as ApplicationId } from '../../../src/domain/value-objects/application/id.vo.ts';
import { Checksum } from '../../../src/domain/value-objects/file/checksum.vo.ts';
import { Id } from '../../../src/domain/value-objects/file/id.vo.ts';
import { Metadata } from '../../../src/domain/value-objects/file/metadata.vo.ts';
import { ObjectId } from '../../../src/domain/value-objects/file/object-id.vo.ts';
import { RowVersion } from '../../../src/domain/value-objects/file/row-version.vo.ts';
import { SearchTerm } from '../../../src/domain/value-objects/file/search-term.vo.ts';
import { SizeBytes } from '../../../src/domain/value-objects/file/size-bytes.vo.ts';
import { Status } from '../../../src/domain/value-objects/file/status.vo.ts';
import { Id as WorkspaceId } from '../../../src/domain/value-objects/workspace/id.vo.ts';
import { createFileContentProperties, createFileContentRecord } from './file-content.helper.ts';

interface FileOverrides {
    id?: string;
    applicationId?: string;
    workspaceId?: string;
    workspace?: Workspace | null;
    checksum?: string;
    metadata?: string;
    createdAt?: Date;
    updatedAt?: Date;
    searchTerm?: string;
    objectId?: string;
    name?: string;
    namespace?: string;
    mimeType?: string;
    extension?: string;
    sizeBytes?: bigint;
    status?: FileStatus;
    rowVersion?: bigint;
    deletedAt?: Date | null;
    retentionUntil?: Date | null;
    purgedAt?: Date | null;
}

export function createFileProperties(
    overrides: FileOverrides = {}
): Parameters<typeof File.from>[0] {
    const content = createFileContentRecord(overrides);
    const properties = createFileContentProperties(content);
    const { name, namespace, mimeType, extension } = properties;

    return {
        id: Id.from(overrides.id ?? 'c4a5d97b-7b50-46df-9889-c8f5fc17cc80'),
        applicationId: ApplicationId.from(
            overrides.applicationId ?? 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9'
        ),
        workspaceId: WorkspaceId.from(
            overrides.workspaceId ?? 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88'
        ),
        objectId: ObjectId.from(overrides.objectId ?? 'c4a5d97b-7b50-46df-9889-c8f5fc17cc81'),
        ...properties,
        checksum: Checksum.from(overrides.checksum ?? 'a'.repeat(64)),
        metadata: Metadata.from(overrides.metadata ?? JSON.stringify(content.metadata)),
        sizeBytes: SizeBytes.from(overrides.sizeBytes ?? 9_007_199_254_740_993n),
        status: Status.from(overrides.status ?? FILE_STATUS.READY),
        rowVersion: RowVersion.from(overrides.rowVersion ?? 9_007_199_254_740_995n),
        createdAt: overrides.createdAt ?? new Date('2026-11-10T10:00:00.000Z'),
        updatedAt: overrides.updatedAt ?? new Date('2026-11-11T10:00:00.000Z'),
        deletedAt: overrides.deletedAt ?? null,
        retentionUntil: overrides.retentionUntil ?? null,
        purgedAt: overrides.purgedAt ?? null,
        searchTerm:
            overrides.searchTerm === undefined
                ? SearchTerm.generate(name, namespace, mimeType, extension)
                : SearchTerm.from(overrides.searchTerm),
        workspace: overrides.workspace ?? null,
    };
}

export function createFile(overrides: FileOverrides = {}): File {
    return File.from(createFileProperties(overrides));
}
