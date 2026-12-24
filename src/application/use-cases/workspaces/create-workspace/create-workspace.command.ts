export interface CreateWorkspaceCommandData {
    applicationId: string;
    title: string;
    description: string;
    name: string | null;
    slug: string | null;
}

export interface CreateWorkspaceCommandSettings {
    autoGenerateSlug: boolean;
    autoGenerateName: boolean;
}

export interface CreateWorkspaceCommand {
    workspaceData: CreateWorkspaceCommandData;
    settings: CreateWorkspaceCommandSettings;
}
