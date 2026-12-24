export const REQUEST_LOG_STATISTICS_INTERVAL = {
    MINUTE: 'minute',
    HOUR: 'hour',
    DAY: 'day',
} as const;

export type RequestLogStatisticsInterval =
    (typeof REQUEST_LOG_STATISTICS_INTERVAL)[keyof typeof REQUEST_LOG_STATISTICS_INTERVAL];
