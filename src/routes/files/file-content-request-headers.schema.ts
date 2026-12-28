import * as z from 'zod';

import { FILE_CONTENT_RANGE_HEADER } from '../../domain/constants/storage-engine/file-content.constants.ts';

export const FileContentRequestHeadersSchema = z
    .looseObject({
        [FILE_CONTENT_RANGE_HEADER]: z
            .string()
            .regex(/^(?:(?:bytes=)?\d+-\d*|bytes=-\d+)$/i)
            .transform((value) => {
                const [initialByte, lastByte] = value.replace(/^bytes=/i, '').split('-');
                if (!initialByte) return { suffixLength: BigInt(lastByte!) };
                return {
                    initialByte: BigInt(initialByte),
                    lastByte: lastByte ? BigInt(lastByte) : undefined,
                };
            })
            .optional()
            .meta({
                description:
                    'One byte range. Inclusive positions, open-ended reads of up to 5 MiB, or a suffix. Range takes precedence over offset. Legacy initial-last and initial- forms are deprecated.',
                examples: ['bytes=0-1023', 'bytes=1024-', 'bytes=-512'],
            }),
    })
    .meta({ id: 'FileContentRequestHeadersSchema' });
