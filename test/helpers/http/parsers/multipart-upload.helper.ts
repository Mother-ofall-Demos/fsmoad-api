const boundary = 'test-upload-boundary';

export function createMultipartFieldPart(
    name: string,
    value: string,
    partBoundary = boundary
): Buffer {
    return Buffer.from(
        `--${partBoundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`
    );
}

export function createMultipartFilePart(
    buffer: Buffer,
    fieldName = 'file',
    { partBoundary = boundary, filename = 'uploads/sample.bin' } = {}
): Buffer {
    const headers = Buffer.from(
        `--${partBoundary}\r\n` +
            `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
            'Content-Type: application/octet-stream\r\n\r\n'
    );
    return Buffer.concat([headers, buffer, Buffer.from('\r\n')]);
}

export function createMultipartBody(...parts: Buffer[]): Buffer {
    return Buffer.concat([...parts, Buffer.from(`--${boundary}--\r\n`)]);
}

export { boundary };
