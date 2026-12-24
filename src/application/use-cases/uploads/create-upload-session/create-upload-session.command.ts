export interface CreateUploadSessionCommand {
    applicationId: string;
    workspaceId: string;
    name: string;
    namespace: string;
    mimeType: string;
    totalSizeBytes: bigint;
    metadata: Record<string, unknown>;
    autoConfigName: boolean;
}
