export interface UpdateWorkspaceByIdCommand {
    applicationId: string;
    workspaceId: string;
    title: string;
    description: string;
    name: string;
    slug: string;
}
