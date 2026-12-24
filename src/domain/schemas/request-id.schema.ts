import * as z from 'zod';

import { REQUEST_ID_PREFIX } from '../constants/request-id.constants.ts';

export const RequestIdSchema = z
    .string()
    .refine(
        (value) =>
            value.startsWith(REQUEST_ID_PREFIX) &&
            z.uuid().safeParse(value.slice(REQUEST_ID_PREFIX.length)).success
    );
