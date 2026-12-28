import type { UploadSession } from '../../domain/entities/upload-session/session.entity.ts';
import type { StorageGeneratorPort } from '../../domain/ports/storage/generator.port.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../domain/ports/upload-session-file-chunks-repository.port.ts';
import { MAX_PAGE_LIMIT } from '../../domain/schemas/pagination.schema.ts';
import { plannedPartPage, uploadPartCount } from './upload-part-plan.ts';

/**
 * Retrieves a page of upload parts for an upload session.
 *
 * When parts-on-demand is disabled, returns all stored parts for the requested
 * page. When enabled, retrieves the stored range for the page and fills the
 * remaining entries with planned parts generated from the upload session.
 *
 * @param repository Repository used to retrieve stored upload parts.
 * @param upload Upload session containing the total size and parts mode.
 * @param page One-based page number to retrieve.
 * @param generator Storage generator used to plan and generate on-demand parts.
 * @returns A page of upload parts for the requested upload session.
 */
export async function getUploadPartPage(
    repository: UploadSessionFileChunksRepositoryPort,
    upload: UploadSession,
    page: number,
    generator: StorageGeneratorPort
) {
    if (!upload.partsOnDemand.value) {
        return repository.getAll(upload.id, {
            page,
            limit: MAX_PAGE_LIMIT,
            order: [{ field: 'partSign', direction: 'ASC' }],
        });
    }

    const offset = (page - 1) * MAX_PAGE_LIMIT;
    const stored =
        offset < uploadPartCount(upload.totalSizeBytes.value)
            ? await repository.getPartRange(upload.id, offset + 1, MAX_PAGE_LIMIT)
            : [];

    return plannedPartPage(upload, page, generator, stored);
}
