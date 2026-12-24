export const RESPONSE_LEVEL = {
    TRACE: 'trace',
    DEBUG: 'debug',
    INFO: 'info',
    WARN: 'warn',
    ERROR: 'error',
    FATAL: 'fatal',
} as const;

export type ResponseLevel = (typeof RESPONSE_LEVEL)[keyof typeof RESPONSE_LEVEL];
