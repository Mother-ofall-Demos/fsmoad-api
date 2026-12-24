// Persisted database names, including unique indexes. Keep existing values stable for migration replay.
export const REQUEST_LOG_CONSTRAINTS = {
    PRIMARY_KEY: 'requestLogsPrimaryKey',
    APPLICATION_ID_FOREIGN_KEY: 'requestLogsApplicationIdForeignKey',
    REQUEST_ID_VALID: 'requestLogsRequestIdValid',
    METHOD_VALID: 'requestLogsMethodValid',
    ACTION_NOT_EMPTY: 'requestLogsActionNotEmpty',
    ENDPOINT_VALID: 'requestLogsEndpointValid',
    DETAILS_VALID: 'requestLogsDetailsValid',
} as const;

export const REQUEST_LOG_INDEXES = {
    APPLICATION_TIMESTAMP_INDEX: 'requestLogsApplicationTimestampIndex',
    TIMESTAMP_INDEX: 'requestLogsTimestampIndex',
    REQUEST_ID_INDEX: 'requestLogsRequestIdIndex',
} as const;
