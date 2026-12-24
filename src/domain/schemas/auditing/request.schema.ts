import * as z from 'zod';

import { ApplicationDTOSchema } from '../application/application.schema.ts';
import { IdSchema } from '../id.schema.ts';
import { JsonSchema } from '../json.schema.ts';
import { RequestIdSchema } from '../request-id.schema.ts';
import { EndpointSchema } from './endpoint.schema.ts';
import { MethodSchema } from './method.schema.ts';

export const RequestActionSchema = z.string().min(1);
export const RequestDetailsSchema = z.object({
    actualEndpoint: EndpointSchema,
    pathParams: JsonSchema,
    queryParams: JsonSchema,
    body: JsonSchema,
});

export const RequestLogTimestampSchema = z.date();

/** Persisted audit data can outlive the owning application. */
export const RequestLogRecordSchema = z.object({
    id: IdSchema,
    requestId: RequestIdSchema,
    method: MethodSchema,
    action: RequestActionSchema,
    endpoint: EndpointSchema,
    details: RequestDetailsSchema,
    applicationId: IdSchema.nullable(),
    timestamp: RequestLogTimestampSchema,
});

export const RequestLogDTOSchema = RequestLogRecordSchema.omit({ applicationId: true }).extend({
    application: ApplicationDTOSchema.nullable(),
    timestamp: z.iso.datetime(),
});

export type RequestLogRecord = z.output<typeof RequestLogRecordSchema>;
export type RequestLogDTOData = z.output<typeof RequestLogDTOSchema>;
