import { Extension } from '../../../src/domain/value-objects/file/extension.vo.ts';
import { MimeType } from '../../../src/domain/value-objects/file/mime-type.vo.ts';
import { Name } from '../../../src/domain/value-objects/file/name.vo.ts';
import { Namespace } from '../../../src/domain/value-objects/file/namespace.vo.ts';

interface FileContentRecord {
    name: string;
    namespace: string;
    mimeType: string;
    extension: string;
}

export function createFileContentRecord(overrides: Partial<FileContentRecord> = {}) {
    return {
        name: overrides.name ?? 'example-file',
        namespace: overrides.namespace ?? 'documents',
        mimeType: overrides.mimeType ?? 'application/pdf',
        extension: overrides.extension ?? 'pdf',
        metadata: { tags: ['one', 2], nested: { active: true } },
    };
}

export function createFileContentProperties(record: FileContentRecord) {
    return {
        name: Name.from(record.name),
        namespace: Namespace.from(record.namespace),
        mimeType: MimeType.from(record.mimeType),
        extension: Extension.from(record.extension),
    };
}
