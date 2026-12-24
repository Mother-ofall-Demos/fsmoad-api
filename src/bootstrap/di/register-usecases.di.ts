import type { Cradle } from '@fastify/awilix';
import { asClass, type AwilixContainer, Lifetime } from 'awilix';

import { AdminActionCreateTokenForApplicationByIdHandler } from '../../application/use-cases/application-tokens/admin-action-create-token-for-application-by-id/admin-action-create-token-for-application-by-id.handler.ts';
import { AdminActionDeleteTokenByIdForApplicationByIdHandler } from '../../application/use-cases/application-tokens/admin-action-delete-token-by-id-for-application-by-id/admin-action-delete-token-by-id-for-application-by-id.handler.ts';
import { AdminActionGetAllTokensHandler } from '../../application/use-cases/application-tokens/admin-action-get-all-tokens/admin-action-get-all-tokens.handler.ts';
import { AdminActionGetAllTokensForApplicationByIdHandler } from '../../application/use-cases/application-tokens/admin-action-get-all-tokens-for-application-by-id/admin-action-get-all-tokens-for-application-by-id.handler.ts';
import { AdminActionGetTokenByIdForApplicationByIdHandler } from '../../application/use-cases/application-tokens/admin-action-get-token-by-id-for-application-by-id/admin-action-get-token-by-id-for-application-by-id.handler.ts';
import { AdminActionRevokeTokenByIdForApplicationByIdHandler } from '../../application/use-cases/application-tokens/admin-action-revoke-token-by-id-for-application-by-id/admin-action-revoke-token-by-id-for-application-by-id.handler.ts';
import { AdminActionUpdateTokenByIdForApplicationByIdHandler } from '../../application/use-cases/application-tokens/admin-action-update-token-by-id-for-application-by-id/admin-action-update-token-by-id-for-application-by-id.handler.ts';
import { AdminActionChangeApplicationQuotaByIdHandler } from '../../application/use-cases/applications/admin-action-change-application-quota-by-id/admin-action-change-application-quota-by-id.handler.ts';
import { AdminActionCreateApplicationHandler } from '../../application/use-cases/applications/admin-action-create-application/admin-action-create-application.handler.ts';
import { AdminActionDeleteApplicationByIdHandler } from '../../application/use-cases/applications/admin-action-delete-application-by-id/admin-action-delete-application-by-id.handler.ts';
import { AdminActionGetAllApplicationsHandler } from '../../application/use-cases/applications/admin-action-get-all-applications/admin-action-get-all-applications.handler.ts';
import { AdminActionGetApplicationByIdHandler } from '../../application/use-cases/applications/admin-action-get-application-by-id/admin-action-get-application-by-id.handler.ts';
import { AdminActionUpdateApplicationByIdHandler } from '../../application/use-cases/applications/admin-action-update-application-by-id/admin-action-update-application-by-id.handler.ts';
import { AdminActionUpdateApplicationStatusByIdHandler } from '../../application/use-cases/applications/admin-action-update-application-status-by-id/admin-action-update-application-status-by-id.handler.ts';
import { GetApplicationQuotaStorageByIdHandler } from '../../application/use-cases/applications/get-application-quota-storage-by-id/get-application-quota-storage-by-id.handler.ts';
import { GetApplicationReservedStorageByIdHandler } from '../../application/use-cases/applications/get-application-reserved-storage-by-id/get-application-reserved-storage-by-id.handler.ts';
import { GetApplicationStorageByIdHandler } from '../../application/use-cases/applications/get-application-storage-by-id/get-application-storage-by-id.handler.ts';
import { GetApplicationUsedStorageByIdHandler } from '../../application/use-cases/applications/get-application-used-storage-by-id/get-application-used-storage-by-id.handler.ts';
import { CreateRequestLogHandler } from '../../application/use-cases/auditing/create-request-log/create-request-log.handler.ts';
import { CreateResponseLogHandler } from '../../application/use-cases/auditing/create-response-log/create-response-log.handler.ts';
import { GetAllRequestLogsHandler } from '../../application/use-cases/auditing/get-all-request-logs/get-all-request-logs.handler.ts';
import { GetAllResponseLogsHandler } from '../../application/use-cases/auditing/get-all-response-logs/get-all-response-logs.handler.ts';
import { GetLogStatisticsHandler } from '../../application/use-cases/auditing/get-log-statistics/get-log-statistics.handler.ts';
import { GetRequestLogByIdHandler } from '../../application/use-cases/auditing/get-request-log-by-id/get-request-log-by-id.handler.ts';
import { GetRequestLogStatisticsHandler } from '../../application/use-cases/auditing/get-request-log-statistics/get-request-log-statistics.handler.ts';
import { GetResponseLogByIdHandler } from '../../application/use-cases/auditing/get-response-log-by-id/get-response-log-by-id.handler.ts';
import { GetResponseLogStatisticsHandler } from '../../application/use-cases/auditing/get-response-log-statistics/get-response-log-statistics.handler.ts';
import { DeleteFileByIdHandler } from '../../application/use-cases/files/delete-file-by-id/delete-file-by-id.handler.ts';
import { GetAllApplicationFilesHandler } from '../../application/use-cases/files/get-all-application-files/get-all-application-files.handler.ts';
import { GetFileByIdHandler } from '../../application/use-cases/files/get-file-by-id/get-file-by-id.handler.ts';
import { GetFileByIdContentHandler } from '../../application/use-cases/files/get-file-by-id-content/get-file-by-id-content.handler.ts';
import { GetFileByIdContentHeadersHandler } from '../../application/use-cases/files/get-file-by-id-content-headers/get-file-by-id-content-headers.handler.ts';
import { GetFileContentByWorkspacePathHandler } from '../../application/use-cases/files/get-file-content-by-workspace-path/get-file-content-by-workspace-path.handler.ts';
import { GetFileContentByWorkspaceSlugHandler } from '../../application/use-cases/files/get-file-content-by-workspace-slug/get-file-content-by-workspace-slug.handler.ts';
import { RestoreSoftDeletedFileByIdHandler } from '../../application/use-cases/files/restore-soft-deleted-file-by-id/restore-soft-deleted-file-by-id.handler.ts';
import { UpdateFileByIdHandler } from '../../application/use-cases/files/update-file-by-id/update-file-by-id.handler.ts';
import { UpdateFileWorkspaceHandler } from '../../application/use-cases/files/update-file-workspace/update-file-workspace.handler.ts';
import { UploadSimpleFileHandler } from '../../application/use-cases/files/upload-simple-file/upload-simple-file.handler.ts';
import { AdminActionGetQuotaStorageHandler } from '../../application/use-cases/storage/admin-action-get-quota-storage/admin-action-get-quota-storage.handler.ts';
import { AdminActionGetReservedStorageHandler } from '../../application/use-cases/storage/admin-action-get-reserved-storage/admin-action-get-reserved-storage.handler.ts';
import { AdminActionGetTotalStorageHandler } from '../../application/use-cases/storage/admin-action-get-total-storage/admin-action-get-total-storage.handler.ts';
import { AdminActionGetUsedStorageHandler } from '../../application/use-cases/storage/admin-action-get-used-storage/admin-action-get-used-storage.handler.ts';
import { CancelUploadSessionHandler } from '../../application/use-cases/uploads/cancel-upload-session/cancel-upload-session.handler.ts';
import { CompleteUploadSessionHandler } from '../../application/use-cases/uploads/complete-upload-session/complete-upload-session.handler.ts';
import { CreateUploadSessionHandler } from '../../application/use-cases/uploads/create-upload-session/create-upload-session.handler.ts';
import { GetAllApplicationUploadsHandler } from '../../application/use-cases/uploads/get-all-application-uploads/get-all-application-uploads.handler.ts';
import { GetUploadCommittedOffsetHandler } from '../../application/use-cases/uploads/get-upload-committed-offset/get-upload-committed-offset.handler.ts';
import { GetUploadPartContentHandler } from '../../application/use-cases/uploads/get-upload-part-content/get-upload-part-content.handler.ts';
import { GetUploadSessionMetadataHandler } from '../../application/use-cases/uploads/get-upload-session-metadata/get-upload-session-metadata.handler.ts';
import { UploadSessionPartFileChunkUploadHandler } from '../../application/use-cases/uploads/upload-session-part-file-chunk-upload/upload-session-part-file-chunk-upload.handler.ts';
import { CreateWorkspaceHandler } from '../../application/use-cases/workspaces/create-workspace/create-workspace.handler.ts';
import { DeleteWorkspaceByIdHandler } from '../../application/use-cases/workspaces/delete-workspace-by-id/delete-workspace-by-id.handler.ts';
import { GetAllWorkspacesHandler } from '../../application/use-cases/workspaces/get-all-workspaces/get-all-workspaces.handler.ts';
import { GetWorkspaceByIdHandler } from '../../application/use-cases/workspaces/get-workspace-by-id/get-workspace-by-id.handler.ts';
import { GetWorkspaceNameExistsHandler } from '../../application/use-cases/workspaces/get-workspace-name-exists/get-workspace-name-exists.handler.ts';
import { GetWorkspaceSlugExistsHandler } from '../../application/use-cases/workspaces/get-workspace-slug-exists/get-workspace-slug-exists.handler.ts';
import { UpdateWorkspaceByIdHandler } from '../../application/use-cases/workspaces/update-workspace-by-id/update-workspace-by-id.handler.ts';
import { UpdateWorkspaceNameHandler } from '../../application/use-cases/workspaces/update-workspace-name/update-workspace-name.handler.ts';
import { UpdateWorkspaceSlugHandler } from '../../application/use-cases/workspaces/update-workspace-slug/update-workspace-slug.handler.ts';

export function registerUseCases(container: AwilixContainer<Cradle>): void {
    container.register({
        // ADMIN ACTIONS - APPLICATIONS
        adminActionCreateApplicationHandler: asClass(AdminActionCreateApplicationHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionDeleteApplicationByIdHandler: asClass(AdminActionDeleteApplicationByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionGetAllApplicationsHandler: asClass(AdminActionGetAllApplicationsHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionGetApplicationByIdHandler: asClass(AdminActionGetApplicationByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getApplicationQuotaStorageByIdHandler: asClass(GetApplicationQuotaStorageByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getApplicationReservedStorageByIdHandler: asClass(
            GetApplicationReservedStorageByIdHandler,
            { lifetime: Lifetime.SCOPED }
        ),
        getApplicationStorageByIdHandler: asClass(GetApplicationStorageByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getApplicationUsedStorageByIdHandler: asClass(GetApplicationUsedStorageByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionUpdateApplicationByIdHandler: asClass(AdminActionUpdateApplicationByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionUpdateApplicationStatusByIdHandler: asClass(
            AdminActionUpdateApplicationStatusByIdHandler,
            {
                lifetime: Lifetime.SCOPED,
            }
        ),
        adminActionChangeApplicationQuotaByIdHandler: asClass(
            AdminActionChangeApplicationQuotaByIdHandler,
            {
                lifetime: Lifetime.SCOPED,
            }
        ),

        // ADMIN ACTIONS - APPLICATION TOKENS
        adminActionRevokeApplicationTokenByIdForApplicationByIdHandler: asClass(
            AdminActionRevokeTokenByIdForApplicationByIdHandler,
            {
                lifetime: Lifetime.SCOPED,
            }
        ),
        adminActionDeleteApplicationTokenByIdForApplicationByIdHandler: asClass(
            AdminActionDeleteTokenByIdForApplicationByIdHandler,
            {
                lifetime: Lifetime.SCOPED,
            }
        ),
        adminActionGetAllApplicationTokensHandler: asClass(AdminActionGetAllTokensHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionCreateTokenForApplicationByIdHandler: asClass(
            AdminActionCreateTokenForApplicationByIdHandler,
            {
                lifetime: Lifetime.SCOPED,
            }
        ),
        adminActionGetAllApplicationTokensForApplicationByIdHandler: asClass(
            AdminActionGetAllTokensForApplicationByIdHandler,
            {
                lifetime: Lifetime.SCOPED,
            }
        ),
        adminActionGetApplicationTokenByIdForApplicationByIdHandler: asClass(
            AdminActionGetTokenByIdForApplicationByIdHandler,
            {
                lifetime: Lifetime.SCOPED,
            }
        ),
        adminActionUpdateApplicationTokenByIdForApplicationByIdHandler: asClass(
            AdminActionUpdateTokenByIdForApplicationByIdHandler,
            {
                lifetime: Lifetime.SCOPED,
            }
        ),

        // ADMIN ACTIONS - STORAGE
        adminActionGetQuotaStorageHandler: asClass(AdminActionGetQuotaStorageHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionGetReservedStorageHandler: asClass(AdminActionGetReservedStorageHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionGetTotalStorageHandler: asClass(AdminActionGetTotalStorageHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        adminActionGetUsedStorageHandler: asClass(AdminActionGetUsedStorageHandler, {
            lifetime: Lifetime.SCOPED,
        }),

        // WORKSPACES
        createWorkspaceHandler: asClass(CreateWorkspaceHandler, { lifetime: Lifetime.SCOPED }),
        getAllWorkspacesHandler: asClass(GetAllWorkspacesHandler, { lifetime: Lifetime.SCOPED }),
        getWorkspaceByIdHandler: asClass(GetWorkspaceByIdHandler, { lifetime: Lifetime.SCOPED }),
        deleteWorkspaceByIdHandler: asClass(DeleteWorkspaceByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        updateWorkspaceByIdHandler: asClass(UpdateWorkspaceByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        updateWorkspaceNameHandler: asClass(UpdateWorkspaceNameHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        updateWorkspaceSlugHandler: asClass(UpdateWorkspaceSlugHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getWorkspaceSlugExistsHandler: asClass(GetWorkspaceSlugExistsHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getWorkspaceNameExistsHandler: asClass(GetWorkspaceNameExistsHandler, {
            lifetime: Lifetime.SCOPED,
        }),

        // FILES
        uploadSimpleFileHandler: asClass(UploadSimpleFileHandler, { lifetime: Lifetime.SCOPED }),
        getAllApplicationFilesHandler: asClass(GetAllApplicationFilesHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getFileByIdHandler: asClass(GetFileByIdHandler, { lifetime: Lifetime.SCOPED }),
        getFileByIdContentHandler: asClass(GetFileByIdContentHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getFileContentByWorkspacePathHandler: asClass(GetFileContentByWorkspacePathHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getFileContentByWorkspaceSlugHandler: asClass(GetFileContentByWorkspaceSlugHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getFileByIdContentHeadersHandler: asClass(GetFileByIdContentHeadersHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        updateFileByIdHandler: asClass(UpdateFileByIdHandler, { lifetime: Lifetime.SCOPED }),
        deleteFileByIdHandler: asClass(DeleteFileByIdHandler, { lifetime: Lifetime.SCOPED }),
        updateFileWorkspaceHandler: asClass(UpdateFileWorkspaceHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        restoreSoftDeletedFileByIdHandler: asClass(RestoreSoftDeletedFileByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),

        // FILE UPLOAD SESSIONS
        getAllApplicationUploadsHandler: asClass(GetAllApplicationUploadsHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        createUploadSessionHandler: asClass(CreateUploadSessionHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        completeUploadSessionHandler: asClass(CompleteUploadSessionHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        cancelUploadSessionHandler: asClass(CancelUploadSessionHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getUploadSessionMetadataHandler: asClass(GetUploadSessionMetadataHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getUploadCommittedOffsetHandler: asClass(GetUploadCommittedOffsetHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getUploadPartContentHandler: asClass(GetUploadPartContentHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        uploadSessionPartFileChunkUploadHandler: asClass(UploadSessionPartFileChunkUploadHandler, {
            lifetime: Lifetime.SCOPED,
        }),

        // ADMIN ACTIONS - AUDITING
        getLogStatisticsHandler: asClass(GetLogStatisticsHandler, { lifetime: Lifetime.SCOPED }),
        createRequestLogHandler: asClass(CreateRequestLogHandler, { lifetime: Lifetime.SCOPED }),
        createResponseLogHandler: asClass(CreateResponseLogHandler, { lifetime: Lifetime.SCOPED }),
        getAllRequestLogsHandler: asClass(GetAllRequestLogsHandler, { lifetime: Lifetime.SCOPED }),
        getRequestLogStatisticsHandler: asClass(GetRequestLogStatisticsHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getAllResponseLogsHandler: asClass(GetAllResponseLogsHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getRequestLogByIdHandler: asClass(GetRequestLogByIdHandler, { lifetime: Lifetime.SCOPED }),
        getResponseLogByIdHandler: asClass(GetResponseLogByIdHandler, {
            lifetime: Lifetime.SCOPED,
        }),
        getResponseLogStatisticsHandler: asClass(GetResponseLogStatisticsHandler, {
            lifetime: Lifetime.SCOPED,
        }),
    });
}
