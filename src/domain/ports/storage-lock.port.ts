/**
 * Serializes storage-capacity decisions across all cooperating requests and processes.
 * Resolve from dbTransaction's callback and acquire before reading allocation totals
 * or locking an application row. The transaction owns release, including on failure.
 */
export interface StorageLockPort {
    acquire(): Promise<void>;
}
