import * as z from 'zod';

import { FILE_CONTENT_RANGE_HEADER } from '../../domain/constants/storage-engine/file-content.constants.ts';

export const FileContentRequestHeadersSchema = z
    .looseObject({
        [FILE_CONTENT_RANGE_HEADER]: z
            .string()
            .regex(/^\d+-\d*$/)
            .transform((value) => {
                const [initialByte, lastByte] = value.split('-');
                return {
                    initialByte: BigInt(initialByte!),
                    lastByte: lastByte ? BigInt(lastByte) : undefined,
                };
            })
            .optional()
            .meta({
                description:
                    'Inclusive byte positions in initial-last or initial- format. Omitting last selects up to 5 MiB, capped at the file end. A range is required for files larger than 5 MiB.',
                examples: ['0-1023', '0-'],
            }),
    })
    .meta({ id: 'FileContentRequestHeadersSchema' });
