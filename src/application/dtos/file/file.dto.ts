import { FILE_CONTENT_ROUTES } from '../../../domain/constants/file.constants.ts';
import type { File } from '../../../domain/entities/file/file.entity.ts';
import { type FileDTOData, FileDTOSchema } from '../../../domain/schemas/file/file.schema.ts';
import { toWorkspaceDTO } from '../workspace/workspace.dto.ts';

export type FileDTO = FileDTOData;

function toContentPaths(file: File, workspaceSlug: string | undefined) {
    const namespace = file.namespace.value;
    const parameters: Record<string, string> = {
        ':workspaceSlug': workspaceSlug ?? '',
        ':namespace': namespace,
        ':fileName': file.name.value,
        ':extension': file.extension.value,
    };
    const renderPath = (template: string) =>
        template.replaceAll(/:\w+/g, (parameter) => encodeURIComponent(parameters[parameter]!));

    // URL parsers normalize dot segments even when percent-encoded.
    const hasNamespacePath = namespace !== '.' && namespace !== '..';
    return Object.fromEntries(
        Object.entries(FILE_CONTENT_ROUTES).map(([version, { prefix, full, workspace }]) => [
            version,
            {
                full:
                    workspaceSlug !== undefined && hasNamespacePath
                        ? renderPath(`${prefix}${full}`)
                        : null,
                workspace: workspaceSlug === undefined ? null : renderPath(`${prefix}${workspace}`),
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
