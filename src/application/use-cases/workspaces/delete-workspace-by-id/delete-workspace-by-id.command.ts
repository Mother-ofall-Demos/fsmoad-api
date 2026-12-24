export interface DeleteWorkspaceByIdCommand {
    applicationId: string;
    workspaceId: string;
    force: boolean;
    moveFilesTo: string | null;
    autoConfigureConflictedFilenames: boolean;
}
