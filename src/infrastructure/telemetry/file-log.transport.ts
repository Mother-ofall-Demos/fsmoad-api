import { type FileHandle, mkdir, open } from 'node:fs/promises';
import path from 'node:path';

import build from 'pino-abstract-transport';

export const LOG_FILES = [
    'access.log',
    'errors.log',
    'storage/info.log',
    'storage/warn.log',
    'storage/errors.log',
] as const;

interface LogRecord {
    level: number;
    category?: string;
}

function destinations(record: LogRecord): string[] {
    const files: string[] = [];
    if (record.category === 'access') files.push('access.log');
    if (record.level >= 50) files.push('errors.log');
    if (record.category === 'storage') {
        if (record.level >= 50) files.push('storage/errors.log');
        else if (record.level >= 40) files.push('storage/warn.log');
        else if (record.level >= 30) files.push('storage/info.log');
    }
    return files;
}

/** Runs in Pino's worker; file I/O never blocks the request event loop. */
export default async function createFileLogTransport({ directory }: { directory: string }) {
    await mkdir(path.join(directory, 'storage'), { recursive: true, mode: 0o750 });
    const files = new Map<string, FileHandle>();
    const closeFiles = () => Promise.all([...files.values()].map((file) => file.close()));
    try {
        for (const filename of LOG_FILES) {
            files.set(filename, await open(path.join(directory, filename), 'a', 0o640));
        }
    } catch (error) {
        await closeFiles();
        throw error;
    }

    let writing: Promise<unknown> = Promise.resolve();
    return build(
        async (source) => {
            for await (const record of source) {
                const line = `${JSON.stringify(record)}\n`;
                writing = Promise.all(
                    destinations(record).map((filename) => files.get(filename)!.appendFile(line))
                );
                await writing;
            }
        },
        {
            async close(error) {
                try {
                    await writing;
                } finally {
                    await closeFiles();
                }
                if (error) throw error;
            },
        }
    );
}
