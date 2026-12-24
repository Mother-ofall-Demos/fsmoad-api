export interface DiskSpaceSnapshot {
    /** Bytes available to this process, excluding filesystem blocks reserved for the OS. */
    availableBytes: bigint;
    /** Existing regular-file bytes under the configured storage root. */
    usedBytes: bigint;
}

/** Physical capacity is supplied by an adapter, independently of the system quota policy. */
export interface DiskSpacePort {
    /** Full filesystem capacity, including occupied and OS-reserved blocks, in bytes. */
    getTotalDiskSpace(): Promise<bigint>;
    /** Current free space available to this process, in bytes. */
    getAvailableDiskSpace(): Promise<bigint>;
    getSpace(): Promise<DiskSpaceSnapshot>;
}
