import { once } from 'node:events';
import { PassThrough } from 'node:stream';

import { createMultipartUploadState } from '../../../../src/api/parsers/multipart-upload-state.ts';

const fields = {
    workspaceId: '550e8400-e29b-41d4-a716-446655440000',
    name: 'sample',
    namespace: 'documents',
};

export function createMultipartUploadStateFixture() {
    const state = createMultipartUploadState();
    for (const [name, value] of Object.entries(fields)) state.field(name, value, false, false);
    return state;
}

export async function addMultipartUploadFile(
    state: ReturnType<typeof createMultipartUploadStateFixture>,
    buffer: Buffer,
    truncated = false
) {
    const stream = Object.assign(new PassThrough(), { truncated });
    state.file('file', stream, 'sample.bin', 'binary', 'application/octet-stream');
    stream.end(buffer);
    await once(stream, 'end');
}

export { fields };
