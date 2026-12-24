import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';

export const CancelUploadSessionPathParametersSchema = z.object({ uploadId: IdSchema }).meta({
    id: 'CancelUploadSessionPathParametersSchema',
});

export const CancelUploadSessionNoContentResponse = {
    description: 'Upload session cancelled and staging parts removed',
};
