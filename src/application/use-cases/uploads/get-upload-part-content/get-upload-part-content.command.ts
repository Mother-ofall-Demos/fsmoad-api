export interface GetUploadPartContentCommand {
    applicationId: string;
    uploadSessionId: string;
    partNumber?: number;
    partId?: string;
}
