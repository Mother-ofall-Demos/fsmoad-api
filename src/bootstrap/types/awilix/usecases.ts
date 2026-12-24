import type { AdminActionCreateTokenForApplicationByIdUseCase } from '../../../application/use-cases/application-tokens/admin-action-create-token-for-application-by-id/admin-action-create-token-for-application-by-id.usecase.ts';
import type { AdminActionDeleteTokenByIdForApplicationByIdUseCase } from '../../../application/use-cases/application-tokens/admin-action-delete-token-by-id-for-application-by-id/admin-action-delete-token-by-id-for-application-by-id.usecase.ts';
import type { AdminActionGetAllTokensUseCase } from '../../../application/use-cases/application-tokens/admin-action-get-all-tokens/admin-action-get-all-tokens.usecase.ts';
import type { AdminActionGetAllTokensForApplicationByIdUseCase } from '../../../application/use-cases/application-tokens/admin-action-get-all-tokens-for-application-by-id/admin-action-get-all-tokens-for-application-by-id.usecase.ts';
import type { AdminActionGetTokenByIdForApplicationByIdUseCase } from '../../../application/use-cases/application-tokens/admin-action-get-token-by-id-for-application-by-id/admin-action-get-token-by-id-for-application-by-id.usecase.ts';
import type { AdminActionRevokeTokenByIdForApplicationByIdUseCase } from '../../../application/use-cases/application-tokens/admin-action-revoke-token-by-id-for-application-by-id/admin-action-revoke-token-by-id-for-application-by-id.usecase.ts';
import type { AdminActionUpdateTokenByIdForApplicationByIdUseCase } from '../../../application/use-cases/application-tokens/admin-action-update-token-by-id-for-application-by-id/admin-action-update-token-by-id-for-application-by-id.usecase.ts';
import type { AdminActionChangeApplicationQuotaByIdUseCase } from '../../../application/use-cases/applications/admin-action-change-application-quota-by-id/admin-action-change-application-quota-by-id.usecase.ts';
import type { AdminActionCreateApplicationUseCase } from '../../../application/use-cases/applications/admin-action-create-application/admin-action-create-application.usecase.ts';
import type { AdminActionDeleteApplicationByIdUseCase } from '../../../application/use-cases/applications/admin-action-delete-application-by-id/admin-action-delete-application-by-id.usecase.ts';
import type { AdminActionGetAllApplicationsUseCase } from '../../../application/use-cases/applications/admin-action-get-all-applications/admin-action-get-all-applications.usecase.ts';
import type { AdminActionGetApplicationByIdUseCase } from '../../../application/use-cases/applications/admin-action-get-application-by-id/admin-action-get-application-by-id.usecase.ts';
import type { AdminActionUpdateApplicationByIdUseCase } from '../../../application/use-cases/applications/admin-action-update-application-by-id/admin-action-update-application-by-id.usecase.ts';
import type { AdminActionUpdateApplicationStatusByIdUseCase } from '../../../application/use-cases/applications/admin-action-update-application-status-by-id/admin-action-update-application-status-by-id.usecase.ts';
import type { GetApplicationQuotaStorageByIdUseCase } from '../../../application/use-cases/applications/get-application-quota-storage-by-id/get-application-quota-storage-by-id.usecase.ts';
import type { GetApplicationReservedStorageByIdUseCase } from '../../../application/use-cases/applications/get-application-reserved-storage-by-id/get-application-reserved-storage-by-id.usecase.ts';
import type { GetApplicationStorageByIdUseCase } from '../../../application/use-cases/applications/get-application-storage-by-id/get-application-storage-by-id.usecase.ts';
import type { GetApplicationUsedStorageByIdUseCase } from '../../../application/use-cases/applications/get-application-used-storage-by-id/get-application-used-storage-by-id.usecase.ts';
import type { CreateRequestLogUseCase } from '../../../application/use-cases/auditing/create-request-log/create-request-log.usecase.ts';
import type { CreateResponseLogUseCase } from '../../../application/use-cases/auditing/create-response-log/create-response-log.usecase.ts';
import type { GetAllRequestLogsUseCase } from '../../../application/use-cases/auditing/get-all-request-logs/get-all-request-logs.usecase.ts';
import type { GetAllResponseLogsUseCase } from '../../../application/use-cases/auditing/get-all-response-logs/get-all-response-logs.usecase.ts';
import type { GetLogStatisticsUseCase } from '../../../application/use-cases/auditing/get-log-statistics/get-log-statistics.usecase.ts';
import type { GetRequestLogByIdUseCase } from '../../../application/use-cases/auditing/get-request-log-by-id/get-request-log-by-id.usecase.ts';
import type { GetRequestLogStatisticsUseCase } from '../../../application/use-cases/auditing/get-request-log-statistics/get-request-log-statistics.usecase.ts';
import type { GetResponseLogByIdUseCase } from '../../../application/use-cases/auditing/get-response-log-by-id/get-response-log-by-id.usecase.ts';
import type { GetResponseLogStatisticsUseCase } from '../../../application/use-cases/auditing/get-response-log-statistics/get-response-log-statistics.usecase.ts';
import type { DeleteFileByIdUseCase } from '../../../application/use-cases/files/delete-file-by-id/delete-file-by-id.usecase.ts';
import type { GetAllApplicationFilesUseCase } from '../../../application/use-cases/files/get-all-application-files/get-all-application-files.usecase.ts';
import type { GetFileByIdUseCase } from '../../../application/use-cases/files/get-file-by-id/get-file-by-id.usecase.ts';
import type { GetFileByIdContentUseCase } from '../../../application/use-cases/files/get-file-by-id-content/get-file-by-id-content.usecase.ts';
import type { GetFileByIdContentHeadersUseCase } from '../../../application/use-cases/files/get-file-by-id-content-headers/get-file-by-id-content-headers.usecase.ts';
import type { GetFileContentByWorkspacePathUseCase } from '../../../application/use-cases/files/get-file-content-by-workspace-path/get-file-content-by-workspace-path.usecase.ts';
import type { GetFileContentByWorkspaceSlugUseCase } from '../../../application/use-cases/files/get-file-content-by-workspace-slug/get-file-content-by-workspace-slug.usecase.ts';
import type { RestoreSoftDeletedFileByIdUseCase } from '../../../application/use-cases/files/restore-soft-deleted-file-by-id/restore-soft-deleted-file-by-id.usecase.ts';
import type { UpdateFileByIdUseCase } from '../../../application/use-cases/files/update-file-by-id/update-file-by-id.usecase.ts';
import type { UpdateFileWorkspaceUseCase } from '../../../application/use-cases/files/update-file-workspace/update-file-workspace.usecase.ts';
import type { UploadSimpleFileUseCase } from '../../../application/use-cases/files/upload-simple-file/upload-simple-file.usecase.ts';
import type { AdminActionGetQuotaStorageUseCase } from '../../../application/use-cases/storage/admin-action-get-quota-storage/admin-action-get-quota-storage.usecase.ts';
import type { AdminActionGetReservedStorageUseCase } from '../../../application/use-cases/storage/admin-action-get-reserved-storage/admin-action-get-reserved-storage.usecase.ts';
import type { AdminActionGetTotalStorageUseCase } from '../../../application/use-cases/storage/admin-action-get-total-storage/admin-action-get-total-storage.usecase.ts';
import type { AdminActionGetUsedStorageUseCase } from '../../../application/use-cases/storage/admin-action-get-used-storage/admin-action-get-used-storage.usecase.ts';
import type { CancelUploadSessionUseCase } from '../../../application/use-cases/uploads/cancel-upload-session/cancel-upload-session.usecase.ts';
import type { CompleteUploadSessionUseCase } from '../../../application/use-cases/uploads/complete-upload-session/complete-upload-session.usecase.ts';
import type { CreateUploadSessionUseCase } from '../../../application/use-cases/uploads/create-upload-session/create-upload-session.usecase.ts';
import type { GetAllApplicationUploadsUseCase } from '../../../application/use-cases/uploads/get-all-application-uploads/get-all-application-uploads.usecase.ts';
import type { GetUploadCommittedOffsetUseCase } from '../../../application/use-cases/uploads/get-upload-committed-offset/get-upload-committed-offset.usecase.ts';
import type { GetUploadPartContentUseCase } from '../../../application/use-cases/uploads/get-upload-part-content/get-upload-part-content.usecase.ts';
import type { GetUploadSessionMetadataUseCase } from '../../../application/use-cases/uploads/get-upload-session-metadata/get-upload-session-metadata.usecase.ts';
import type { UploadSessionPartFileChunkUploadUseCase } from '../../../application/use-cases/uploads/upload-session-part-file-chunk-upload/upload-session-part-file-chunk-upload.usecase.ts';
import type { CreateWorkspaceUseCase } from '../../../application/use-cases/workspaces/create-workspace/create-workspace.usecase.ts';
import type { DeleteWorkspaceByIdUseCase } from '../../../application/use-cases/workspaces/delete-workspace-by-id/delete-workspace-by-id.usecase.ts';
import type { GetAllWorkspacesUseCase } from '../../../application/use-cases/workspaces/get-all-workspaces/get-all-workspaces.usecase.ts';
import type { GetWorkspaceByIdUseCase } from '../../../application/use-cases/workspaces/get-workspace-by-id/get-workspace-by-id.usecase.ts';
import type { GetWorkspaceNameExistsUseCase } from '../../../application/use-cases/workspaces/get-workspace-name-exists/get-workspace-name-exists.usecase.ts';
import type { GetWorkspaceSlugExistsUseCase } from '../../../application/use-cases/workspaces/get-workspace-slug-exists/get-workspace-slug-exists.usecase.ts';
import type { UpdateWorkspaceByIdUseCase } from '../../../application/use-cases/workspaces/update-workspace-by-id/update-workspace-by-id.usecase.ts';
import type { UpdateWorkspaceNameUseCase } from '../../../application/use-cases/workspaces/update-workspace-name/update-workspace-name.usecase.ts';
import type { UpdateWorkspaceSlugUseCase } from '../../../application/use-cases/workspaces/update-workspace-slug/update-workspace-slug.usecase.ts';

export interface UseCasesCradle {
    adminActionCreateApplicationHandler: AdminActionCreateApplicationUseCase;
    adminActionDeleteApplicationByIdHandler: AdminActionDeleteApplicationByIdUseCase;
    adminActionGetAllApplicationsHandler: AdminActionGetAllApplicationsUseCase;
    adminActionGetApplicationByIdHandler: AdminActionGetApplicationByIdUseCase;
    getApplicationQuotaStorageByIdHandler: GetApplicationQuotaStorageByIdUseCase;
    getApplicationReservedStorageByIdHandler: GetApplicationReservedStorageByIdUseCase;
    getApplicationStorageByIdHandler: GetApplicationStorageByIdUseCase;
    getApplicationUsedStorageByIdHandler: GetApplicationUsedStorageByIdUseCase;
    adminActionUpdateApplicationByIdHandler: AdminActionUpdateApplicationByIdUseCase;
    adminActionUpdateApplicationStatusByIdHandler: AdminActionUpdateApplicationStatusByIdUseCase;
    adminActionChangeApplicationQuotaByIdHandler: AdminActionChangeApplicationQuotaByIdUseCase;

    adminActionCreateTokenForApplicationByIdHandler: AdminActionCreateTokenForApplicationByIdUseCase;
    adminActionDeleteApplicationTokenByIdForApplicationByIdHandler: AdminActionDeleteTokenByIdForApplicationByIdUseCase;
    adminActionGetAllApplicationTokensHandler: AdminActionGetAllTokensUseCase;
    adminActionGetAllApplicationTokensForApplicationByIdHandler: AdminActionGetAllTokensForApplicationByIdUseCase;
    adminActionGetApplicationTokenByIdForApplicationByIdHandler: AdminActionGetTokenByIdForApplicationByIdUseCase;
    adminActionRevokeApplicationTokenByIdForApplicationByIdHandler: AdminActionRevokeTokenByIdForApplicationByIdUseCase;
    adminActionUpdateApplicationTokenByIdForApplicationByIdHandler: AdminActionUpdateTokenByIdForApplicationByIdUseCase;

    adminActionGetTotalStorageHandler: AdminActionGetTotalStorageUseCase;
    adminActionGetUsedStorageHandler: AdminActionGetUsedStorageUseCase;
    adminActionGetReservedStorageHandler: AdminActionGetReservedStorageUseCase;
    adminActionGetQuotaStorageHandler: AdminActionGetQuotaStorageUseCase;

    getAllWorkspacesHandler: GetAllWorkspacesUseCase;
    createWorkspaceHandler: CreateWorkspaceUseCase;
    getWorkspaceByIdHandler: GetWorkspaceByIdUseCase;
    deleteWorkspaceByIdHandler: DeleteWorkspaceByIdUseCase;
    updateWorkspaceByIdHandler: UpdateWorkspaceByIdUseCase;
    updateWorkspaceNameHandler: UpdateWorkspaceNameUseCase;
    updateWorkspaceSlugHandler: UpdateWorkspaceSlugUseCase;
    getWorkspaceSlugExistsHandler: GetWorkspaceSlugExistsUseCase;
    getWorkspaceNameExistsHandler: GetWorkspaceNameExistsUseCase;

    uploadSimpleFileHandler: UploadSimpleFileUseCase;
    getAllApplicationFilesHandler: GetAllApplicationFilesUseCase;
    getFileByIdHandler: GetFileByIdUseCase;
    getFileByIdContentHandler: GetFileByIdContentUseCase;
    getFileContentByWorkspacePathHandler: GetFileContentByWorkspacePathUseCase;
    getFileContentByWorkspaceSlugHandler: GetFileContentByWorkspaceSlugUseCase;
    getFileByIdContentHeadersHandler: GetFileByIdContentHeadersUseCase;
    updateFileByIdHandler: UpdateFileByIdUseCase;
    deleteFileByIdHandler: DeleteFileByIdUseCase;
    updateFileWorkspaceHandler: UpdateFileWorkspaceUseCase;
    restoreSoftDeletedFileByIdHandler: RestoreSoftDeletedFileByIdUseCase;

    getAllApplicationUploadsHandler: GetAllApplicationUploadsUseCase;
    createUploadSessionHandler: CreateUploadSessionUseCase;
    completeUploadSessionHandler: CompleteUploadSessionUseCase;
    cancelUploadSessionHandler: CancelUploadSessionUseCase;
    getUploadSessionMetadataHandler: GetUploadSessionMetadataUseCase;
    getUploadCommittedOffsetHandler: GetUploadCommittedOffsetUseCase;
    getUploadPartContentHandler: GetUploadPartContentUseCase;
    uploadSessionPartFileChunkUploadHandler: UploadSessionPartFileChunkUploadUseCase;

    createRequestLogHandler: CreateRequestLogUseCase;
    createResponseLogHandler: CreateResponseLogUseCase;
    getAllRequestLogsHandler: GetAllRequestLogsUseCase;
    getRequestLogStatisticsHandler: GetRequestLogStatisticsUseCase;
    getLogStatisticsHandler: GetLogStatisticsUseCase;
    getAllResponseLogsHandler: GetAllResponseLogsUseCase;
    getRequestLogByIdHandler: GetRequestLogByIdUseCase;
    getResponseLogByIdHandler: GetResponseLogByIdUseCase;
    getResponseLogStatisticsHandler: GetResponseLogStatisticsUseCase;
}

declare module '@fastify/awilix' {
    interface Cradle extends UseCasesCradle {}
}
