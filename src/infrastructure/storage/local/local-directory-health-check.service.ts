import { constants } from 'node:fs';
import { access, lstat, statfs } from 'node:fs/promises';
import path from 'node:path';

import type { HealthCheckPort } from '../../../domain/ports/health-check.port.ts';

/** Read-only availability check; no payload traversal or directory creation. */
export class LocalDirectoryHealthCheckService implements HealthCheckPort {
    private readonly directoryPath: string;

    constructor({ directoryPath }: { directoryPath: string }) {
        this.directoryPath = directoryPath;
    }

    public async check(): Promise<void> {
        const directory = await this.findExistingDirectory(this.directoryPath);
        await access(directory, constants.R_OK | constants.W_OK | constants.X_OK);
        const statistics = await statfs(directory, { bigint: true });
        if (statistics.bavail <= 0n) {
            throw new Error('Storage filesystem has no available space');
        }
    }

    private async findExistingDirectory(directory: string): Promise<string> {
        try {
            const statistics = await lstat(directory);
            if (!statistics.isDirectory()) {
                throw new Error('Storage path must be a directory');
            }
            return directory;
        } catch (error) {
            const parent = path.dirname(directory);
            if (
                !(error instanceof Error && 'code' in error && error.code === 'ENOENT') ||
                parent === directory
            ) {
                throw error;
            }
            // The storage engine creates partitions lazily. Check where it would create them.
            return this.findExistingDirectory(parent);
        }
    }
}
