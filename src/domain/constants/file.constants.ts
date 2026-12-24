import { FILE_STATUS } from '../types/file/status.type.ts';
import { API_V1 } from './api.constants.ts';

export const FILE_SEARCH_TERM_SEPARATOR = ' ';
export const DEFAULT_FILE_STATUS_FILTER = FILE_STATUS.READY;

export const FILES_ROUTE_PREFIX = '/files';

export const FILE_CONTENT_ROUTES = {
    [API_V1]: {
        prefix: `/${API_V1}${FILES_ROUTE_PREFIX}`,
        full: '/:workspaceSlug/:namespace/:fileName.:extension',
        workspace: '/:workspaceSlug/:fileName.:extension',
    },
} as const;
