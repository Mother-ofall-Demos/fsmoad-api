// Persisted database names, including unique indexes. Keep existing values stable for migration replay.
export const RESPONSE_LOG_CONSTRAINTS = {
    PRIMARY_KEY: 'responseLogsPrimaryKey',
    APPLICATION_ID_FOREIGN_KEY: 'responseLogsApplicationIdForeignKey',
    WORKSPACE_ID_FOREIGN_KEY: 'responseLogsWorkspaceIdForeignKey',
    FILE_ID_FOREIGN_KEY: 'responseLogsFileIdForeignKey',
    WORKSPACE_APPLICATION_FOREIGN_KEY: 'responseLogsWorkspaceApplicationForeignKey',
    FILE_APPLICATION_FOREIGN_KEY: 'responseLogsFileApplicationForeignKey',
    REQUEST_ID_VALID: 'responseLogsRequestIdValid',
    METHOD_VALID: 'responseLogsMethodValid',
    ENDPOINT_VALID: 'responseLogsEndpointValid',
    LEVEL_VALID: 'responseLogsLevelValid',
    STATUS_CODE_VALID: 'responseLogsStatusCodeValid',
    RESPONSE_TIME_VALID: 'responseLogsResponseTimeValid',
    CONTENT_LENGTH_VALID: 'responseLogsContentLengthValid',
    CONTENT_TYPE_NOT_EMPTY: 'responseLogsContentTypeNotEmpty',
    MESSAGE_NOT_EMPTY: 'responseLogsMessageNotEmpty',
} as const;

export const RESPONSE_LOG_INDEXES = {
    APPLICATION_TIMESTAMP_INDEX: 'responseLogsApplicationTimestampIndex',
    WORKSPACE_TIMESTAMP_INDEX: 'responseLogsWorkspaceTimestampIndex',
    FILE_TIMESTAMP_INDEX: 'responseLogsFileTimestampIndex',
    TIMESTAMP_INDEX: 'responseLogsTimestampIndex',
    REQUEST_ID_INDEX: 'responseLogsRequestIdIndex',
} as const;
