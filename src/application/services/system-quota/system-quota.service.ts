import type { DiskSpacePort } from '../../../domain/ports/disk-space.port.ts';
import type {
    SystemQuotaPort,
    SystemQuotaSnapshot,
} from '../../../domain/ports/system-quota.port.ts';
import { type ByteSize, parseByteSize } from '../../../domain/shared/byte-size.ts';

/** System-wide storage policy; tenant quota reservations remain a separate application concern. */
export class SystemQuotaService implements SystemQuotaPort {
    private readonly diskSpaceService: DiskSpacePort;
    private readonly systemQuotaBytes: bigint | null;

    constructor({
        diskSpaceService,
        systemQuotaBytes,
    }: {
        diskSpaceService: DiskSpacePort;
        systemQuotaBytes: bigint | null;
    }) {
        this.diskSpaceService = diskSpaceService;
        this.systemQuotaBytes = systemQuotaBytes;
    }

    /** Read the storage filesystem's entire capacity, independently of the configured quota. */
    public getTotalDiskSpace(): Promise<bigint> {
        return this.diskSpaceService.getTotalDiskSpace();
    }

    /** Read fresh free disk space available to the process, before applying the quota policy. */
    public getAvailableDiskSpace(): Promise<bigint> {
        return this.diskSpaceService.getAvailableDiskSpace();
    }

    public async getQuota(): Promise<SystemQuotaSnapshot> {
        // Never cache capacity: other processes, uploads and deletions can change it at any time.
        // Measurement errors propagate so callers cannot proceed using an assumed capacity.
        const { availableBytes: diskAvailableBytes, usedBytes } =
            await this.diskSpaceService.getSpace();
        const physicalMaximumBytes = usedBytes + diskAvailableBytes;
        const maximumBytes =
            this.systemQuotaBytes === null || this.systemQuotaBytes > physicalMaximumBytes
                ? physicalMaximumBytes
                : this.systemQuotaBytes;
        const availableBytes = maximumBytes > usedBytes ? maximumBytes - usedBytes : 0n;

        return {
            configuredQuotaBytes: this.systemQuotaBytes,
            usedBytes,
            diskAvailableBytes,
            maximumBytes,
            availableBytes,
        };
    }

    /** Check immediately before a storage action; this observation does not reserve any bytes. */
    public async isAvailable(requestedQuota: ByteSize): Promise<boolean> {
        const quota = await this.getQuota();
        return parseByteSize(requestedQuota) <= quota.availableBytes;
    }
}
