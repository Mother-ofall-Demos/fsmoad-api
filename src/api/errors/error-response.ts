import { STATUS_CODES } from 'node:http';

import type { ApiErrorResponse } from '../../schemas/error.schema.ts';

/** All HTTP error paths share correlation, status titles, and server-message redaction. */
export function createApiErrorResponse(
    statusCode: number,
    message: string,
    requestId: string
): ApiErrorResponse {
    if (!Number.isInteger(statusCode) || statusCode < 400 || statusCode > 599) {
        throw new RangeError('Invalid HTTP failure status');
    }
    const error = STATUS_CODES[statusCode] ?? 'Internal Server Error';
    return { statusCode, error, message: statusCode >= 500 ? error : message || error, requestId };
}
