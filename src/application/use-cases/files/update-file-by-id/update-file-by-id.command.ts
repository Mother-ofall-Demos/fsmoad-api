export interface UpdateFileByIdCommand {
    applicationId: string;
    fileId: string;
    name?: string;
    namespace?: string;
    metadata?: Record<string, unknown>;
    autoConfigName?: boolean;
}
