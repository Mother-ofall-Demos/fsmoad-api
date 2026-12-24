// Persisted database names, including unique indexes. Keep existing values stable for migration replay.
export const APPLICATION_CONSTRAINTS = {
    PRIMARY_KEY: 'applicationsPrimaryKey',
    STATUS_VALID: 'applicationsStatusValid',
    QUOTA_BYTES_NONNEGATIVE: 'applicationsQuotaBytesNonnegative',
    USED_BYTES_NONNEGATIVE: 'applicationsUsedBytesNonnegative',
    RESERVED_BYTES_NONNEGATIVE: 'applicationsReservedBytesNonnegative',
    NAME_NOT_EMPTY: 'applicationsNameNotEmpty',
    BYTE_COUNTERS_WITHIN_RANGE: 'applicationsByteCountersWithinRange',
} as const;

export const APPLICATION_INDEXES = {
    STATUS_INDEX: 'applicationsStatusIndex',
} as const;
