import type { BigIntStats } from 'node:fs';
import { lstat, readdir, statfs } from 'node:fs/promises';
import path from 'node:path';

import type { DiskSpacePort, DiskSpaceSnapshot } from '../../../domain/ports/disk-space.port.ts';
import { assertStorageVolume } from './storage-volume.ts';

function isMissing(error: unknown): boolean {
    return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}

/** Read-only measurements of the filesystem containing the trusted, configured storage root. */
export class LocalDiskSpaceService implements DiskSpacePort {
    private readonly storagePath: string;
    private readonly requireVolume: boolean;

    constructor({
        storagePath,
        requireVolume = false,
    }: {
        storagePath: string;
        requireVolume?: boolean;
    }) {
        this.storagePath = storagePath;
        this.requireVolume = requireVolume;
    }

    /**
     * blocks includes occupied and reserved blocks, so this reports the full filesystem size.
     * @returns The total disk space as a bigint (in bytes).
     */
    public async getTotalDiskSpace(): Promise<bigint> {
        const statistics = await this.getFilesystemStatistics(this.storagePath);
        return statistics.blocks * statistics.bsize;
    }

    /**
     * bavail excludes OS-reserved blocks; re-read it on every call without scanning payloads.
     * @returns The available disk space as a bigint (in bytes).
     */
    public async getAvailableDiskSpace(): Promise<bigint> {
        const statistics = await this.getFilesystemStatistics(this.storagePath);
        const availableBytes = statistics.bavail * statistics.bsize;
        return availableBytes > 0n ? availableBytes : 0n;
    }

    /**
     * Measures bytes used by files in the storage directory and available bytes on its filesystem.
     * @returns A snapshot containing used and available disk space, in bytes.
     */
    public async getSpace(): Promise<DiskSpaceSnapshot> {
        if (this.requireVolume) await assertStorageVolume(this.storagePath);
        const usedBytes = await this.getUsedBytes();
        // Sample free space after scanning usage, as close to the caller's action as possible.
        const availableBytes = await this.getAvailableDiskSpace();
        return { usedBytes, availableBytes };
    }

    private async getFilesystemStatistics(
        targetPath: string
    ): Promise<{ blocks: bigint; bavail: bigint; bsize: bigint }> {
        try {
            return await statfs(targetPath, { bigint: true });
        } catch (error) {
            const parent = path.dirname(targetPath);
            // The root need not exist yet. Inspect its nearest existing ancestor without creating it.
            if (!isMissing(error) || parent === targetPath) {
                throw error;
            }
            return this.getFilesystemStatistics(parent);
        }
    }

    private async getUsedBytes(): Promise<bigint> {
        let usedBytes = 0n;
        const pendingPaths = [this.storagePath];
        const countedFiles = new Set<string>();

        // An iterative walk avoids call-stack limits and keeps only one filesystem call in flight.
        while (pendingPaths.length > 0) {
            const targetPath = pendingPaths.pop()!;
            try {
                const statistics = await lstat(targetPath, { bigint: true });
                if (targetPath === this.storagePath && !statistics.isDirectory()) {
                    throw new Error(
                        'STORAGE_PATH must be a directory, not a file or symbolic link'
                    );
                }
                if (statistics.isDirectory()) {
                    const entries = await readdir(targetPath);
                    for (const entry of entries) {
                        pendingPaths.push(path.join(targetPath, entry));
                    }
                } else {
                    usedBytes += this.countFileBytes(statistics, countedFiles);
                }
                // Never follow symlinks or special files outside the storage accounting boundary.
            } catch (error) {
                // Files may disappear during cleanup; permission and other I/O failures must surface.
                if (!isMissing(error)) {
                    throw error;
                }
            }
        }

        return usedBytes;
    }

    private countFileBytes(statistics: BigIntStats, countedFiles: Set<string>): bigint {
        if (!statistics.isFile()) {
            return 0n;
        }

        // Staging/publication hard links share bytes and must only be counted once.
        const identity = `${statistics.dev}:${statistics.ino}`;
        if (countedFiles.has(identity)) {
            return 0n;
        }
        countedFiles.add(identity);

        return statistics.size;
    }
}
