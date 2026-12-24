export interface StorageByteTotals {
    quota: bigint;
    used: bigint;
    reserved: bigint;
}

/** Global application accounting, including active, suspended, and deleted applications. */
export interface StorageRepositoryPort {
    getTotalQuotaBytes(): Promise<bigint>;
    getTotalUsedQuotaBytes(): Promise<bigint>;
    getTotalReservedBytes(): Promise<bigint>;
    /** All three totals from a single database snapshot; empty storage returns zero counters. */
    getTotalBytes(): Promise<StorageByteTotals>;
}
