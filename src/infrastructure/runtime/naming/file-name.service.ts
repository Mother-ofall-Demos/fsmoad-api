import { randomUUID } from 'node:crypto';

import type { FileNamePort } from '../../../domain/ports/file-name.port.ts';

export class FileNameService implements FileNamePort {
    generateObjectId(): string {
        return randomUUID();
    }
}
