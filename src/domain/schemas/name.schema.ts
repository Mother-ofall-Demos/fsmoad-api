import { z } from 'zod';

export const NameSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
