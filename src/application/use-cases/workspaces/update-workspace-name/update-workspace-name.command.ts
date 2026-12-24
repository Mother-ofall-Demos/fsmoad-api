export interface UpdateWorkspaceNameCommand {
    applicationId: string;
    workspaceId: string;
    name: string;
    autoConfigure: boolean;
}
