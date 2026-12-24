import { File } from '../../../domain/entities/file/file.entity.ts';
import type { Workspace } from '../../../domain/entities/workspace/workspace.entity.ts';
import {
    type FileDTOData,
    type FileRecord,
    FileSchema,
} from '../../../domain/schemas/file/file.schema.ts';
import {
    type WorkspaceRecord,
    WorkspaceSchema,
} from '../../../domain/schemas/workspace/workspace.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';
import { Id as ApplicationId } from '../../../domain/value-objects/application/id.vo.ts';
import { Checksum } from '../../../domain/value-objects/file/checksum.vo.ts';
import { Extension } from '../../../domain/value-objects/file/extension.vo.ts';
import { Id } from '../../../domain/value-objects/file/id.vo.ts';
import { Metadata } from '../../../domain/value-objects/file/metadata.vo.ts';
import { MimeType } from '../../../domain/value-objects/file/mime-type.vo.ts';
import { Name } from '../../../domain/value-objects/file/name.vo.ts';
import { Namespace } from '../../../domain/value-objects/file/namespace.vo.ts';
import { ObjectId } from '../../../domain/value-objects/file/object-id.vo.ts';
import { RowVersion } from '../../../domain/value-objects/file/row-version.vo.ts';
import { SearchTerm } from '../../../domain/value-objects/file/search-term.vo.ts';
import { SizeBytes } from '../../../domain/value-objects/file/size-bytes.vo.ts';
import { Status } from '../../../domain/value-objects/file/status.vo.ts';
import { Id as WorkspaceId } from '../../../domain/value-objects/workspace/id.vo.ts';

const FileWithWorkspaceRecordSchema = FileSchema.extend({
    workspace: WorkspaceSchema.nullish(),
}).refine(
    ({ applicationId, workspaceId, workspace }) =>
        workspace == null ||
        (workspace.id === workspaceId && workspace.applicationId === applicationId),
    { message: 'File belongs to a different application or workspace' }
);

export function createFileMapper(
    toDTO: (file: File) => FileDTOData,
    workspaceMapper: EntityMapper<Workspace, WorkspaceRecord>
): EntityMapper<File, FileRecord, FileDTOData> {
    return {
        toDomain(record) {
            const parsed = FileWithWorkspaceRecordSchema.parse(record);
            return File.from({
                id: Id.from(parsed.id),
                applicationId: ApplicationId.from(parsed.applicationId),
                workspaceId: WorkspaceId.from(parsed.workspaceId),
                objectId: ObjectId.from(parsed.objectId),
                name: Name.from(parsed.name),
                namespace: Namespace.from(parsed.namespace),
                mimeType: MimeType.from(parsed.mimeType),
                extension: Extension.from(parsed.extension),
                checksum: Checksum.from(parsed.checksum),
                metadata: Metadata.from(JSON.stringify(parsed.metadata)),
                sizeBytes: SizeBytes.from(parsed.sizeBytes),
                status: Status.from(parsed.status),
                rowVersion: RowVersion.from(parsed.rowVersion),
                createdAt: new Date(parsed.createdAt),
                updatedAt: new Date(parsed.updatedAt),
                deletedAt: parsed.deletedAt === null ? null : new Date(parsed.deletedAt),
                retentionUntil:
                    parsed.retentionUntil === null ? null : new Date(parsed.retentionUntil),
                purgedAt: parsed.purgedAt === null ? null : new Date(parsed.purgedAt),
                searchTerm: SearchTerm.from(parsed.searchTerm),
                workspace:
                    parsed.workspace == null ? null : workspaceMapper.toDomain(parsed.workspace),
            });
        },
        toPersistence(file) {
            const record = FileSchema.parse({
                id: file.id.value,
                applicationId: file.applicationId.value,
                workspaceId: file.workspaceId.value,
                objectId: file.objectId.value,
                name: file.name.value,
                namespace: file.namespace.value,
                mimeType: file.mimeType.value,
                extension: file.extension.value,
                checksum: file.checksum.value,
                metadata: file.metadata.value,
                sizeBytes: file.sizeBytes.value,
                status: file.status.value,
                rowVersion: file.rowVersion.value,
                createdAt: file.createdAt,
                updatedAt: file.updatedAt,
                deletedAt: file.deletedAt,
                retentionUntil: file.retentionUntil,
                purgedAt: file.purgedAt,
                searchTerm: file.searchTerm.value,
            });
            return {
                ...record,
                sizeBytes: record.sizeBytes.toString(),
                rowVersion: record.rowVersion.toString(),
            };
        },
        toDTO,
    };
}
