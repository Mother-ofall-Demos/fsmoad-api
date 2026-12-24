export interface UpdateWorkspaceSlugCommand {
    applicationId: string;
    workspaceId: string;
    slug: string;
    autoConfigure: boolean;
}
