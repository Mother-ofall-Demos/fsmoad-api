import * as z from 'zod';

import { RESPONSE_LEVEL } from '../../types/auditing/response/response-level.type.ts';
import { ApplicationDTOSchema } from '../application/application.schema.ts';
import { FileDTOSchema } from '../file/file.schema.ts';
import { IdSchema } from '../id.schema.ts';
import { NonnegativeIntegerStringSchema } from '../nonnegative-integer.schema.ts';
import { RequestIdSchema } from '../request-id.schema.ts';
import { WorkspaceDTOSchema } from '../workspace/workspace.schema.ts';
import { EndpointSchema } from './endpoint.schema.ts';
import { MethodSchema } from './method.schema.ts';

export const ResponseLevelSchema = z.enum(RESPONSE_LEVEL);
export const ResponseStatusCodeSchema = z.number().min(100).max(599);
export const ResponseResponseTimeSchema = z.number().min(0);
export const ResponseContentLengthSchema = z.bigint().nonnegative();
export const ResponseContentTypeSchema = z.string().min(1);
export const ResponseMessageSchema = z.string().min(1);

export const ResponseLogTimestampSchema = z.date();

/** PostgreSQL NUMERIC values cross the persistence boundary as exact decimal strings. */
export const ResponseLogRecordSchema = z.object({
    id: IdSchema,
    requestId: RequestIdSchema,
    applicationId: IdSchema.nullable(),
    workspaceId: IdSchema.nullable(),
    fileId: IdSchema.nullable(),
    method: MethodSchema,
    endpoint: EndpointSchema,
    level: ResponseLevelSchema,
    statusCode: ResponseStatusCodeSchema,
    responseTime: ResponseResponseTimeSchema,
    contentLength: NonnegativeIntegerStringSchema,
    contentType: ResponseContentTypeSchema,
    message: ResponseMessageSchema,
    timestamp: ResponseLogTimestampSchema,
});

export const ResponseLogDTOSchema = ResponseLogRecordSchema.omit({
    applicationId: true,
    workspaceId: true,
    fileId: true,
}).extend({
    application: ApplicationDTOSchema.nullable(),
    workspace: WorkspaceDTOSchema.nullable(),
    file: FileDTOSchema.nullable(),
    timestamp: z.iso.datetime(),
});

export type ResponseLogRecord = z.output<typeof ResponseLogRecordSchema>;
export type ResponseLogDTOData = z.output<typeof ResponseLogDTOSchema>;
