import { FILES_ROUTE_PREFIX } from '../../domain/constants/file.constants.ts';
import { OPENAPI_TAGS, type OpenApiTags } from './openapi-tags.ts';

export const ROUTE_PREFIXES = {
    ADMIN: '/admin',
    LOGS: '/logs',
    APPLICATIONS: '/applications',
    STORAGE: '/storage',
    WORKSPACES: '/workspaces',
    FILES: FILES_ROUTE_PREFIX,
    UPLOADS: '/uploads',
    HEALTH: '/health',
} as const;

export type RoutePrefixes = keyof typeof ROUTE_PREFIXES;

export const ROUTE_SWAGGER_TAGS: {
    name: OpenApiTags;
    description: string;
}[] = [
    // ROUTE_PREFIXES.FILES
    {
        name: OPENAPI_TAGS.FILES,
        description:
            'Routes related to file management - Simple file uploads support only (max 5MiB) - Supports content serving for all file sizes. It could serve maximum 5MiB files or file chunks of big files.',
    },

    // ROUTE_PREFIXES.UPLOADS
    {
        name: OPENAPI_TAGS.UPLOADS,
        description:
            'Routes related to file uploads - create and manage upload sessions for files more than 5MiB in size.',
    },

    // ROUTE_PREFIXES.WORKSPACES
    {
        name: OPENAPI_TAGS.WORKSPACES,
        description: 'Routes related to application workspaces',
    },

    // ROUTE_PREFIXES.STORAGE
    {
        name: OPENAPI_TAGS.STORAGE,
        description: 'Routes related to storage management',
    },

    // ROUTE_PREFIXES.APPLICATIONS
    {
        name: OPENAPI_TAGS.APPLICATIONS,
        description: 'Routes related to applications management',
    },

    // ROUTE_PREFIXES.ADMIN
    {
        name: OPENAPI_TAGS.ADMIN,
        description: 'Routes related to admin actions and system data management by admins',
    },

    // ROUTE_PREFIXES.HEALTH
    {
        name: OPENAPI_TAGS.HEALTH,
        description: 'API liveness and dependency health checks',
    },

    // ROUTE_PREFIXES.LOGS
    {
        name: OPENAPI_TAGS.LOGS,
        description: 'Routes related to audit logs',
    },

    // NOT IN ROUTE PREFIXES - Tokens
    {
        name: OPENAPI_TAGS.APPLICATION_TOKENS,
        description: 'Routes related to token management',
    },

    // NOT IN ROUTE PREFIXES - System
    {
        name: OPENAPI_TAGS.SYSTEM,
        description: 'Routes related to system management and monitoring',
    },
];
