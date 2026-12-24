import type { ByteSize } from '../shared/byte-size.ts';

export interface SystemQuotaSnapshot {
    /** null means that only the filesystem's available capacity limits storage. */
    configuredQuotaBytes: bigint | null;
    usedBytes: bigint;
    diskAvailableBytes: bigint;
    /** Effective total capacity: the configured cap, bounded by usage plus current disk space. */
    maximumBytes: bigint;
    /** Additional bytes that fit both the remaining quota and current disk space. */
    availableBytes: bigint;
}

export interface SystemQuotaPort {
    /** Physical filesystem capacity, including occupied space, in bytes. */
    getTotalDiskSpace(): Promise<bigint>;
    /** Physical free space available to this process, in bytes. */
    getAvailableDiskSpace(): Promise<bigint>;
    getQuota(): Promise<SystemQuotaSnapshot>;
    isAvailable(requestedQuota: ByteSize): Promise<boolean>;
}
