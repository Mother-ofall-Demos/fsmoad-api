import { z } from 'zod';

export const IdSchema = z.uuid().length(36).toLowerCase();
