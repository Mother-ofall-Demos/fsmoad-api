export const RESPONSE_CATEGORY = {
    ACCESS: 'access',
    OPERATIONAL: 'operational',
    AUDIT: 'audit',
} as const;

export type ResponseCategory = (typeof RESPONSE_CATEGORY)[keyof typeof RESPONSE_CATEGORY];
