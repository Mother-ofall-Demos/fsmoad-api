import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';

export const DeleteFileByIdPathParametersSchema = z.object({ fileId: IdSchema }).meta({
    id: 'DeleteFileByIdPathParameters',
    description: 'Path parameters for deleting a file',
});

export const DeleteFileByIdNoContentResponse = {
    description: 'File marked as deleted',
};
