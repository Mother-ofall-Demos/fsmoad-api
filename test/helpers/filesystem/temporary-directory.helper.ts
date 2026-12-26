import { mkdtemp, realpath, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import type { TestContext } from 'vitest';

interface TemporaryDirectoryOptions {
    canonical?: boolean;
    beforeCleanup?: (directory: string) => Promise<void>;
}

export async function createTemporaryDirectoryResource(
    prefix: string,
    { canonical = false, beforeCleanup }: TemporaryDirectoryOptions = {}
) {
    const temporaryPath = await mkdtemp(path.join(tmpdir(), prefix));
    const close = async () => {
        await beforeCleanup?.(temporaryPath);
        await rm(temporaryPath, { recursive: true, force: true });
    };
    try {
        return { directory: canonical ? await realpath(temporaryPath) : temporaryPath, close };
    } catch (error) {
        await close();
        throw error;
    }
}

export async function createTemporaryDirectory(
    context: Pick<TestContext, 'onTestFinished'>,
    prefix: string,
    options: TemporaryDirectoryOptions = {}
) {
    const resource = await createTemporaryDirectoryResource(prefix, options);
    context.onTestFinished(resource.close);
    return resource.directory;
}
