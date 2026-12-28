import { lstat } from 'node:fs/promises';
import path from 'node:path';

/** Provision the marker on the persistent volume, never in the application image. */
export async function assertStorageVolume(storagePath: string): Promise<void> {
    const root = await lstat(storagePath);
    if (!root.isDirectory()) {
        throw new Error('Storage root must be a directory');
    }

    const marker = await lstat(path.join(storagePath, '.fsmoad-storage'));
    if (!marker.isFile()) {
        throw new Error('Invalid storage volume marker');
    }
}
