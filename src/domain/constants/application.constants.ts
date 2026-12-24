export const APPLICATION_ID_REQUEST_PROPERTY = 'applicationId';

export const APPLICATION_DEFAULT_QUOTA_BYTES = 16 * 1024 * 1024 * 1024; // 16 GiB
export const APPLICATION_DEFAULT_USED_BYTES = 0;
export const APPLICATION_DEFAULT_RESERVED_BYTES = 0;

/** v1 byte counters fit PostgreSQL's signed BIGINT range. */
export const APPLICATION_MAX_BYTES = 9_223_372_036_854_775_807n;
