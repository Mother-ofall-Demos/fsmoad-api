import * as z from 'zod';

import { HTTP_METHODS } from '../../types/auditing/http-method.type.ts';

export const MethodSchema = z.enum(HTTP_METHODS);
