import { FILE_CONTENT_ROUTES } from '../../../domain/constants/file.constants.ts';
import type { File } from '../../../domain/entities/file/file.entity.ts';
import {
    type FileDTOData,
    FileDTOSchema,
    FileNameForWriteSchema,
    FileNamespaceForWriteSchema,
} from '../../../domain/schemas/file/file.schema.ts';
import { WorkspaceSlugForWriteSchema } from '../../../domain/schemas/workspace/workspace.schema.ts';
import { toWorkspaceDTO } from '../workspace/workspace.dto.ts';

export type FileDTO = FileDTOData;

function toContentPaths(file: File, workspaceSlug: string | undefined) {
    const hasFullPath =
        file.isAvailable() &&
        WorkspaceSlugForWriteSchema.safeParse(workspaceSlug).success &&
        FileNameForWriteSchema.safeParse(file.name.value).success &&
        FileNamespaceForWriteSchema.safeParse(file.namespace.value).success;
    const parameters: Record<string, string> = {
        ':workspaceSlug': workspaceSlug ?? '',
        ':namespace': file.namespace.value,
        ':fileName': file.name.value,
        ':extension': file.extension.value,
    };
    const renderPath = (template: string) =>
        template.replaceAll(/:\w+/g, (parameter) => encodeURIComponent(parameters[parameter]!));

    // A filename alone can identify several files in different namespaces.
    return Object.fromEntries(
        Object.entries(FILE_CONTENT_ROUTES).map(([version, { prefix, full }]) => [
            version,
            {
                full: hasFullPath ? renderPath(`${prefix}${full}`) : null,
                workspace: null,
            },
        ])
    );
}

export function toFileDTO(file: File, workspaceSlug = file.workspace?.slug.value): FileDTO {
    return FileDTOSchema.parse({
        id: file.id.value,
        name: file.name.value,
        namespace: file.namespace.value,
        mimeType: file.mimeType.value,
        extension: file.extension.value,
        metadata: file.metadata.value,
        sizeBytes: file.sizeBytes.value.toString(),
        status: file.status.value,
        rowVersion: file.rowVersion.value.toString(),
        createdAt: file.createdAt,
        updatedAt: file.updatedAt,
        deletedAt: file.deletedAt ?? null,
        retentionUntil: file.retentionUntil ?? null,
        purgedAt: file.purgedAt ?? null,
        workspace: file.workspace === null ? null : toWorkspaceDTO(file.workspace),
        contentPaths: toContentPaths(file, workspaceSlug),
    });
}
