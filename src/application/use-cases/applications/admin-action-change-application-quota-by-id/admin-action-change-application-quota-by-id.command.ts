export interface AdminActionChangeApplicationQuotaByIdCommand {
    applicationId: string;
    newQuota: bigint; // in bytes
}
