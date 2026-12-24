export const OPENAPI_TAGS = {
    SYSTEM: 'System',
    HEALTH: 'health',
    ADMIN: 'Admin',
    LOGS: 'Auditing',
    APPLICATIONS: 'Applications',
    APPLICATION_TOKENS: 'Tokens',
    STORAGE: 'Storage',
    WORKSPACES: 'Workspaces',
    FILES: 'Files',
    UPLOADS: 'Uploads',
} as const;

export type OpenApiTags = (typeof OPENAPI_TAGS)[keyof typeof OPENAPI_TAGS];
