export interface StorageGeneratorPort {
    generateObjectId(): string;
    generateFinalSystemObjectId(objectId: string, fileId: string): string;
    generateFileChecksum(file: Buffer): string;
    generateFileStagePartName(partRow: number): string;
    generateFileStagePartObjectId(uploadId: string, partStageName: string): string;
    generateFileMergedName(uploadId: string): string;
}
